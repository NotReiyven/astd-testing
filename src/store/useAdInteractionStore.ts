// ================================================
// FILE: src/store/useAdInteractionStore.ts
// ================================================

import { create } from "zustand";
import { isSupabaseCircuitOpen, supabase } from "../lib/supabase";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { useToastStore } from "./useToastStore";
import { useNotificationStore } from "./useNotificationStore";
import { useTradingAdsStore } from "./useTradingAdsStore";
import { logger } from "../lib/logger";
import { enqueueSigned } from "../lib/offlineQueue";

export interface AdComment {
  id: string;
  ad_id: string;
  user_id: string;
  content: string;
  created_at: string;
  parent_id: string | null;
  profiles: {
    username: string;
    avatar_url: string;
    role: string;
    discord_id: string;
  };
}

export interface VoteData {
  upvotes: number;
  downvotes: number;
  userVote: number;
}

interface AdInteractionState {
  activeAdId: string | null;
  comments: AdComment[];
  adVotes: VoteData;
  commentVotes: Record<string, VoteData>;
  isLoading: boolean;
  isActionPending: boolean;

  openAdContext: (adId: string, currentUserId?: string) => Promise<void>;

  closeAdContext: () => void;

  postComment: (
    adId: string,
    userProfile: {
      id: string;
      username: string;
      avatar_url: string;
      role: string;
      discord_id?: string;
    },
    content: string,
    parentId?: string | null,
    adOwnerId?: string | null
  ) => Promise<boolean>;

  deleteComment: (commentId: string) => Promise<boolean>;

  voteAd: (
    adId: string,
    userId: string,
    value: number,
    adOwnerId?: string
  ) => Promise<void>;

  voteComment: (
    commentId: string,
    userId: string,
    value: number
  ) => Promise<void>;
}

const containsPhishingOrLink = (text: string) => {
  const normalized = text.normalize("NFKD").toLowerCase();

  const stripped = normalized
    .replace(/[\u200B-\u200D\uFEFF\u200E\u200F\u202A-\u202E]/g, "")
    .replace(/(\s|\[|\]|\(|\)|\{|\}|\*|_|-|~|`|\||\\|\/)+/g, "")
    .replace(/[аа]/g, "a")
    .replace(/[оо]/g, "o")
    .replace(/[ее]/g, "e")
    .replace(/[сс]/g, "c")
    .replace(/dot/g, ".");

  const aggressivePattern =
    /(https?:|www\.|[a-z0-9]+\.(com|net|org|gg|ru|io|me|co|xyz|to|link|tk)|discord\.gg|discordgg|t\.me|bit\.ly)/i;

  return aggressivePattern.test(stripped);
};

let activeInteractionChannel: RealtimeChannel | null = null;
let interactionToken = 0;
let realtimeRefreshTimer: ReturnType<typeof setTimeout> | null = null;
const inFlightAdVotes = new Set<string>();
const inFlightCommentVotes = new Set<string>();

if (typeof window !== "undefined") {
  window.addEventListener("supabase-project-restricted", () => {
    if (realtimeRefreshTimer) {
      clearTimeout(realtimeRefreshTimer);
      realtimeRefreshTimer = null;
    }
    if (activeInteractionChannel) {
      const prev = activeInteractionChannel;
      activeInteractionChannel = null;
      void supabase.removeChannel(prev);
    }
  });
}

const createWarningNotification = (message: string, userId?: string) => {
  void useNotificationStore.getState().createNotification({
    user_id: userId,
    type: "warning",
    message,
  });
};

export const useAdInteractionStore = create<AdInteractionState>((set, get) => ({
  activeAdId: null,
  comments: [],
  adVotes: { upvotes: 0, downvotes: 0, userVote: 0 },
  commentVotes: {},
  isLoading: false,
  isActionPending: false,

  openAdContext: async (adId: string, currentUserId?: string) => {
    interactionToken += 1;
    const currentToken = interactionToken;

    set({
      activeAdId: adId,
      isLoading: true,
      comments: [],
      adVotes: { upvotes: 0, downvotes: 0, userVote: 0 },
      commentVotes: {},
    });

    if (activeInteractionChannel) {
      const prev = activeInteractionChannel;
      activeInteractionChannel = null;
      void supabase.removeChannel(prev);
    }

    try {
      const channels = supabase.getChannels();
      for (const ch of channels) {
        if (ch.topic.includes(adId)) {
          void supabase.removeChannel(ch);
        }
      }
    } catch (pruneErr) {
      logger.warn(
        "ASTD-ADS-019",
        "Failed to prune previous ad interaction channels",
        {
          scope: "useAdInteractionStore",
          action: "openAdContext.prune",
          error: pruneErr,
        }
      );
    }

    const fetchInteractions = async () => {
      if (isSupabaseCircuitOpen()) {
        set({ isLoading: false });
        return;
      }

      const [commentsRes, adVotesRes] = await Promise.all([
        supabase
          .from("ad_comments")
          .select(
            `
          *,
          profiles!ad_comments_user_id_fkey(
            username,
            avatar_url,
            role,
            discord_id
          )
        `
          )
          .eq("ad_id", adId)
          .order("created_at", { ascending: true }),
        supabase.from("ad_votes").select("*").eq("ad_id", adId),
      ]);

      const { data: commentsData, error: commentsError } = commentsRes;
      const { data: adVotesData } = adVotesRes;

      if (commentsError) {
        logger.error("ASTD-ADS-010", "Failed to fetch ad comments", {
          scope: "useAdInteractionStore",
          action: "fetchComments",
          metadata: { adId },
          error: commentsError,
        });
      }

      const comments = (commentsData as AdComment[]) || [];

      let adUp = 0;
      let adDown = 0;
      let adUserVote = 0;

      if (adVotesData) {
        adVotesData.forEach((v) => {
          if (v.vote_value === 1) {
            adUp++;
          }

          if (v.vote_value === -1) {
            adDown++;
          }

          if (currentUserId && v.user_id === currentUserId) {
            adUserVote = v.vote_value;
          }
        });
      }

      const commentVoteMap: Record<string, VoteData> = {};

      const commentIds = comments.map((c) => c.id);

      if (commentIds.length > 0) {
        const { data: cVotesData } = await supabase
          .from("comment_votes")
          .select("*")
          .in("comment_id", commentIds);

        if (cVotesData) {
          cVotesData.forEach((v) => {
            if (!commentVoteMap[v.comment_id]) {
              commentVoteMap[v.comment_id] = {
                upvotes: 0,
                downvotes: 0,
                userVote: 0,
              };
            }

            if (v.vote_value === 1) {
              commentVoteMap[v.comment_id].upvotes++;
            }

            if (v.vote_value === -1) {
              commentVoteMap[v.comment_id].downvotes++;
            }

            if (currentUserId && v.user_id === currentUserId) {
              commentVoteMap[v.comment_id].userVote = v.vote_value;
            }
          });
        }
      }

      set({
        comments,
        adVotes: {
          upvotes: adUp,
          downvotes: adDown,
          userVote: adUserVote,
        },
        commentVotes: commentVoteMap,
        isLoading: false,
      });
    };

    await fetchInteractions();

    if (currentToken !== interactionToken || isSupabaseCircuitOpen()) {
      return;
    }

    const scheduleFetchInteractions = () => {
      if (realtimeRefreshTimer) clearTimeout(realtimeRefreshTimer);
      realtimeRefreshTimer = setTimeout(() => {
        realtimeRefreshTimer = null;
        if (currentToken === interactionToken && !isSupabaseCircuitOpen()) {
          void fetchInteractions();
        }
      }, 250);
    };

    try {
      const channelName = `ad-${adId}-interactions-${currentToken}`;
      const channel = supabase.channel(channelName);

      channel
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "ad_comments",
            filter: `ad_id=eq.${adId}`,
          },
          scheduleFetchInteractions
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "ad_votes",
            filter: `ad_id=eq.${adId}`,
          },
          scheduleFetchInteractions
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "comment_votes",
          },
          (payload) => {
            const newRec = payload.new as { comment_id?: string } | undefined;
            const oldRec = payload.old as { comment_id?: string } | undefined;
            const changedCommentId = newRec?.comment_id || oldRec?.comment_id;
            if (
              !changedCommentId ||
              get().comments.some((c) => c.id === changedCommentId)
            ) {
              scheduleFetchInteractions();
            }
          }
        )
        .subscribe();

      activeInteractionChannel = channel;
    } catch (channelErr) {
      logger.warn(
        "ASTD-ADS-020",
        "Failed to subscribe to ad interaction channel",
        {
          scope: "useAdInteractionStore",
          action: "openAdContext.subscribe",
          metadata: { adId, token: currentToken },
          error: channelErr,
        }
      );
    }
  },

  closeAdContext: () => {
    interactionToken += 1;
    const currentActiveId = get().activeAdId;
    if (activeInteractionChannel) {
      const prev = activeInteractionChannel;
      activeInteractionChannel = null;
      void supabase.removeChannel(prev);
    }

    if (currentActiveId) {
      try {
        for (const ch of supabase.getChannels()) {
          if (ch.topic.includes(currentActiveId)) {
            void supabase.removeChannel(ch);
          }
        }
      } catch {}
    }

    set({
      activeAdId: null,
      comments: [],
      commentVotes: {},
      adVotes: { upvotes: 0, downvotes: 0, userVote: 0 },
      isActionPending: false,
    });
  },

  postComment: async (
    adId,
    userProfile,
    content,
    parentId = null,
    adOwnerId = null
  ) => {
    if (containsPhishingOrLink(content)) {
      useToastStore
        .getState()
        .addToast(
          "External links and invite URLs are strictly prohibited to prevent scams.",
          "error"
        );

      createWarningNotification(
        "Your comment was blocked because external links and invite URLs are not allowed.",
        userProfile.id
      );

      return false;
    }

    const cleanContent = content.trim();

    if (!cleanContent) {
      return false;
    }

    if (!navigator.onLine) {
      const ok = await enqueueSigned(
        "astd_offline_comments",
        { adId, userProfile, content: cleanContent, parentId },
        userProfile.id
      );

      if (ok) {
        useToastStore
          .getState()
          .addToast(
            "You're offline. Comment queued to post when connection is restored.",
            "info"
          );
      } else {
        useToastStore
          .getState()
          .addToast(
            "Offline. Could not save comment to device storage. Try again.",
            "error"
          );
        return false;
      }

      return true;
    }

    set({ isActionPending: true });

    const fakeId = `temp-${Date.now()}`;

    const optimisticComment: AdComment = {
      id: fakeId,
      ad_id: adId,
      user_id: userProfile.id,
      content: cleanContent,
      created_at: new Date().toISOString(),
      parent_id: parentId,
      profiles: {
        username: userProfile.username,
        avatar_url: userProfile.avatar_url,
        role: userProfile.role,
        discord_id: userProfile.discord_id || "",
      },
    };

    set((state) => ({
      comments: [...state.comments, optimisticComment],
    }));

    const { data, error } = await supabase
      .from("ad_comments")
      .insert({
        ad_id: adId,
        user_id: userProfile.id,
        content: cleanContent,
        parent_id: parentId,
      })
      .select("id")
      .single();

    if (error) {
      set((state) => ({
        comments: state.comments.filter((c) => c.id !== fakeId),
        isActionPending: false,
      }));

      useToastStore
        .getState()
        .addToast("Failed to post comment. Please try again.", "error");

      createWarningNotification(
        "Failed to post comment. You may be rate limited.",
        userProfile.id
      );

      return false;
    }

    set((state) => ({
      comments: state.comments.map((c) =>
        c.id === fakeId
          ? {
              ...c,
              id: data.id,
            }
          : c
      ),
      isActionPending: false,
    }));

    try {
      const preview =
        cleanContent.length > 80
          ? `${cleanContent.slice(0, 77)}...`
          : cleanContent;

      let replyTargetUserId: string | null = null;

      if (parentId) {
        const parentComment = get().comments.find((c) => c.id === parentId);
        if (parentComment?.user_id) {
          replyTargetUserId = parentComment.user_id;
        } else {
          const { data: parentRow } = await supabase
            .from("ad_comments")
            .select("user_id")
            .eq("id", parentId)
            .maybeSingle();
          if (parentRow?.user_id) {
            replyTargetUserId = parentRow.user_id;
          }
        }

        if (replyTargetUserId && replyTargetUserId !== userProfile.id) {
          void useNotificationStore.getState().createNotification({
            user_id: replyTargetUserId,
            actor_id: userProfile.id,
            ad_id: adId,
            comment_id: data.id,
            type: "reply",
            message: preview,
          });
        }
      }

      let targetAdOwnerId = adOwnerId;
      if (!targetAdOwnerId) {
        const cachedAd = useTradingAdsStore
          .getState()
          .ads.find((a) => a.id === adId);
        if (cachedAd?.user_id) {
          targetAdOwnerId = cachedAd.user_id;
        } else {
          const { data: adRow } = await supabase
            .from("trading_ads")
            .select("user_id")
            .eq("id", adId)
            .maybeSingle();
          if (adRow?.user_id) {
            targetAdOwnerId = adRow.user_id;
          }
        }
      }

      if (
        targetAdOwnerId &&
        targetAdOwnerId !== userProfile.id &&
        targetAdOwnerId !== replyTargetUserId
      ) {
        void useNotificationStore.getState().createNotification({
          user_id: targetAdOwnerId,
          actor_id: userProfile.id,
          ad_id: adId,
          comment_id: data.id,
          type: parentId ? "reply" : "comment",
          message: preview,
        });
      }

      const mentions = cleanContent.match(/@([a-zA-Z0-9_.-]+)/g);
      if (mentions && mentions.length > 0) {
        const distinctNames = Array.from(
          new Set(mentions.map((m) => m.slice(1).toLowerCase()))
        );
        for (const name of distinctNames) {
          const matchedComment = get().comments.find(
            (c) => c.profiles?.username?.toLowerCase() === name
          );
          const mentionedUserId = matchedComment?.user_id;
          if (
            mentionedUserId &&
            mentionedUserId !== userProfile.id &&
            mentionedUserId !== replyTargetUserId &&
            mentionedUserId !== targetAdOwnerId
          ) {
            void useNotificationStore.getState().createNotification({
              user_id: mentionedUserId,
              actor_id: userProfile.id,
              ad_id: adId,
              comment_id: data.id,
              type: "comment",
              message: `@${userProfile.username} mentioned you: "${preview}"`,
            });
          }
        }
      }
    } catch (notifErr) {
      logger.warn("ASTD-ADS-011", "Notification dispatch notice on mention", {
        scope: "useAdInteractionStore",
        action: "postComment",
        error: notifErr,
      });
    }

    return true;
  },

  deleteComment: async (commentId) => {
    set({ isActionPending: true });

    const currentComments = get().comments;

    set({
      comments: currentComments.filter((c) => c.id !== commentId),
    });

    const { error } = await supabase
      .from("ad_comments")
      .delete()
      .eq("id", commentId);

    if (error) {
      set({
        comments: currentComments,
        isActionPending: false,
      });

      useToastStore.getState().addToast(
        "Could not delete comment. Try again.",
        "error",
        {
          action: {
            label: "Retry",
            onClick: () => {
              void get().deleteComment(commentId);
            },
          },
        }
      );

      createWarningNotification(
        "Failed to delete comment. Please try again."
      );

      return false;
    }

    set({ isActionPending: false });

    return true;
  },

  voteAd: async (adId, userId, value, adOwnerId) => {
    if (inFlightAdVotes.has(adId)) return;
    inFlightAdVotes.add(adId);

    const previousVotes = get().adVotes;

    const currentVote = previousVotes.userVote;

    const isRemoving = currentVote === value;

    const newValue = isRemoving ? 0 : value;

    let up = previousVotes.upvotes;

    let down = previousVotes.downvotes;

    if (currentVote === 1) {
      up--;
    }

    if (currentVote === -1) {
      down--;
    }

    if (newValue === 1) {
      up++;
    }

    if (newValue === -1) {
      down++;
    }

    set({
      adVotes: {
        upvotes: up,
        downvotes: down,
        userVote: newValue,
      },
    });

    try {
      if (isRemoving) {
        const { error } = await supabase
          .from("ad_votes")
          .delete()
          .match({
            ad_id: adId,
            user_id: userId,
          });

        if (error) {
          set({ adVotes: previousVotes });

          useToastStore.getState().addToast(
            "Could not remove your vote. Try again.",
            "error",
            {
              action: {
                label: "Retry",
                onClick: () => {
                  void get().voteAd(adId, userId, value, adOwnerId);
                },
              },
            }
          );

          createWarningNotification(
            "Failed to remove your vote. Please try again.",
            userId
          );
        }

        return;
      }

      const { error } = await supabase
        .from("ad_votes")
        .upsert({
          ad_id: adId,
          user_id: userId,
          vote_value: newValue,
        });

      if (error) {
        set({ adVotes: previousVotes });

        useToastStore.getState().addToast(
          "Could not save your vote. Try again.",
          "error",
          {
            action: {
              label: "Retry",
              onClick: () => {
                void get().voteAd(adId, userId, value, adOwnerId);
              },
            },
          }
        );

        createWarningNotification(
          "Failed to save your vote. Please try again.",
          userId
        );

        return;
      }

      if (newValue === 1 && adOwnerId && adOwnerId !== userId) {
        void useNotificationStore.getState().createNotification({
          user_id: adOwnerId,
          actor_id: userId,
          ad_id: adId,
          type: "upvote",
          message: null,
        });
      }
    } finally {
      inFlightAdVotes.delete(adId);
    }
  },

  voteComment: async (commentId, userId, value) => {
    if (inFlightCommentVotes.has(commentId)) return;
    inFlightCommentVotes.add(commentId);

    const { commentVotes } = get();

    const previousData = commentVotes[commentId] || {
      upvotes: 0,
      downvotes: 0,
      userVote: 0,
    };

    const currentVote = previousData.userVote;

    const isRemoving = currentVote === value;

    const newValue = isRemoving ? 0 : value;

    let up = previousData.upvotes;

    let down = previousData.downvotes;

    if (currentVote === 1) {
      up--;
    }

    if (currentVote === -1) {
      down--;
    }

    if (newValue === 1) {
      up++;
    }

    if (newValue === -1) {
      down++;
    }

    set({
      commentVotes: {
        ...commentVotes,
        [commentId]: {
          upvotes: up,
          downvotes: down,
          userVote: newValue,
        },
      },
    });

    try {
      if (isRemoving) {
        const { error } = await supabase
          .from("comment_votes")
          .delete()
          .match({
            comment_id: commentId,
            user_id: userId,
          });

        if (error) {
          set({
            commentVotes: {
              ...get().commentVotes,
              [commentId]: previousData,
            },
          });

          useToastStore.getState().addToast(
            "Could not remove your vote. Try again.",
            "error",
            {
              action: {
                label: "Retry",
                onClick: () => {
                  void get().voteComment(commentId, userId, value);
                },
              },
            }
          );

          createWarningNotification(
            "Failed to remove your comment vote. Please try again.",
            userId
          );
        }

        return;
      }

      const { error } = await supabase
        .from("comment_votes")
        .upsert({
          comment_id: commentId,
          user_id: userId,
          vote_value: newValue,
        });

      if (error) {
        set({
          commentVotes: {
            ...get().commentVotes,
            [commentId]: previousData,
          },
        });

        useToastStore.getState().addToast(
          "Could not save your vote. Try again.",
          "error",
          {
            action: {
              label: "Retry",
              onClick: () => {
                void get().voteComment(commentId, userId, value);
              },
            },
          }
        );

        createWarningNotification(
          "Failed to save your comment vote. Please try again.",
          userId
        );

        return;
      }

      if (newValue === 1) {
        const targetComment = get().comments.find(
          (comment) => comment.id === commentId
        );

        if (targetComment && targetComment.user_id !== userId) {
          const commentSnippet =
            targetComment.content.length > 50
              ? `${targetComment.content.slice(0, 47)}...`
              : targetComment.content;

          void useNotificationStore.getState().createNotification({
            user_id: targetComment.user_id,
            actor_id: userId,
            ad_id: targetComment.ad_id,
            comment_id: commentId,
            type: "upvote",
            message: commentSnippet,
          });
        }
      }
    } finally {
      inFlightCommentVotes.delete(commentId);
    }
  },
}));