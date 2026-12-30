import { isSupabaseCircuitOpen, supabase } from "./supabase";
import { logger } from "./logger";
import type { TradeJournalEntry, TradePreset } from "../store/useTradeStore";

export interface UserWorkspacePayload {
  completed_guides: Record<string, boolean>;
  presets: TradePreset[];
  slang_cache: Record<string, string>;
  trade_journal: TradeJournalEntry[];
  journal_public: boolean;
}

const KEY_PREFIX = {
  guides: "astd_completed_guides",
  presets: "astd_presets",
  slang: "astd_slang_cache",
  journal: "astd_trade_journal",
  journalPublic: "astd_journal_public",
} as const;

let activeUserId: string | null = null;
let tableUnavailable = false;
let syncTimer: number | null = null;
let pendingPatch: Partial<UserWorkspacePayload> = {};
let lastHydratedUserId: string | null = null;
let lastHydratedAt = 0;
let inFlightHydration: Promise<UserWorkspacePayload> | null = null;
let workspaceErrorCooldownUntil = 0;

const WORKSPACE_HYDRATE_TTL_MS = 60_000;
const WORKSPACE_ERROR_COOLDOWN_MS = 30_000;

function scopedKey(base: string, userId: string | null): string {
  return userId ? `${base}:${userId}` : base;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function isMissingTableError(error: unknown): boolean {
  const errObj =
    error && typeof error === "object"
      ? (error as { code?: unknown; message?: unknown })
      : null;
  const code = String(errObj?.code || "");
  const msg = String(errObj?.message || "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("does not exist") ||
    msg.includes("could not find the table")
  );
}

export function getActiveWorkspaceUserId(): string | null {
  return activeUserId;
}

export function setActiveWorkspaceUserId(userId: string | null): void {
  activeUserId = userId;
}

export function readLocalWorkspace(userId: string | null): UserWorkspacePayload {
  const tradeFallbackRaw = readJson<{
    state?: {
      presets?: TradePreset[];
      tradeJournal?: TradeJournalEntry[];
      journalPublic?: boolean;
    };
  } | null>("astd_trade_storage", null);
  const guestPresets: TradePreset[] = Array.isArray(tradeFallbackRaw?.state?.presets)
    ? tradeFallbackRaw.state.presets
    : [];
  const guestJournal: TradeJournalEntry[] = Array.isArray(
    tradeFallbackRaw?.state?.tradeJournal
  )
    ? tradeFallbackRaw.state.tradeJournal
    : [];
  const guestJournalPublic = Boolean(tradeFallbackRaw?.state?.journalPublic);

  if (!userId) {
    return {
      completed_guides: readJson<Record<string, boolean>>(KEY_PREFIX.guides, {}),
      presets: guestPresets,
      slang_cache: readJson<Record<string, string>>(KEY_PREFIX.slang, {}),
      trade_journal: guestJournal,
      journal_public: guestJournalPublic,
    };
  }

  return {
    completed_guides: readJson<Record<string, boolean>>(
      scopedKey(KEY_PREFIX.guides, userId),
      {}
    ),
    presets: readJson<TradePreset[]>(scopedKey(KEY_PREFIX.presets, userId), []),
    slang_cache: readJson<Record<string, string>>(
      scopedKey(KEY_PREFIX.slang, userId),
      {}
    ),
    trade_journal: readJson<TradeJournalEntry[]>(
      scopedKey(KEY_PREFIX.journal, userId),
      []
    ),
    journal_public: readJson<boolean>(
      scopedKey(KEY_PREFIX.journalPublic, userId),
      false
    ),
  };
}

export function writeLocalWorkspace(
  userId: string | null,
  patch: Partial<UserWorkspacePayload>
): void {
  if (patch.completed_guides !== undefined) {
    writeJson(scopedKey(KEY_PREFIX.guides, userId), patch.completed_guides);
  }
  if (patch.presets !== undefined) {
    writeJson(scopedKey(KEY_PREFIX.presets, userId), patch.presets);
  }
  if (patch.slang_cache !== undefined) {
    writeJson(scopedKey(KEY_PREFIX.slang, userId), patch.slang_cache);
  }
  if (patch.trade_journal !== undefined) {
    writeJson(scopedKey(KEY_PREFIX.journal, userId), patch.trade_journal);
  }
  if (patch.journal_public !== undefined) {
    writeJson(scopedKey(KEY_PREFIX.journalPublic, userId), patch.journal_public);
  }
}

function mergeById<T extends { id: string }>(remote: T[], local: T[]): T[] {
  const seen = new Set<string>();
  const merged: T[] = [];
  for (const item of [...remote, ...local]) {
    if (!item || !item.id || seen.has(item.id)) continue;
    seen.add(item.id);
    merged.push(item);
  }
  return merged;
}

function mergeWorkspace(
  remote: Partial<UserWorkspacePayload> | null,
  local: UserWorkspacePayload
): UserWorkspacePayload {
  const mergedGuides: Record<string, boolean> = {
    ...(remote?.completed_guides || {}),
    ...(local.completed_guides || {}),
  };
  for (const [k, v] of Object.entries(mergedGuides)) {
    mergedGuides[k] = Boolean(
      remote?.completed_guides?.[k] || local.completed_guides?.[k] || v
    );
  }

  const mergedSlang: Record<string, string> = {
    ...(remote?.slang_cache || {}),
    ...(local.slang_cache || {}),
  };

  const mergedPresets = mergeById<TradePreset>(
    Array.isArray(remote?.presets) ? remote!.presets! : [],
    Array.isArray(local.presets) ? local.presets : []
  );

  const mergedJournal = mergeById<TradeJournalEntry>(
    Array.isArray(remote?.trade_journal) ? remote!.trade_journal! : [],
    Array.isArray(local.trade_journal) ? local.trade_journal : []
  ).sort(
    (a, b) =>
      new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime()
  );

  const journalPublic =
    typeof remote?.journal_public === "boolean"
      ? remote.journal_public
      : local.journal_public;

  return {
    completed_guides: mergedGuides,
    presets: mergedPresets,
    slang_cache: mergedSlang,
    trade_journal: mergedJournal,
    journal_public: journalPublic,
  };
}

export async function flushWorkspaceSync(userId?: string | null): Promise<void> {
  const targetUserId = userId ?? activeUserId;
  if (
    !targetUserId ||
    tableUnavailable ||
    isSupabaseCircuitOpen() ||
    Date.now() < workspaceErrorCooldownUntil
  ) {
    return;
  }

  const patch = { ...pendingPatch };
  pendingPatch = {};
  if (Object.keys(patch).length === 0) return;

  try {
    const { error } = await supabase.from("user_workspace_data").upsert(
      {
        user_id: targetUserId,
        ...patch,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );

    if (error) {
      if (isMissingTableError(error)) {
        tableUnavailable = true;
        return;
      }
      workspaceErrorCooldownUntil = Date.now() + WORKSPACE_ERROR_COOLDOWN_MS;
      logger.warn("ASTD-SYNC-001", "Failed to sync user workspace data", {
        scope: "userWorkspaceSync",
        action: "flushWorkspaceSync",
        metadata: { userId: targetUserId, keys: Object.keys(patch) },
        error,
      });
    }
  } catch (err) {
    workspaceErrorCooldownUntil = Date.now() + WORKSPACE_ERROR_COOLDOWN_MS;
    logger.warn("ASTD-SYNC-002", "Exception syncing user workspace data", {
      scope: "userWorkspaceSync",
      action: "flushWorkspaceSync",
      error: err,
    });
  }
}

export function scheduleWorkspaceSync(
  patch: Partial<UserWorkspacePayload>,
  userId?: string | null
): void {
  const targetUserId = userId ?? activeUserId;
  if (!targetUserId) {
    writeLocalWorkspace(null, patch);
    return;
  }

  writeLocalWorkspace(targetUserId, patch);
  if (tableUnavailable) return;

  pendingPatch = { ...pendingPatch, ...patch };
  if (syncTimer !== null) {
    window.clearTimeout(syncTimer);
  }
  syncTimer = window.setTimeout(() => {
    syncTimer = null;
    void flushWorkspaceSync(targetUserId);
  }, 450);
}

export async function hydrateUserWorkspace(
  userId: string
): Promise<UserWorkspacePayload> {
  activeUserId = userId;
  const scopedLocal = readLocalWorkspace(userId);

  if (
    lastHydratedUserId === userId &&
    Date.now() - lastHydratedAt < WORKSPACE_HYDRATE_TTL_MS
  ) {
    return scopedLocal;
  }

  if (inFlightHydration && activeUserId === userId) {
    return inFlightHydration;
  }

  const task = (async () => {
    const guestLocal = readLocalWorkspace(null);

    const hasScopedLocal =
      Object.keys(scopedLocal.completed_guides).length > 0 ||
      scopedLocal.presets.length > 0 ||
      Object.keys(scopedLocal.slang_cache).length > 0 ||
      scopedLocal.trade_journal.length > 0;

    // One-time seamless migration of guest/legacy data into the user's account
    const baseLocal = hasScopedLocal
      ? scopedLocal
      : mergeWorkspace(scopedLocal, guestLocal);

    let remote: Partial<UserWorkspacePayload> | null = null;
    let remoteFetchFailed = false;

    if (
      !tableUnavailable &&
      !isSupabaseCircuitOpen() &&
      Date.now() >= workspaceErrorCooldownUntil
    ) {
      try {
        const { data, error } = await supabase
          .from("user_workspace_data")
          .select(
            "completed_guides, presets, slang_cache, trade_journal, journal_public"
          )
          .eq("user_id", userId)
          .maybeSingle();

        if (error) {
          remoteFetchFailed = true;
          if (isMissingTableError(error)) {
            tableUnavailable = true;
          } else {
            workspaceErrorCooldownUntil =
              Date.now() + WORKSPACE_ERROR_COOLDOWN_MS;
            logger.warn(
              "ASTD-SYNC-003",
              "Failed to fetch user workspace data",
              {
                scope: "userWorkspaceSync",
                action: "hydrateUserWorkspace",
                metadata: { userId },
                error,
              }
            );
          }
        } else if (data) {
          remote = data as Partial<UserWorkspacePayload>;
        }
      } catch (err) {
        remoteFetchFailed = true;
        workspaceErrorCooldownUntil = Date.now() + WORKSPACE_ERROR_COOLDOWN_MS;
        logger.warn("ASTD-SYNC-004", "Exception fetching user workspace data", {
          scope: "userWorkspaceSync",
          action: "hydrateUserWorkspace",
          error: err,
        });
      }
    } else {
      remoteFetchFailed = true;
    }

    const merged = mergeWorkspace(remote, baseLocal);
    writeLocalWorkspace(userId, merged);

    if (!remoteFetchFailed) {
      lastHydratedUserId = userId;
      lastHydratedAt = Date.now();
    }

    // Only push merged state back to Supabase when SELECT actually succeeded
    if (!tableUnavailable && !remoteFetchFailed && !remote) {
      pendingPatch = { ...merged };
      void flushWorkspaceSync(userId);
    } else if (!tableUnavailable && !remoteFetchFailed && remote) {
      const needsPush =
        Object.keys(merged.completed_guides).length !==
          Object.keys(remote.completed_guides || {}).length ||
        merged.presets.length !== (remote.presets?.length || 0) ||
        Object.keys(merged.slang_cache).length !==
          Object.keys(remote.slang_cache || {}).length ||
        merged.trade_journal.length !== (remote.trade_journal?.length || 0);
      if (needsPush) {
        pendingPatch = { ...merged };
        void flushWorkspaceSync(userId);
      }
    }

    return merged;
  })().finally(() => {
    inFlightHydration = null;
  });

  inFlightHydration = task;
  return task;
}

export async function fetchPublicUserJournal(
  userId: string
): Promise<{ entries: TradeJournalEntry[]; isPublic: boolean } | null> {
  if (
    !userId ||
    tableUnavailable ||
    isSupabaseCircuitOpen() ||
    Date.now() < workspaceErrorCooldownUntil
  ) {
    return null;
  }
  try {
    const { data, error } = await supabase
      .from("user_workspace_data")
      .select("trade_journal, journal_public")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) {
      if (isMissingTableError(error)) tableUnavailable = true;
      return null;
    }
    if (!data) return null;
    return {
      entries: Array.isArray(data.trade_journal) ? data.trade_journal : [],
      isPublic: Boolean(data.journal_public),
    };
  } catch {
    return null;
  }
}

export function clearActiveWorkspaceUser(): UserWorkspacePayload {
  if (syncTimer !== null) {
    window.clearTimeout(syncTimer);
    syncTimer = null;
  }
  pendingPatch = {};
  activeUserId = null;
  lastHydratedUserId = null;
  lastHydratedAt = 0;
  return readLocalWorkspace(null);
}
