// ================================================
// FILE: src/store/useUnitSentimentStore.ts
// ================================================

import { create } from "zustand";
import { isSupabaseCircuitOpen, supabase } from "../lib/supabase";
import { useToastStore } from "./useToastStore";
import { logger } from "../lib/logger";

interface Aggregate {
  upvotes: number;
  downvotes: number;
}

interface SentimentState {
  aggregates: Record<string, Aggregate>;
  userVotes: Record<string, Record<string, number>>;
  pendingUnitIds: Record<string, boolean>;
  fetchAggregates: (unitIds: string[]) => Promise<void>;
  fetchUserVotes: (userId: string, unitIds?: string[]) => Promise<void>;
  vote: (unitId: string, userId: string, value: 1 | -1) => Promise<void>;
}

const SENTIMENT_CACHE_TTL_MS = 5 * 60 * 1000;
const ERROR_COOLDOWN_MS = 60 * 1000;
const BATCH_WINDOW_MS = 35;
const MAX_IDS_PER_QUERY = 120;

const inFlightVotes = new Set<string>();
const aggregateFetchedAt = new Map<string, number>();
const queuedAggregateIds = new Set<string>();
const inFlightAggregateIds = new Set<string>();
let batchFlushTimer: ReturnType<typeof setTimeout> | null = null;
let batchFlushPromise: Promise<void> | null = null;
let aggregateCooldownUntil = 0;

const userVotesFetchedAt = new Map<string, number>();
const inFlightUserFetches = new Map<string, Promise<void>>();
let userVotesCooldownUntil = 0;

async function flushQueuedAggregates(): Promise<void> {
  if (queuedAggregateIds.size === 0) return;
  if (isSupabaseCircuitOpen() || Date.now() < aggregateCooldownUntil) {
    queuedAggregateIds.clear();
    return;
  }

  const idsToFetch = Array.from(queuedAggregateIds);
  queuedAggregateIds.clear();

  for (const id of idsToFetch) {
    inFlightAggregateIds.add(id);
  }

  try {
    for (let i = 0; i < idsToFetch.length; i += MAX_IDS_PER_QUERY) {
      if (isSupabaseCircuitOpen() || Date.now() < aggregateCooldownUntil) {
        break;
      }

      const chunk = idsToFetch.slice(i, i + MAX_IDS_PER_QUERY);
      const { data, error } = await supabase
        .from("unit_sentiment")
        .select("unit_id, vote")
        .in("unit_id", chunk);

      if (error) {
        aggregateCooldownUntil = Date.now() + ERROR_COOLDOWN_MS;
        logger.warn("ASTD-SENT-001", "Failed to fetch batched unit sentiment", {
          scope: "useUnitSentimentStore",
          action: "fetchAggregates",
          metadata: { count: chunk.length },
          error,
        });
        break;
      }

      const now = Date.now();
      const chunkAggregates: Record<string, Aggregate> = {};
      for (const id of chunk) {
        chunkAggregates[id] = { upvotes: 0, downvotes: 0 };
        aggregateFetchedAt.set(id, now);
      }

      for (const row of data ?? []) {
        const bucket = chunkAggregates[row.unit_id];
        if (!bucket) continue;
        if (row.vote === 1) bucket.upvotes += 1;
        else if (row.vote === -1) bucket.downvotes += 1;
      }

      useUnitSentimentStore.setState((state) => ({
        aggregates: { ...state.aggregates, ...chunkAggregates },
      }));
    }
  } finally {
    for (const id of idsToFetch) {
      inFlightAggregateIds.delete(id);
    }
  }
}

export const useUnitSentimentStore = create<SentimentState>((set, get) => ({
  aggregates: {},
  userVotes: {},
  pendingUnitIds: {},

  fetchAggregates: async (unitIds) => {
    if (isSupabaseCircuitOpen() || Date.now() < aggregateCooldownUntil) return;

    const now = Date.now();
    for (const rawId of unitIds) {
      const id = rawId?.trim();
      if (!id) continue;
      if (inFlightAggregateIds.has(id)) continue;
      const fetchedAt = aggregateFetchedAt.get(id) ?? 0;
      if (now - fetchedAt < SENTIMENT_CACHE_TTL_MS) continue;
      queuedAggregateIds.add(id);
    }

    if (queuedAggregateIds.size === 0) return;

    if (!batchFlushPromise) {
      batchFlushPromise = new Promise<void>((resolve) => {
        if (batchFlushTimer) clearTimeout(batchFlushTimer);
        batchFlushTimer = setTimeout(() => {
          batchFlushTimer = null;
          const currentFlush = flushQueuedAggregates();
          void currentFlush.finally(() => {
            batchFlushPromise = null;
            resolve();
          });
        }, BATCH_WINDOW_MS);
      });
    }

    return batchFlushPromise;
  },

  fetchUserVotes: async (userId) => {
    if (!userId) return;
    if (isSupabaseCircuitOpen() || Date.now() < userVotesCooldownUntil) return;

    const now = Date.now();
    const lastFetched = userVotesFetchedAt.get(userId) ?? 0;
    if (now - lastFetched < SENTIMENT_CACHE_TTL_MS) return;

    const existing = inFlightUserFetches.get(userId);
    if (existing) return existing;

    const promise = (async () => {
      try {
        const { data, error } = await supabase
          .from("unit_sentiment")
          .select("unit_id, vote")
          .eq("user_id", userId);

        if (error) {
          userVotesCooldownUntil = Date.now() + ERROR_COOLDOWN_MS;
          logger.warn("ASTD-SENT-002", "Failed to fetch user unit sentiment", {
            scope: "useUnitSentimentStore",
            action: "fetchUserVotes",
            metadata: { userId },
            error,
          });
          return;
        }

        userVotesFetchedAt.set(userId, Date.now());
        const fetchedVotes: Record<string, number> = {};
        for (const row of data ?? []) {
          fetchedVotes[row.unit_id] = row.vote;
        }

        set((state) => {
          const currentForUser = state.userVotes[userId] ?? {};
          const mergedForUser: Record<string, number> = { ...fetchedVotes };
          for (const [uId, isPending] of Object.entries(state.pendingUnitIds)) {
            if (isPending && uId in currentForUser) {
              mergedForUser[uId] = currentForUser[uId];
            }
          }
          return {
            userVotes: { ...state.userVotes, [userId]: mergedForUser },
          };
        });
      } finally {
        inFlightUserFetches.delete(userId);
      }
    })();

    inFlightUserFetches.set(userId, promise);
    return promise;
  },

  vote: async (unitId, userId, value) => {
    if (!unitId || !userId) return;

    if (inFlightVotes.has(unitId)) return;
    inFlightVotes.add(unitId);

    const state = get();
    const previousAggregate = state.aggregates[unitId] ?? {
      upvotes: 0,
      downvotes: 0,
    };
    const previousUserVote = state.userVotes[userId]?.[unitId] ?? 0;

    const isRemoving = previousUserVote === value;
    const nextValue: -1 | 0 | 1 = isRemoving ? 0 : value;

    const nextAggregate: Aggregate = { ...previousAggregate };
    if (previousUserVote === 1) {
      nextAggregate.upvotes = Math.max(0, nextAggregate.upvotes - 1);
    }
    if (previousUserVote === -1) {
      nextAggregate.downvotes = Math.max(0, nextAggregate.downvotes - 1);
    }
    if (nextValue === 1) nextAggregate.upvotes += 1;
    if (nextValue === -1) nextAggregate.downvotes += 1;

    set((s) => ({
      aggregates: { ...s.aggregates, [unitId]: nextAggregate },
      userVotes: {
        ...s.userVotes,
        [userId]: { ...(s.userVotes[userId] ?? {}), [unitId]: nextValue },
      },
      pendingUnitIds: { ...s.pendingUnitIds, [unitId]: true },
    }));

    try {
      if (nextValue === 0) {
        const { error } = await supabase
          .from("unit_sentiment")
          .delete()
          .eq("unit_id", unitId)
          .eq("user_id", userId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("unit_sentiment")
          .upsert(
            { unit_id: unitId, user_id: userId, vote: nextValue },
            { onConflict: "unit_id,user_id" }
          );
        if (error) throw error;
      }
      aggregateFetchedAt.set(unitId, Date.now());
    } catch (err) {
      logger.error("ASTD-SENT-003", "Failed to save unit sentiment vote", {
        scope: "useUnitSentimentStore",
        action: "vote",
        metadata: { unitId },
        error: err,
      });

      set((s) => ({
        aggregates: { ...s.aggregates, [unitId]: previousAggregate },
        userVotes: {
          ...s.userVotes,
          [userId]: {
            ...(s.userVotes[userId] ?? {}),
            [unitId]: previousUserVote,
          },
        },
      }));

      useToastStore.getState().addToast(
        "Could not save your vote. Try again.",
        "error",
        {
          action: {
            label: "Retry",
            onClick: () => {
              void get().vote(unitId, userId, value);
            },
          },
        }
      );
    } finally {
      inFlightVotes.delete(unitId);
      set((s) => ({
        pendingUnitIds: { ...s.pendingUnitIds, [unitId]: false },
      }));
    }
  },
}));
