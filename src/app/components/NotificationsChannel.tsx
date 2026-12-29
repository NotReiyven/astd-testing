import { useState, useMemo, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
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
import { Search, X, ArrowUpRight } from "lucide-react";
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
import {
  MOTION_EASING_ARRAY,
  MOTION_SPRING,
  usePrefersReducedMotion,
} from "../../lib/motionTokens";
import { UserAvatar } from "./shared/UserAvatar";
import { BrandLogo } from "./shared/BrandLogo";

function formatDistanceToNow(
  dateInput: Date | number | string,
  options?: { addSuffix?: boolean }
): string {
  const time =
    typeof dateInput === "number" ? dateInput : new Date(dateInput).getTime();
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
  if (diffMonths < 12)
    return `${diffMonths}mo${options?.addSuffix ? " ago" : ""}`;
  const diffYears = Math.floor(diffDays / 365);
  return `${diffYears}y${options?.addSuffix ? " ago" : ""}`;
}

type FilterTab = "all" | "unread" | "trading" | "system";

interface NotificationGroup {
  key: string;
  items: AppNotification[];
  latest: AppNotification;
  unreadCount: number;
}

const CARD_TILTS = [
  "md:-rotate-[0.45deg]",
  "md:rotate-[0.4deg]",
  "md:rotate-[0.28deg]",
  "md:-rotate-[0.35deg]",
];

const TAB_TILTS: Record<FilterTab, string> = {
  all: "md:-rotate-[1deg]",
  unread: "md:rotate-[0.8deg]",
  trading: "md:-rotate-[0.7deg]",
  system: "md:rotate-[0.9deg]",
};

function NotificationsSkeletonList({ count = 4 }: { count?: number }) {
  return (
    <div
      className="flex flex-col gap-3"
      role="status"
      aria-busy="true"
      aria-label="Loading notifications"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className={`flex flex-col md:flex-row items-start md:items-center gap-4 p-4 border border-border-strong bg-card p-halftone ${
            CARD_TILTS[idx % CARD_TILTS.length]
          }`}
        >
          <div className="flex-1 flex items-start gap-3.5 min-w-0 w-full">
            <div className="w-11 h-11 border-2 border-border-strong bg-background shrink-0" />
            <div className="flex flex-col flex-1 min-w-0 gap-2 pt-0.5">
              <div className="h-3.5 w-2/3 bg-muted border border-border" />
              <div className="h-3 w-1/3 bg-muted/70 border border-border" />
            </div>
          </div>
          <div className="flex items-center gap-2 self-end md:self-auto shrink-0">
            <div className="w-8 h-8 p-skew bg-background border border-border-strong" />
            <div className="w-8 h-8 p-skew bg-background border border-border-strong" />
          </div>
        </div>
      ))}
    </div>
  );
}

function PersonaEmptyCard({
  icon,
  kicker,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon: React.ReactNode;
  kicker: string;
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className="relative isolate md:-rotate-[0.4deg]">
      <div
        aria-hidden="true"
        className="absolute inset-0 translate-x-[6px] translate-y-[6px] border border-border-strong bg-foreground/[0.03] p-slash-bg -z-10 pointer-events-none"
      />
      <div className="relative overflow-hidden border-2 border-foreground bg-card p-halftone px-6 py-12 flex flex-col items-center text-center">
        <BrandLogo className="pointer-events-none select-none absolute -right-8 -bottom-10 w-44 h-44 text-foreground/[0.045] -rotate-[14deg]" />

        <div className="relative z-10 flex flex-col items-center">
          <span className="p-skew bg-foreground text-background px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] mb-4">
            <span className="p-unskew inline-block">{kicker}</span>
          </span>

          <div className="w-12 h-12 p-skew bg-background border-2 border-foreground flex items-center justify-center mb-4 p-hard-shadow-sm text-foreground">
            <span className="p-unskew flex items-center justify-center">
              {icon}
            </span>
          </div>

          <h2 className="font-black italic uppercase tracking-[-0.02em] text-xl sm:text-2xl text-foreground">
            {title}
          </h2>
          <p className="mt-2 text-[13px] text-muted-foreground leading-relaxed max-w-md">
            {description}
          </p>

          <button
            type="button"
            onClick={onAction}
            className="mt-6 p-skew p-hard-press p-hard-shadow-sm game-sheen px-5 py-2 bg-foreground text-background border border-foreground text-xs font-black italic uppercase tracking-wider cursor-pointer"
          >
            <span className="p-unskew inline-flex items-center gap-1.5">
              <span>{actionLabel}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function NotificationsChannel() {
  const profile = useAuthStore((s) => s.profile);
  const isAuthLoading = useAuthStore((s) => s.isLoading);
  const loginWithDiscord = useAuthStore((s) => s.loginWithDiscord);
  const reducedMotion = usePrefersReducedMotion();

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

    if (
      notification.type === "value_update" ||
      notification.action_url === "/home"
    ) {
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
      `Cleared ${readItems.length} read ${
        readItems.length === 1 ? "notification" : "notifications"
      }.`,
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

  const tradingCount = useMemo(
    () =>
      notifications.filter(
        (n) => n.type === "comment" || n.type === "reply" || n.type === "upvote"
      ).length,
    [notifications]
  );

  const systemCount = useMemo(
    () =>
      notifications.filter(
        (n) =>
          n.type === "system" ||
          n.type === "value_update" ||
          n.type === "warning"
      ).length,
    [notifications]
  );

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

  const filterTabs: { id: FilterTab; label: string; count: number }[] = [
    { id: "all", label: "All", count: notifications.length },
    { id: "unread", label: "Unread", count: unreadCount },
    { id: "trading", label: "Trading", count: tradingCount },
    { id: "system", label: "Updates", count: systemCount },
  ];

  return (
    <div className="relative w-full h-full overflow-hidden bg-canvas-dots text-foreground">
      {/* Subtle Ambient Star Watermarks (strictly scoped to channel pane) */}
      <BrandLogo className="pointer-events-none select-none absolute -right-14 -bottom-10 w-[300px] h-[300px] text-foreground/[0.032] -rotate-[14deg] z-0" />
      <BrandLogo className="pointer-events-none select-none absolute -left-10 -top-12 w-[210px] h-[210px] text-foreground/[0.025] rotate-[18deg] z-0 hidden xl:block" />

      <div className="relative z-10 w-full h-full flex flex-col items-center custom-scrollbar overflow-y-auto overflow-x-clip px-3 sm:px-6 md:px-8 py-5 md:py-9">
        <div className="w-full max-w-4xl flex flex-col gap-6 pb-10">
        {/* Persona Command Header with Offset Backing Frame */}
        <div className="relative isolate md:-rotate-[0.35deg]">
          <div
            aria-hidden="true"
            className="absolute inset-0 translate-x-[6px] translate-y-[6px] border border-border-strong bg-foreground/[0.035] p-slash-bg -z-10 pointer-events-none"
          />

          <div className="relative border-2 border-foreground bg-card overflow-hidden">
            {/* Top Editorial Banner */}
            <div className="relative overflow-hidden px-4 sm:px-6 py-4 sm:py-5 bg-background p-halftone border-b-2 border-foreground flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <span
                aria-hidden="true"
                className="p-ghost-num pointer-events-none select-none font-black italic text-[76px] sm:text-[96px] leading-none absolute right-4 -bottom-4 opacity-70"
              >
                {String(unreadCount > 0 ? unreadCount : notifications.length).padStart(
                  2,
                  "0"
                )}
              </span>

              <div className="relative z-10 flex items-center gap-3.5 min-w-0">
                <span className="p-skew w-10 h-10 bg-foreground text-background border-2 border-foreground flex items-center justify-center shrink-0 p-hard-shadow-sm -rotate-[3deg]">
                  <GiRingingBell className="w-5 h-5 p-unskew" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                      LIVE ALERTS
                    </span>
                    {unreadCount > 0 && (
                      <span className="p-skew px-2 py-0.5 bg-[#dc2626] text-white text-[9.5px] font-mono font-black uppercase tracking-wider tabular-nums shrink-0">
                        <span className="p-unskew inline-flex items-center gap-1">
                          <span className="w-1.5 h-1.5 bg-white rotate-45 inline-block" />
                          {unreadCount} New
                        </span>
                      </span>
                    )}
                  </div>
                  <h1 className="mt-0.5 text-2xl sm:text-[28px] font-black italic uppercase tracking-[-0.03em] leading-none text-foreground truncate">
                    Notifications
                  </h1>
                </div>
              </div>

              {/* Action Blades */}
              <div className="relative z-10 flex items-center flex-wrap gap-2 self-start sm:self-center shrink-0">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAll}
                    className="p-skew p-hard-press p-hard-shadow-sm game-sheen flex items-center gap-1.5 px-3.5 py-1.5 bg-foreground text-background border border-foreground text-[10.5px] font-black italic uppercase tracking-wider cursor-pointer"
                  >
                    <span className="p-unskew flex items-center gap-1.5">
                      <GiChecklist className="w-3.5 h-3.5 shrink-0" />
                      <span>Mark All Read</span>
                    </span>
                  </button>
                )}

                {readCount > 0 && (
                  <button
                    type="button"
                    onClick={handleClearRead}
                    className="p-skew p-hard-press flex items-center gap-1.5 px-3 py-1.5 bg-card hover:bg-foreground text-foreground hover:text-background border border-border-strong hover:border-foreground text-[10.5px] font-black italic uppercase tracking-wider cursor-pointer"
                  >
                    <span className="p-unskew">Clear Read ({readCount})</span>
                  </button>
                )}

                {notifications.length > 0 &&
                  (confirmClearAll ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleClearAll}
                        className="p-skew p-hard-press px-3 py-1.5 bg-[#b91c1c] hover:bg-[#dc2626] text-white border border-[#dc2626] text-[10.5px] font-black italic uppercase tracking-wider cursor-pointer"
                      >
                        <span className="p-unskew block">Yes, Clear All</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearAll(false)}
                        className="p-skew px-2.5 py-1.5 bg-card text-foreground border border-border-strong hover:border-foreground text-[10.5px] font-bold uppercase cursor-pointer"
                      >
                        <span className="p-unskew block">Cancel</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(true)}
                      className="p-skew p-hard-press flex items-center gap-1.5 px-3 py-1.5 bg-card hover:bg-[#b91c1c] text-foreground hover:text-white border border-border-strong hover:border-[#b91c1c] text-[10.5px] font-black italic uppercase tracking-wider cursor-pointer"
                    >
                      <span className="p-unskew flex items-center gap-1.5">
                        <GiTrashCan className="w-3.5 h-3.5 shrink-0" />
                        <span>Clear All</span>
                      </span>
                    </button>
                  ))}
              </div>
            </div>

            {/* Filter Rail + Search Terminal + Grouping Toggle */}
            {notifications.length > 0 && (
              <div className="px-4 sm:px-6 py-3.5 bg-card flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div
                  role="tablist"
                  aria-label="Filter notifications by type"
                  className="flex items-center gap-2 overflow-x-auto hide-scrollbar py-1 px-0.5"
                >
                  {filterTabs.map((tab) => {
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          triggerHaptic("light");
                          setActiveTab(tab.id);
                        }}
                        className={`relative p-skew overflow-hidden border px-3.5 py-1.5 text-[10.5px] font-black italic uppercase tracking-wider cursor-pointer shrink-0 transition-colors ${TAB_TILTS[tab.id]} ${
                          active
                            ? "border-foreground text-background"
                            : "bg-background text-muted-foreground border-border-strong hover:border-foreground hover:text-foreground"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="notif-filter-plate"
                            transition={MOTION_SPRING.tabIndicator}
                            className="absolute inset-0 bg-foreground"
                          />
                        )}
                        <span className="relative z-10 p-unskew flex items-center gap-1.5">
                          <span>{tab.label}</span>
                          {tab.count > 0 && (
                            <span
                              className={`text-[10px] font-mono px-1.5 tabular-nums ${
                                active
                                  ? "bg-background/20 text-background"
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
                  <div className="relative flex-1 lg:w-52 p-cut-sm border border-border-strong focus-within:border-foreground bg-input flex items-center transition-colors">
                    <Search className="w-3.5 h-3.5 text-muted-foreground ml-2.5 shrink-0" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter alerts..."
                      aria-label="Filter notifications"
                      className="w-full bg-transparent px-2 py-1.5 text-[12px] text-foreground outline-none placeholder:text-muted-foreground"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        aria-label="Clear filter"
                        className="p-1 mr-1 text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic("light");
                      setGroupSimilar((v) => !v);
                    }}
                    title="Group repeated upvotes or comments on the same listing"
                    className={`p-skew p-hard-press px-3 py-1.5 text-[10px] font-mono font-bold uppercase tracking-[0.14em] border cursor-pointer shrink-0 ${
                      groupSimilar
                        ? "bg-foreground text-background border-foreground"
                        : "bg-background text-muted-foreground border-border-strong hover:text-foreground hover:border-foreground"
                    }`}
                  >
                    <span className="p-unskew block">
                      {groupSimilar ? "Grouped" : "Raw Feed"}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Guest Banner if not signed in */}
        {!profile && !isAuthLoading && (
          <div className="relative isolate md:rotate-[0.45deg]">
            <div
              aria-hidden="true"
              className="absolute inset-0 translate-x-[5px] translate-y-[5px] border border-border-strong p-slash-bg -z-10 pointer-events-none"
            />
            <div className="p-4 bg-card border-2 border-foreground flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-[13px] text-muted-foreground">
                <span className="p-skew w-8 h-8 bg-foreground text-background flex items-center justify-center shrink-0">
                  <GiCharacter className="w-4 h-4 p-unskew" />
                </span>
                <span>
                  Sign in with Discord to receive live listing alerts, replies,
                  and market updates.
                </span>
              </div>
              <button
                type="button"
                onClick={loginWithDiscord}
                className="p-skew p-hard-press p-hard-shadow-sm game-sheen px-4 py-1.5 bg-foreground text-background border border-foreground text-[11px] font-black italic uppercase tracking-wider shrink-0 cursor-pointer self-start sm:self-center"
              >
                <span className="p-unskew block">Sign In</span>
              </button>
            </div>
          </div>
        )}

        {/* Notifications Feed */}
        {isNotificationsLoading ? (
          showNotificationsSkeleton ? (
            <NotificationsSkeletonList count={4} />
          ) : null
        ) : !profile ? (
          <PersonaEmptyCard
            icon={<GiCharacter className="w-5 h-5" />}
            kicker="SIGN IN"
            title="Sign In to View Alerts"
            description="Sign in with Discord to see comments, replies, upvotes on your ads, staff notices, and value updates."
            actionLabel="Sign In with Discord"
            onAction={loginWithDiscord}
          />
        ) : groupedNotifications.length === 0 ? (
          <PersonaEmptyCard
            icon={<GiRingingBell className="w-5 h-5" />}
            kicker={searchQuery.trim() ? "NO RESULTS" : "ALL CLEAR"}
            title={
              searchQuery.trim()
                ? "No Matching Alerts"
                : activeTab === "all"
                ? "All Caught Up"
                : `No ${activeTab} Alerts`
            }
            description={
              searchQuery.trim()
                ? "No notifications matched what you searched for."
                : "Comments on your trade ads, replies, and value updates will show up here."
            }
            actionLabel={
              searchQuery.trim() ? "Clear Filter" : "Browse Trading Board"
            }
            onAction={() => {
              if (searchQuery.trim()) {
                setSearchQuery("");
              } else {
                window.document.dispatchEvent(
                  new CustomEvent("navigate", { detail: "trading-ads" })
                );
              }
            }}
          />
        ) : (
          <div className="flex flex-col gap-3">
            <AnimatePresence initial={false}>
              {groupedNotifications.map((group, idx) => {
                const notification = group.latest;
                const isGroup = group.items.length > 1;
                const hasUnread = group.unreadCount > 0;
                const isValueUpdate = notification.type === "value_update";
                const isWarning = notification.type === "warning";
                const isUpvote = notification.type === "upvote";
                const isReply = notification.type === "reply";
                const isComment = notification.type === "comment";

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
                  ? `${
                      notification.actor?.username || "A trader"
                    } replied to your comment`
                  : isComment
                  ? `${
                      notification.actor?.username || "A trader"
                    } commented on your listing`
                  : notification.title || "System alert";

                const indexLabel = String(idx + 1).padStart(2, "0");

                return (
                  <motion.div
                    key={group.key}
                    layout={!reducedMotion}
                    initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={
                      reducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, x: 24, transition: { duration: 0.14 } }
                    }
                    transition={{
                      duration: 0.18,
                      ease: MOTION_EASING_ARRAY.easeOut,
                    }}
                    className={`group relative overflow-hidden flex flex-col md:flex-row items-start md:items-center gap-3.5 p-4 p-cut-sm p-zine-hover ${
                      CARD_TILTS[idx % CARD_TILTS.length]
                    } ${
                      hasUnread
                        ? "border-2 border-foreground bg-card p-hard-shadow-sm"
                        : "border border-border-strong bg-card/80"
                    }`}
                  >
                    {/* Subtle Ghost Index Number */}
                    <span
                      aria-hidden="true"
                      className="p-ghost-num pointer-events-none select-none font-black italic text-[46px] leading-none absolute right-20 -bottom-2 opacity-40 hidden sm:block"
                    >
                      {indexLabel}
                    </span>

                    <div
                      className="relative z-10 flex-1 flex items-start gap-3.5 min-w-0 w-full cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-foreground"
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
                      {/* Portrait / Type Stamp */}
                      {isValueUpdate ? (
                        <div className="w-11 h-11 border-2 border-foreground/75 bg-background flex items-center justify-center shrink-0 text-success p-hard-shadow-sm">
                          <GiProgression className="w-5 h-5" />
                        </div>
                      ) : isWarning ? (
                        <div className="w-11 h-11 border-2 border-[#dc2626] bg-background flex items-center justify-center shrink-0 text-[#dc2626] p-hard-shadow-sm">
                          <GiShield className="w-5 h-5" />
                        </div>
                      ) : notification.type === "system" ? (
                        <div className="w-11 h-11 border-2 border-foreground/75 bg-background flex items-center justify-center shrink-0 text-foreground p-hard-shadow-sm">
                          <GiScrollUnfurled className="w-5 h-5" />
                        </div>
                      ) : (
                        <div className="relative shrink-0">
                          <UserAvatar
                            avatarUrl={notification.actor?.avatar_url}
                            username={notification.actor?.username}
                            discordId={notification.actor?.discord_id}
                            className="w-11 h-11 rounded-[2px] border-2 border-foreground/80 bg-muted"
                          />
                          {isGroup && (
                            <span className="p-skew absolute -bottom-1.5 -right-1.5 px-1.5 py-0.2 bg-foreground text-background text-[9px] font-mono font-black leading-tight tabular-nums border border-background">
                              <span className="p-unskew block">
                                {group.items.length}x
                              </span>
                            </span>
                          )}
                        </div>
                      )}

                      {/* Dispatch Content */}
                      <div className="flex flex-col flex-1 min-w-0 gap-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          {hasUnread && (
                            <span className="p-skew px-1.5 py-0.5 bg-[#dc2626] text-white font-mono font-black text-[9px] uppercase tracking-wider shrink-0">
                              <span className="p-unskew block">NEW</span>
                            </span>
                          )}
                          {isValueUpdate && (
                            <span className="p-skew px-2 py-0.5 bg-background text-foreground border border-border-strong font-mono font-black text-[9.5px] uppercase tracking-wider">
                              <span className="p-unskew flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rotate-45 bg-success" />
                                Value Update
                              </span>
                            </span>
                          )}
                          {isWarning && (
                            <span className="p-skew px-2 py-0.5 bg-background text-foreground border border-[#dc2626]/70 font-mono font-black text-[9.5px] uppercase tracking-wider">
                              <span className="p-unskew flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rotate-45 bg-[#dc2626]" />
                                Staff Notice
                              </span>
                            </span>
                          )}
                          {isReply && (
                            <span className="p-skew px-2 py-0.5 bg-background text-foreground border border-border-strong font-mono font-black text-[9.5px] uppercase tracking-wider">
                              <span className="p-unskew block">Reply</span>
                            </span>
                          )}
                          {isComment && (
                            <span className="p-skew px-2 py-0.5 bg-background text-foreground border border-border-strong font-mono font-black text-[9.5px] uppercase tracking-wider">
                              <span className="p-unskew block">Comment</span>
                            </span>
                          )}
                          {isUpvote && (
                            <span className="p-skew px-2 py-0.5 bg-foreground text-background border border-foreground font-mono font-black text-[9.5px] uppercase tracking-wider">
                              <span className="p-unskew block">Upvote</span>
                            </span>
                          )}

                          <span className="text-[13.5px] font-black italic tracking-tight text-foreground">
                            {headline}
                          </span>
                        </div>

                        {notification.message && (
                          <p className="text-[12.5px] text-muted-foreground leading-snug line-clamp-2">
                            {notification.message}
                          </p>
                        )}

                        <div className="flex items-center gap-3 text-[10.5px] font-mono uppercase tracking-[0.12em] text-muted-foreground mt-0.5 flex-wrap">
                          <span>
                            {formatDistanceToNow(
                              new Date(notification.created_at),
                              { addSuffix: true }
                            )}
                          </span>
                          {notification.ad_id && (
                            <span className="text-foreground font-bold inline-flex items-center gap-0.5 group-hover:underline">
                              Thread #{notification.ad_id.slice(0, 6)}
                              <ArrowUpRight className="w-3 h-3" />
                            </span>
                          )}
                          {isValueUpdate && (
                            <span className="text-foreground font-bold inline-flex items-center gap-0.5 group-hover:underline">
                              Update Log
                              <ArrowUpRight className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Crisp Skewed Controls */}
                    <div className="relative z-10 flex items-center gap-1.5 self-end md:self-center shrink-0 px-1 md:px-0">
                      {hasUnread && (
                        <button
                          type="button"
                          onClick={() => handleMarkGroupRead(group)}
                          aria-label="Mark as read"
                          title="Mark as read"
                          className="p-skew p-hard-press w-8 h-8 flex items-center justify-center text-foreground hover:text-background bg-background hover:bg-foreground border border-border-strong hover:border-foreground cursor-pointer touch-manipulation"
                        >
                          <GiCheckMark className="w-3.5 h-3.5 p-unskew" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDeleteGroup(group)}
                        aria-label="Delete notification"
                        title="Remove"
                        className="p-skew p-hard-press w-8 h-8 flex items-center justify-center text-muted-foreground hover:text-white bg-background hover:bg-[#b91c1c] border border-border-strong hover:border-[#b91c1c] cursor-pointer touch-manipulation"
                      >
                        <GiTrashCan className="w-3.5 h-3.5 p-unskew" />
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
