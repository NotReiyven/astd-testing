import { useState, useMemo, useEffect } from "react";

function formatDistanceToNow(
  dateInput: Date | number | string,
  options?: { addSuffix?: boolean }
): string {
  const time = typeof dateInput === "number" ? dateInput : new Date(dateInput).getTime();
  if (isNaN(time)) return "recently";
  const diffSec = Math.max(0, Math.floor((Date.now() - time) / 1000));
  if (diffSec < 45) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m${options?.addSuffix ? " ago" : ""}`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h${options?.addSuffix ? " ago" : ""}`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return options?.addSuffix ? "yesterday" : "1d";
  if (diffDays < 30) return `${diffDays}d${options?.addSuffix ? " ago" : ""}`;
  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `${diffMonths}mo${options?.addSuffix ? " ago" : ""}`;
  const diffYears = Math.floor(diffDays / 365);
  return `${diffYears}y${options?.addSuffix ? " ago" : ""}`;
}
import {
  GiRingingBell,
  GiCharacter,
  GiTrashCan,
  GiCheckMark,
  GiChecklist,
  GiProgression,
  GiShield,
  GiScrollUnfurled,
} from "react-icons/gi";
import {
  useNotificationStore,
  type AppNotification,
} from "../../store/useNotificationStore";
import { useAuthStore } from "../../store/useAuthStore";
import { useToastStore } from "../../store/useToastStore";
import { useAdInteractionStore } from "../../store/useAdInteractionStore";
import { useTradeStore } from "../../store/useTradeStore";
import { useShowDelay } from "../../hooks/useShowDelay";
import { triggerHaptic } from "../../data/helpers";
import { UserAvatar } from "./shared/UserAvatar";
import { EmptyState } from "./ui/EmptyState";

type FilterTab = "all" | "unread" | "trading" | "system";

interface NotificationGroup {
  key: string;
  items: AppNotification[];
  latest: AppNotification;
  unreadCount: number;
}

function NotificationsSkeletonList({ count = 4 }: { count?: number }) {
  return (
    <div
      className="flex flex-col gap-2.5"
      role="status"
      aria-busy="true"
      aria-label="Loading notifications"
    >
      {Array.from({ length: count }).map((_, item) => (
        <div
          key={item}
          className="flex flex-col md:flex-row items-start md:items-center gap-4 p-4 game-chamfer-sm border-2 border-border bg-card animate-pulse"
        >
          <div className="flex-1 flex items-start gap-4 min-w-0 w-full">
            <div className="w-10 h-10 game-chamfer-sm border-2 border-border bg-muted shrink-0" />
            <div className="flex flex-col flex-1 min-w-0 gap-2 pt-0.5">
              <div className="h-3.5 w-3/4 bg-muted" />
              <div className="h-3 w-24 bg-muted/70" />
            </div>
          </div>
          <div className="flex items-center gap-2 self-end md:self-auto shrink-0">
            <div className="w-8 h-8 game-chamfer-sm bg-muted border-2 border-border" />
            <div className="w-8 h-8 game-chamfer-sm bg-muted border-2 border-border" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function NotificationsChannel() {
  const profile = useAuthStore((s) => s.profile);
  const isAuthLoading = useAuthStore((s) => s.isLoading);
  const loginWithDiscord = useAuthStore((s) => s.loginWithDiscord);

  const notifications = useNotificationStore((s) => s.notifications);
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const isLoading = useNotificationStore((s) => s.isLoading);
  const fetchNotifications = useNotificationStore((s) => s.fetchNotifications);
  const markAllAsRead = useNotificationStore((s) => s.markAllAsRead);
  const markAsRead = useNotificationStore((s) => s.markAsRead);
  const deleteNotification = useNotificationStore((s) => s.deleteNotification);
  const deleteAllNotifications = useNotificationStore(
    (s) => s.deleteAllNotifications
  );
  const restoreNotification = useNotificationStore(
    (s) => s.restoreNotification
  );
  const addToast = useToastStore((s) => s.addToast);

  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [groupSimilar, setGroupSimilar] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  const isNotificationsLoading = isLoading || isAuthLoading;
  const showNotificationsSkeleton = useShowDelay(isNotificationsLoading);

  useEffect(() => {
    void fetchNotifications(profile?.id || null);
  }, [profile?.id, fetchNotifications]);

  const handleMarkAll = () => {
    if (unreadCount === 0) return;
    const count = unreadCount;
    triggerHaptic("medium");
    void markAllAsRead(profile?.id || null);
    addToast(
      `Marked ${count} ${count === 1 ? "notification" : "notifications"} as read.`,
      "success"
    );
  };

  const handleClearAll = () => {
    if (notifications.length === 0) return;
    triggerHaptic("heavy");
    void deleteAllNotifications(profile?.id || null);
    setConfirmClearAll(false);
  };

  const handleDeleteNotification = (
    notification: AppNotification,
    index: number
  ) => {
    const snapshot = { ...notification };
    triggerHaptic("light");
    void deleteNotification(notification.id);
    addToast("Notification removed.", "info", {
      action: {
        label: "Undo",
        onClick: () => {
          void restoreNotification(snapshot, index);
          addToast("Notification restored.", "success");
        },
      },
    });
  };

  const handleNotificationClick = async (notification: AppNotification) => {
    if (!notification.is_read) {
      void markAsRead(notification.id);
    }

    if (notification.type === "value_update" || notification.action_url === "/home") {
      window.document.dispatchEvent(
        new CustomEvent("navigate", { detail: "home" })
      );
      return;
    }

    if (
      notification.ad_id &&
      (notification.type === "comment" ||
        notification.type === "reply" ||
        notification.type === "upvote" ||
        notification.type === "warning" ||
        notification.type === "system")
    ) {
      void useAdInteractionStore
        .getState()
        .openAdContext(notification.ad_id, profile?.id);
    } else if (
      notification.type === "system" &&
      notification.message?.toLowerCase().includes("cooldown")
    ) {
      useTradeStore.getState().setComposerOpen(true);
    }
  };

  const handleClearRead = () => {
    const readItems = notifications.filter((n) => n.is_read);
    if (readItems.length === 0) return;
    triggerHaptic("medium");
    readItems.forEach((n) => {
      void deleteNotification(n.id);
    });
    addToast(
      `Cleared ${readItems.length} read ${readItems.length === 1 ? "notification" : "notifications"}.`,
      "info"
    );
  };

  const handleGroupClick = async (group: NotificationGroup) => {
    for (const item of group.items) {
      if (!item.is_read) {
        void markAsRead(item.id);
      }
    }
    await handleNotificationClick(group.latest);
  };

  const handleMarkGroupRead = (group: NotificationGroup) => {
    triggerHaptic("light");
    group.items.forEach((item) => {
      if (!item.is_read) {
        void markAsRead(item.id);
      }
    });
  };

  const handleDeleteGroup = (group: NotificationGroup) => {
    if (group.items.length === 1) {
      const idx = notifications.findIndex((n) => n.id === group.latest.id);
      handleDeleteNotification(group.latest, idx >= 0 ? idx : 0);
      return;
    }
    triggerHaptic("light");
    group.items.forEach((item) => {
      void deleteNotification(item.id);
    });
    addToast(`Removed ${group.items.length} notifications.`, "info");
  };

  // Filtered notifications based on tab + search
  const filteredNotifications = useMemo(() => {
    const byTab = (() => {
      switch (activeTab) {
        case "unread":
          return notifications.filter((n) => !n.is_read);
        case "trading":
          return notifications.filter(
            (n) =>
              n.type === "comment" || n.type === "reply" || n.type === "upvote"
          );
        case "system":
          return notifications.filter(
            (n) =>
              n.type === "system" ||
              n.type === "value_update" ||
              n.type === "warning"
          );
        case "all":
        default:
          return notifications;
      }
    })();

    const q = searchQuery.trim().toLowerCase();
    if (!q) return byTab;
    return byTab.filter((n) => {
      const actor = n.actor?.username?.toLowerCase() || "";
      const msg = n.message?.toLowerCase() || "";
      const title = n.title?.toLowerCase() || "";
      const adId = n.ad_id?.toLowerCase() || "";
      return (
        actor.includes(q) ||
        msg.includes(q) ||
        title.includes(q) ||
        adId.includes(q)
      );
    });
  }, [notifications, activeTab, searchQuery]);

  const groupedNotifications = useMemo<NotificationGroup[]>(() => {
    if (!groupSimilar) {
      return filteredNotifications.map((n) => ({
        key: n.id,
        items: [n],
        latest: n,
        unreadCount: n.is_read ? 0 : 1,
      }));
    }

    const groups: NotificationGroup[] = [];
    const groupMap = new Map<string, NotificationGroup>();

    for (const n of filteredNotifications) {
      const canGroup =
        Boolean(n.ad_id) &&
        (n.type === "upvote" || n.type === "comment" || n.type === "reply");
      const key = canGroup ? `${n.type}:${n.ad_id}` : n.id;
      const existing = groupMap.get(key);
      if (existing) {
        existing.items.push(n);
        if (!n.is_read) existing.unreadCount += 1;
      } else {
        const g: NotificationGroup = {
          key,
          items: [n],
          latest: n,
          unreadCount: n.is_read ? 0 : 1,
        };
        groupMap.set(key, g);
        groups.push(g);
      }
    }

    return groups;
  }, [filteredNotifications, groupSimilar]);

  const readCount = notifications.length - unreadCount;

  return (
    <div className="w-full h-full flex flex-col items-center custom-scrollbar overflow-y-auto px-4 md:px-8 py-6 md:py-10 bg-background text-foreground">
      <div className="w-full max-w-4xl flex flex-col gap-5">
        {/* Game-HUD Header */}
        <div className="game-chamfer border-2 border-border bg-card overflow-hidden shadow-lg">
          <div className="game-header-bar relative overflow-hidden px-5 py-3.5 border-b-2 border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="absolute inset-0 game-halftone pointer-events-none opacity-40" />
            <div className="relative z-10 flex items-center gap-3">
              <GiRingingBell className="w-6 h-6 text-white shrink-0" />
              <h1 className="text-xl sm:text-2xl font-black italic uppercase tracking-wider text-white game-text-outline">
                Notifications
              </h1>
              {unreadCount > 0 && (
                <span className="game-skew px-2.5 py-0.5 bg-black/40 border-2 border-white/30 text-[11px] font-black italic uppercase tracking-wider text-white tabular-nums">
                  <span className="game-unskew block">{unreadCount} Unread</span>
                </span>
              )}
            </div>

            {/* Power Tool Actions */}
            <div className="relative z-10 flex items-center flex-wrap gap-2 self-start sm:self-auto shrink-0">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAll}
                  className="game-skew game-sheen flex items-center gap-1.5 px-3 py-1.5 bg-primary text-primary-foreground border-2 border-white/25 text-[11px] font-black italic uppercase tracking-wider transition-[filter,transform] hover:brightness-110 active:scale-95 cursor-pointer"
                >
                  <span className="game-unskew flex items-center gap-1.5">
                    <GiChecklist className="w-3.5 h-3.5 shrink-0" />
                    <span>Mark All Read</span>
                  </span>
                </button>
              )}

              {readCount > 0 && (
                <button
                  type="button"
                  onClick={handleClearRead}
                  className="game-skew flex items-center gap-1.5 px-3 py-1.5 bg-black/35 hover:bg-black/55 text-white border-2 border-white/20 text-[11px] font-black italic uppercase tracking-wider transition-colors cursor-pointer"
                >
                  <span className="game-unskew">Clear Read ({readCount})</span>
                </button>
              )}

              {notifications.length > 0 && (
                confirmClearAll ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleClearAll}
                      className="game-skew px-3 py-1.5 bg-destructive text-white border-2 border-white/30 text-[11px] font-black italic uppercase tracking-wider cursor-pointer"
                    >
                      <span className="game-unskew block">Confirm</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(false)}
                      className="game-skew px-2.5 py-1.5 bg-black/40 text-white border-2 border-white/20 text-[11px] font-bold uppercase cursor-pointer"
                    >
                      <span className="game-unskew block">Cancel</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(true)}
                    className="game-skew flex items-center gap-1.5 px-3 py-1.5 bg-black/35 hover:bg-destructive/80 text-white border-2 border-white/20 text-[11px] font-black italic uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    <span className="game-unskew flex items-center gap-1.5">
                      <GiTrashCan className="w-3.5 h-3.5 shrink-0" />
                      <span>Clear All</span>
                    </span>
                  </button>
                )
              )}
            </div>
          </div>

          {/* Filter Bar + Search + Grouping Toggle */}
          {notifications.length > 0 && (
            <div className="p-3.5 bg-popover/50 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar">
                {(
                  [
                    { id: "all", label: "All", count: notifications.length },
                    { id: "unread", label: "Unread", count: unreadCount },
                    {
                      id: "trading",
                      label: "Trading",
                      count: notifications.filter(
                        (n) =>
                          n.type === "comment" ||
                          n.type === "reply" ||
                          n.type === "upvote"
                      ).length,
                    },
                    {
                      id: "system",
                      label: "Updates",
                      count: notifications.filter(
                        (n) =>
                          n.type === "system" ||
                          n.type === "value_update" ||
                          n.type === "warning"
                      ).length,
                    },
                  ] as const
                ).map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic("light");
                        setActiveTab(tab.id);
                      }}
                      className={`game-skew px-3.5 py-1.5 text-[11px] font-black italic uppercase tracking-wider border-2 transition-colors flex items-center gap-1.5 cursor-pointer shrink-0 ${
                        active
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-card text-muted-foreground border-border hover:border-primary/50 hover:text-foreground"
                      }`}
                    >
                      <span className="game-unskew flex items-center gap-1.5">
                        <span>{tab.label}</span>
                        {tab.count > 0 && (
                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.2 rounded-sm ${
                              active
                                ? "bg-black/25 text-white"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {tab.count}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter alerts…"
                  aria-label="Filter notifications"
                  className="w-full md:w-44 bg-card border-2 border-border game-chamfer-sm px-3 py-1.5 text-[12px] text-foreground outline-none focus:border-primary transition-colors"
                />
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic("light");
                    setGroupSimilar((v) => !v);
                  }}
                  title="Group repeated upvotes or comments on the same listing"
                  className={`game-skew px-3 py-1.5 text-[11px] font-black italic uppercase tracking-wider border-2 transition-colors cursor-pointer shrink-0 ${
                    groupSimilar
                      ? "bg-primary/15 text-primary border-primary/60"
                      : "bg-card text-muted-foreground border-border hover:text-foreground"
                  }`}
                >
                  <span className="game-unskew block">
                    {groupSimilar ? "Grouped" : "Raw Feed"}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Guest Banner if not signed in */}
        {!profile && !isAuthLoading && (
          <div className="p-4 bg-card border-2 border-border game-chamfer-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-2.5 text-[12.5px] text-muted-foreground">
              <GiCharacter className="w-4 h-4 text-[#5865F2] shrink-0" />
              <span>
                Sign in with Discord to receive live listing alerts.
              </span>
            </div>
            <button
              type="button"
              onClick={loginWithDiscord}
              className="game-skew game-sheen px-4 py-1.5 bg-[#5865F2] hover:brightness-110 text-white border-2 border-white/25 text-[11.5px] font-black italic uppercase tracking-wider transition-[filter] shrink-0 cursor-pointer"
            >
              <span className="game-unskew block">Sign In</span>
            </button>
          </div>
        )}

        {/* Notifications Feed */}
        {isNotificationsLoading ? (
          showNotificationsSkeleton ? (
            <NotificationsSkeletonList count={4} />
          ) : null
        ) : !profile ? (
          <EmptyState
            icon={<GiCharacter className="w-5 h-5 text-[#5865F2]" />}
            title="Sign in with Discord to view your notifications"
            description="Log in with Discord to receive live alerts when other traders comment on or upvote your listings."
            action={{
              label: "Sign In with Discord",
              onClick: loginWithDiscord,
            }}
          />
        ) : groupedNotifications.length === 0 ? (
          <EmptyState
            icon={<GiRingingBell className="w-5 h-5" />}
            title={
              searchQuery.trim()
                ? "No Matching Alerts"
                : activeTab === "all"
                ? "All Caught Up"
                : `No ${activeTab} Alerts`
            }
            description={
              searchQuery.trim()
                ? "Try clearing your filter query."
                : "Activity on your listings and value updates will appear here."
            }
            action={{
              label: searchQuery.trim() ? "Clear Filter" : "Browse Trading Board",
              onClick: () => {
                if (searchQuery.trim()) {
                  setSearchQuery("");
                } else {
                  window.document.dispatchEvent(
                    new CustomEvent("navigate", { detail: "trading-ads" })
                  );
                }
              },
            }}
          />
        ) : (
          <div className="flex flex-col gap-2.5">
            {groupedNotifications.map((group) => {
              const notification = group.latest;
              const isGroup = group.items.length > 1;
              const hasUnread = group.unreadCount > 0;
              const isValueUpdate = notification.type === "value_update";
              const isWarning = notification.type === "warning";
              const isUpvote = notification.type === "upvote";
              const isReply = notification.type === "reply";
              const isComment = notification.type === "comment";

              const accentBorder = isWarning
                ? "border-l-[#f97316]"
                : isValueUpdate
                ? "border-l-[#23a559]"
                : isReply || isComment
                ? "border-l-[#5865F2]"
                : "border-l-primary";

              const uniqueActors = Array.from(
                new Set(
                  group.items
                    .map((i) => i.actor?.username)
                    .filter((u): u is string => Boolean(u))
                )
              );

              const headline = isValueUpdate
                ? "Market values updated"
                : isWarning
                ? notification.actor?.username
                  ? `Staff notice from @${notification.actor.username}`
                  : "Staff notice"
                : isGroup
                ? (() => {
                    const lead = uniqueActors[0] || "A trader";
                    const others = group.items.length - 1;
                    if (isUpvote) {
                      return `${lead} + ${others} more upvoted listing`;
                    }
                    if (isReply) {
                      return `${group.items.length} replies on your comment`;
                    }
                    return `${group.items.length} comments on listing`;
                  })()
                : isUpvote
                ? `${notification.actor?.username || "A trader"} upvoted your ${
                    notification.comment_id ? "comment" : "listing"
                  }`
                : isReply
                ? `${notification.actor?.username || "A trader"} replied to your comment`
                : isComment
                ? `${notification.actor?.username || "A trader"} commented on your listing`
                : notification.title || "System alert";

              return (
                <div
                  key={group.key}
                  className={`group relative flex flex-col md:flex-row items-start md:items-center gap-3.5 p-3.5 game-chamfer-sm border-2 border-l-[4px] ${accentBorder} transition-colors ${
                    hasUnread
                      ? "border-primary/60 bg-primary/5"
                      : "border-border bg-card hover:border-primary/40"
                  }`}
                >
                  <div
                    className="flex-1 flex items-start gap-3.5 min-w-0 w-full cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      void handleGroupClick(group);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        void handleGroupClick(group);
                      }
                    }}
                    aria-label={
                      hasUnread
                        ? "Open and mark read"
                        : "Open notification"
                    }
                  >
                    {/* Icon / Avatar */}
                    {isValueUpdate ? (
                      <div className="w-10 h-10 game-chamfer-sm border-2 border-[#23a559]/50 bg-[#23a559]/15 flex items-center justify-center shrink-0 text-[#23a559]">
                        <GiProgression className="w-5 h-5" />
                      </div>
                    ) : isWarning ? (
                      <div className="w-10 h-10 game-chamfer-sm border-2 border-[#f97316]/50 bg-[#f97316]/15 flex items-center justify-center shrink-0 text-[#f97316]">
                        <GiShield className="w-5 h-5" />
                      </div>
                    ) : notification.type === "system" ? (
                      <div className="w-10 h-10 game-chamfer-sm border-2 border-border bg-muted flex items-center justify-center shrink-0 text-foreground">
                        <GiScrollUnfurled className="w-5 h-5 text-primary" />
                      </div>
                    ) : (
                      <div className="relative shrink-0">
                        <UserAvatar
                          avatarUrl={notification.actor?.avatar_url}
                          username={notification.actor?.username}
                          discordId={notification.actor?.discord_id}
                          className="w-10 h-10 game-chamfer-sm border-2 border-border bg-muted"
                        />
                        {isGroup && (
                          <span className="game-skew absolute -bottom-1 -right-1 px-1.5 py-0.2 bg-primary text-primary-foreground border border-white/30 text-[9px] font-black italic leading-tight">
                            <span className="game-unskew block">
                              {group.items.length}x
                            </span>
                          </span>
                        )}
                      </div>
                    )}

                    {/* Content */}
                    <div className="flex flex-col flex-1 min-w-0 gap-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {isValueUpdate && (
                          <span className="game-skew game-sheen px-2 py-0.5 bg-[#23a559] text-white border border-white/25 font-black italic text-[10px] uppercase tracking-wider">
                            <span className="game-unskew block game-text-outline">
                              Value Update
                            </span>
                          </span>
                        )}
                        {isWarning && (
                          <span className="game-skew game-sheen px-2 py-0.5 bg-[#f97316] text-white border border-white/25 font-black italic text-[10px] uppercase tracking-wider">
                            <span className="game-unskew block game-text-outline">
                              Staff Notice
                            </span>
                          </span>
                        )}
                        {isReply && (
                          <span className="game-skew game-sheen px-2 py-0.5 bg-[#5865F2] text-white border border-white/25 font-black italic text-[10px] uppercase tracking-wider">
                            <span className="game-unskew block game-text-outline">
                              Reply
                            </span>
                          </span>
                        )}
                        {isComment && (
                          <span className="game-skew game-sheen px-2 py-0.5 bg-[#5865F2] text-white border border-white/25 font-black italic text-[10px] uppercase tracking-wider">
                            <span className="game-unskew block game-text-outline">
                              Comment
                            </span>
                          </span>
                        )}
                        {isUpvote && (
                          <span className="game-skew game-sheen px-2 py-0.5 bg-primary text-primary-foreground border border-white/25 font-black italic text-[10px] uppercase tracking-wider">
                            <span className="game-unskew block game-text-outline">
                              Upvote
                            </span>
                          </span>
                        )}

                        <span className="text-[13px] font-black italic tracking-tight text-foreground">
                          {headline}
                        </span>

                        {hasUnread && (
                          <span
                            className="w-2 h-2 rotate-45 bg-primary shrink-0"
                            title="Unread"
                          />
                        )}
                      </div>

                      {notification.message && (
                        <p className="text-[12px] text-muted-foreground leading-snug line-clamp-2">
                          {notification.message}
                        </p>
                      )}

                      <div className="flex items-center gap-3 text-[11px] font-mono text-muted-foreground mt-0.5">
                        <span>
                          {formatDistanceToNow(new Date(notification.created_at), {
                            addSuffix: true,
                          })}
                        </span>
                        {notification.ad_id && (
                          <span className="text-primary font-black italic uppercase tracking-wider text-[10px] group-hover:underline">
                            Open Thread #{notification.ad_id.slice(0, 6)} →
                          </span>
                        )}
                        {isValueUpdate && (
                          <span className="text-[#23a559] font-black italic uppercase tracking-wider text-[10px] group-hover:underline">
                            Open Update Log →
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1.5 self-end md:self-center shrink-0">
                    {hasUnread && (
                      <button
                        type="button"
                        onClick={() => handleMarkGroupRead(group)}
                        aria-label="Mark as read"
                        title="Mark as read"
                        className="p-2 min-w-[34px] min-h-[34px] flex items-center justify-center text-muted-foreground hover:text-primary bg-popover/70 hover:bg-primary/15 border-2 border-border hover:border-primary/50 game-chamfer-sm transition-colors cursor-pointer touch-manipulation"
                      >
                        <GiCheckMark className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDeleteGroup(group)}
                      aria-label="Delete notification"
                      title="Remove"
                      className="p-2 min-w-[34px] min-h-[34px] flex items-center justify-center text-muted-foreground hover:text-destructive bg-popover/70 hover:bg-destructive/15 border-2 border-border hover:border-destructive/50 game-chamfer-sm transition-colors cursor-pointer touch-manipulation"
                    >
                      <GiTrashCan className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
