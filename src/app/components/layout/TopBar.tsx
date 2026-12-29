import { useState, useRef, useEffect } from "react";
import {
  PanelLeft,
  Search,
  X,
  LogIn,
  LogOut,
  User,
  Check,
  Calculator,
  HelpCircle,
} from "lucide-react";
import {
  GiRingingBell,
  GiProgression,
  GiShield,
  GiScrollUnfurled,
  GiCloudUpload,
} from "react-icons/gi";
import { LiveAvatars } from "./LiveAvatars";
import {
  STATUS_COLORS,
  useEffectiveStatus,
  useStatusPreference,
} from "../../../hooks/usePresence";
import { useAuthStore } from "../../../store/useAuthStore";
import { useLayoutStore } from "../../../store/useLayoutStore";
import { Link } from "react-router-dom";
import { useNotificationStore } from "../../../store/useNotificationStore";
import { useAdInteractionStore } from "../../../store/useAdInteractionStore";
import { CommandPalette } from "./CommandPalette";
import { triggerHaptic } from "../../../data/helpers";
import { UserAvatar } from "../shared/UserAvatar";
import { useToastStore } from "../../../store/useToastStore";
import { AsyncButton } from "../ui/AsyncButton";
import {
  MOTION_TRANSITION,
  usePrefersReducedMotion,
} from "../../../lib/motionTokens";
import { useNetworkSyncStore } from "../../../hooks/useNetworkSync";

interface TopBarProps {
  calcHeaderZ: string;
  isRosterOpen: boolean;
  setIsRosterOpen: (val: boolean) => void;
  currentChannelInfo: { title: string; subtitle: string };
  startGuide: (type: any) => void;
  handleToggleAnalyzer: () => void;
  isAnalyzerOpen: boolean;
  isMainStep3: boolean;
  activeItemsCount: number;
  isDictionaryActive: boolean;
}

export function TopBar({
  calcHeaderZ,
  isRosterOpen,
  setIsRosterOpen,
  currentChannelInfo,
  handleToggleAnalyzer,
  isAnalyzerOpen,
  isMainStep3,
  activeItemsCount,
  isDictionaryActive,
}: TopBarProps) {
  const globalSearchQuery = useLayoutStore((s) => s.globalSearchQuery);
  const setGlobalSearchQuery = useLayoutStore((s) => s.setGlobalSearchQuery);
  const commandPaletteOpen = useLayoutStore((s) => s.commandPaletteOpen);
  const setCommandPaletteOpen = useLayoutStore((s) => s.setCommandPaletteOpen);
  const setShortcutsModalOpen = useLayoutStore((s) => s.setShortcutsModalOpen);
  const pendingChangesCount = useNetworkSyncStore((s) => s.pendingChangesCount);

  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isNotifMenuOpen, setIsNotifMenuOpen] = useState(false);
  const [badgeBump, setBadgeBump] = useState(false);
  const prevItemsCountRef = useRef(activeItemsCount);
  const reducedMotion = usePrefersReducedMotion();

  const mobileInputRef = useRef<HTMLInputElement>(null);
  const desktopSearchRef = useRef<HTMLInputElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const notifMenuRef = useRef<HTMLDivElement>(null);

  const profile = useAuthStore((s) => s.profile);
  const loginWithDiscord = useAuthStore((s) => s.loginWithDiscord);
  const logout = useAuthStore((s) => s.logout);
  const updateStatus = useAuthStore((s) => s.updateStatus);
  const isAuthLoading = useAuthStore((s) => s.isLoading);
  const statusPreference = useStatusPreference();
  const selfEffectiveStatus = useEffectiveStatus(profile?.id, profile?.status, {
    includeInvisibleForSelf: true,
  });

  const notifications = useNotificationStore((s) => s.notifications);
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const markAsRead = useNotificationStore((s) => s.markAsRead);
  const markAllAsRead = useNotificationStore((s) => s.markAllAsRead);
  const deleteAllNotifications = useNotificationStore(
    (s) => s.deleteAllNotifications
  );
  const openAdContext = useAdInteractionStore((s) => s.openAdContext);
  const addToast = useToastStore((s) => s.addToast);

  useEffect(() => {
    if (activeItemsCount > prevItemsCountRef.current && !reducedMotion) {
      setBadgeBump(true);
      const timer = setTimeout(() => setBadgeBump(false), 220);
      prevItemsCountRef.current = activeItemsCount;
      return () => clearTimeout(timer);
    }
    prevItemsCountRef.current = activeItemsCount;
  }, [activeItemsCount, reducedMotion]);

  const isValueList = currentChannelInfo.title === "Value List";

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        setCommandPaletteOpen(true);
      }
      if (e.key === "f" && (e.ctrlKey || e.metaKey)) {
        if (
          document.activeElement?.tagName !== "INPUT" &&
          document.activeElement?.tagName !== "TEXTAREA"
        ) {
          if (desktopSearchRef.current) {
            e.preventDefault();
            desktopSearchRef.current.focus();
          }
        }
      }
      if (e.key === "Escape" || e.key === "Esc") {
        setGlobalSearchQuery("");
        setMobileSearchOpen(false);
        setIsProfileMenuOpen(false);
        setIsNotifMenuOpen(false);
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [setCommandPaletteOpen, setGlobalSearchQuery]);

  useEffect(() => {
    if (mobileSearchOpen && mobileInputRef.current) {
      mobileInputRef.current.focus();
    }
  }, [mobileSearchOpen]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(e.target as Node)
      ) {
        setIsProfileMenuOpen(false);
      }
      if (
        notifMenuRef.current &&
        !notifMenuRef.current.contains(e.target as Node)
      ) {
        setIsNotifMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isProfileMenuOpen) setIsProfileMenuOpen(false);
        if (isNotifMenuOpen) setIsNotifMenuOpen(false);
        if (mobileSearchOpen) setMobileSearchOpen(false);
      }
    };

    if (isProfileMenuOpen || isNotifMenuOpen || mobileSearchOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("touchstart", handleClickOutside);
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isProfileMenuOpen, isNotifMenuOpen, mobileSearchOpen]);

  const handleNotificationClick = (notif: any) => {
    if (!notif.is_read) void markAsRead(notif.id);
    setIsNotifMenuOpen(false);

    if (notif.type === "value_update" || notif.action_url === "/home") {
      window.document.dispatchEvent(
        new CustomEvent("navigate", { detail: "home" })
      );
      return;
    }

    if (
      notif.ad_id &&
      (notif.type === "comment" ||
        notif.type === "reply" ||
        notif.type === "upvote" ||
        notif.type === "warning")
    ) {
      void openAdContext(notif.ad_id, profile?.id);
      window.document.dispatchEvent(
        new CustomEvent("navigate", { detail: "trading-ads" })
      );
      return;
    }

    window.document.dispatchEvent(
      new CustomEvent("navigate", { detail: "notifications" })
    );
  };

  const showCalcPulse = isDictionaryActive && !isAnalyzerOpen;

  return (
    <header className="flex flex-col w-full relative">
      <div
        className={`flex-shrink-0 flex items-center justify-between px-3 md:px-4 h-[var(--ui-height-nav)] relative border-b border-border bg-background/95 backdrop-blur-md overflow-visible ${calcHeaderZ}`}
      >
        {mobileSearchOpen && (
          <div className="absolute inset-0 z-[100] bg-background px-3 flex items-center gap-2 border-b border-border">
            <Search
              className="w-4 h-4 text-muted-foreground ml-1 shrink-0"
              aria-hidden="true"
            />
            <input
              id="topbar-mobile-search-input"
              name="topbar_mobile_search"
              ref={mobileInputRef}
              type="text"
              value={globalSearchQuery}
              onChange={(e) => setGlobalSearchQuery(e.target.value)}
              placeholder="Filter units…"
              className="flex-1 bg-transparent outline-none text-foreground text-base px-2 h-full"
            />
            <button
              type="button"
              onClick={() => {
                setMobileSearchOpen(false);
                setCommandPaletteOpen(true);
              }}
              className="px-2.5 h-8 rounded-[6px] bg-secondary border border-border text-[11.5px] font-semibold text-foreground shrink-0 cursor-pointer"
            >
              Commands
            </button>
            <button
              type="button"
              aria-label="Close search"
              onClick={() => {
                setMobileSearchOpen(false);
                setGlobalSearchQuery("");
              }}
              className="p-2 text-muted-foreground hover:text-foreground focus-visible:outline-none min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* Left: Sidebar toggle + clean page title */}
        <div className="flex items-center gap-2.5 md:gap-3 pr-2 flex-1 min-w-0">
          <button
            type="button"
            onClick={() => setIsRosterOpen(!isRosterOpen)}
            aria-label="Toggle sidebar"
            aria-expanded={isRosterOpen}
            className={`transition-colors flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-[6px] border h-8 w-8 flex items-center justify-center cursor-pointer ${
              isRosterOpen
                ? "bg-secondary text-foreground border-border-strong hover:bg-accent"
                : "bg-transparent text-muted-foreground border-border hover:bg-accent hover:text-foreground"
            }`}
          >
            <PanelLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <div className="flex items-center min-w-0 overflow-hidden w-full">
            <h1 className="text-[14.5px] font-semibold tracking-tight text-foreground whitespace-nowrap">
              {currentChannelInfo.title}
            </h1>

            {currentChannelInfo.subtitle && (
              <div className="hidden xl:flex items-center min-w-0 flex-1 overflow-hidden">
                <span className="text-border-strong px-2 shrink-0" aria-hidden="true">
                  /
                </span>
                <span className="text-[12.5px] font-normal text-muted-foreground truncate">
                  {currentChannelInfo.subtitle}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right utility cluster */}
        <div className="flex items-center justify-end gap-1.5 md:gap-2 shrink-0">
          {pendingChangesCount > 0 && (
            <div
              className="hidden sm:flex items-center gap-1.5 px-2 py-1 bg-warning/12 border border-warning/30 text-warning rounded-[6px] text-[11px] font-semibold font-mono shrink-0 animate-pulse cursor-default"
              title={`${pendingChangesCount} offline changes queued. They will sync automatically.`}
            >
              <GiCloudUpload className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="tabular-nums">{pendingChangesCount} queued</span>
            </div>
          )}

          {/* Unified Search / Command Palette trigger */}
          {isValueList ? (
            <div
              className="hidden lg:flex items-center bg-input rounded-[6px] px-2.5 h-8 w-[210px] xl:w-[260px] shrink-0 border border-border cursor-text focus-within:border-primary focus-within:ring-2 focus-within:ring-ring transition-colors gap-2"
              onClick={() => desktopSearchRef.current?.focus()}
            >
              <Search
                className="w-3.5 h-3.5 flex-shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                id="topbar-desktop-search-input"
                name="topbar_desktop_search"
                ref={desktopSearchRef}
                type="text"
                placeholder="Filter units…"
                aria-label="Filter units"
                value={globalSearchQuery}
                onChange={(e) => setGlobalSearchQuery(e.target.value)}
                className="bg-transparent text-[12.5px] text-foreground w-full h-full outline-none placeholder:text-muted-foreground font-normal min-w-0"
              />
              {globalSearchQuery ? (
                <button
                  type="button"
                  aria-label="Clear search filter"
                  onClick={(e) => {
                    e.stopPropagation();
                    setGlobalSearchQuery("");
                  }}
                  className="p-0.5 text-muted-foreground hover:text-foreground transition-colors focus-visible:outline-none cursor-pointer flex items-center justify-center shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  aria-label="Open Command Palette"
                  onClick={(e) => {
                    e.stopPropagation();
                    triggerHaptic("light");
                    setCommandPaletteOpen(true);
                  }}
                  className="px-1.5 py-0.5 rounded-[4px] bg-popover hover:bg-accent border border-border text-[10.5px] font-mono text-muted-foreground hover:text-foreground transition-colors shrink-0 cursor-pointer"
                  data-tooltip="Command Palette"
                  data-tooltip-shortcut="⌘K"
                  data-tooltip-side="bottom"
                >
                  ⌘K
                </button>
              )}
            </div>
          ) : null}

          <button
            type="button"
            aria-label="Open Command Palette"
            onClick={() => {
              triggerHaptic("light");
              setCommandPaletteOpen(true);
            }}
            className={`${
              isValueList ? "hidden md:flex lg:hidden" : "hidden md:flex"
            } items-center gap-2 px-2.5 h-8 rounded-[6px] bg-input hover:bg-accent/60 border border-border hover:border-border-strong text-muted-foreground hover:text-foreground transition-colors text-[12.5px] font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring shrink-0 cursor-pointer`}
            data-tooltip="Search units & commands"
            data-tooltip-shortcut="⌘K"
            data-tooltip-side="bottom"
          >
            <Search className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden xl:inline">Search units & actions…</span>
            <span className="xl:hidden">Search…</span>
            <kbd
              translate="no"
              className="px-1.5 py-0.5 rounded-[4px] bg-popover border border-border text-[10.5px] font-mono text-muted-foreground leading-none"
            >
              ⌘K
            </kbd>
          </button>

          <button
            type="button"
            aria-label="Search units"
            onClick={() => setMobileSearchOpen(true)}
            className="md:hidden flex-shrink-0 w-9 h-9 flex items-center justify-center rounded-[6px] border border-border bg-input text-muted-foreground hover:text-foreground transition-colors active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>

          <LiveAvatars />

          {!isAuthLoading && (
            <div className="relative" ref={notifMenuRef}>
              <button
                type="button"
                aria-label="Notifications"
                aria-expanded={isNotifMenuOpen}
                onClick={() => {
                  triggerHaptic("light");
                  setIsNotifMenuOpen((prev) => !prev);
                  setIsProfileMenuOpen(false);
                }}
                className="flex items-center justify-center w-8 h-8 bg-secondary/60 hover:bg-accent text-foreground rounded-[6px] border border-border transition-colors active:scale-95 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring relative"
                data-tooltip="Notifications"
                data-tooltip-side="bottom"
              >
                <GiRingingBell
                  className={`w-4 h-4 transition-colors ${
                    unreadCount > 0 ? "text-primary" : "text-foreground"
                  }`}
                />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-destructive rounded-full border-2 border-background" />
                )}
              </button>

              {isNotifMenuOpen && (
                <div className="absolute top-full right-0 mt-2 w-[360px] max-w-[calc(100vw-24px)] bg-popover border border-border-strong rounded-[10px] shadow-2xl z-[120] flex flex-col animate-popover-in overflow-hidden">
                  <div className="px-3.5 py-2.5 border-b border-border flex items-center justify-between bg-card/70">
                    <span className="text-[12.5px] font-semibold text-foreground">
                      Notifications
                    </span>
                    <div className="flex items-center gap-2.5">
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            void markAllAsRead(profile?.id || null);
                            addToast(
                              "Marked all notifications as read.",
                              "success"
                            );
                          }}
                          className="text-[11.5px] font-medium text-primary hover:underline cursor-pointer focus-visible:outline-none"
                        >
                          Mark all read
                        </button>
                      )}
                      {notifications.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            void deleteAllNotifications(profile?.id || null);
                          }}
                          className="text-[11.5px] font-medium text-muted-foreground hover:text-destructive cursor-pointer focus-visible:outline-none"
                        >
                          Clear all
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col max-h-[360px] overflow-y-auto custom-scrollbar">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-9 text-center flex flex-col items-center gap-2">
                        <GiRingingBell className="w-7 h-7 text-muted-foreground/50" />
                        <span className="text-[12.5px] font-medium text-muted-foreground">
                          You&apos;re all caught up.
                        </span>
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => handleNotificationClick(n)}
                          className={`w-full text-left flex items-start gap-3 p-3 border-b border-border/70 last:border-b-0 hover:bg-accent/60 transition-colors cursor-pointer focus-visible:outline-none ${
                            !n.is_read ? "bg-primary/6" : ""
                          }`}
                        >
                          {n.type === "value_update" ? (
                            <div className="w-8 h-8 rounded-full border border-success/30 bg-success/12 flex items-center justify-center shrink-0 text-success">
                              <GiProgression className="w-4 h-4" />
                            </div>
                          ) : n.type === "warning" ? (
                            <div className="w-8 h-8 rounded-full border border-warning/30 bg-warning/15 flex items-center justify-center shrink-0 text-warning">
                              <GiShield className="w-4 h-4" />
                            </div>
                          ) : n.type === "system" ? (
                            <div className="w-8 h-8 rounded-full border border-border bg-muted flex items-center justify-center shrink-0 text-primary">
                              <GiScrollUnfurled className="w-4 h-4" />
                            </div>
                          ) : (
                            <UserAvatar
                              avatarUrl={n.actor?.avatar_url}
                              username={n.actor?.username}
                              discordId={n.actor?.discord_id}
                              className="w-8 h-8 rounded-full border border-border bg-muted shrink-0"
                            />
                          )}
                          <div className="flex flex-col min-w-0 flex-1">
                            <div className="text-[12.5px] text-foreground leading-snug">
                              {n.type === "value_update" ? (
                                <div className="flex flex-col gap-0.5">
                                  <span className="px-1.5 py-0.5 rounded-[4px] bg-success/15 border border-success/30 text-success font-semibold text-[10px] self-start leading-none">
                                    Value update
                                  </span>
                                  <span className="text-[12.5px] font-semibold text-foreground mt-0.5">
                                    Market values updated
                                  </span>
                                  <span className="text-[11.5px] text-muted-foreground line-clamp-2">
                                    {n.message ||
                                      "Values and tiers have been updated."}
                                  </span>
                                </div>
                              ) : n.type === "warning" ? (
                                <div className="flex flex-col gap-1 min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="px-1.5 py-0.5 rounded-[4px] bg-warning/15 border border-warning/30 text-warning font-semibold text-[10px] shrink-0 leading-none">
                                      Warning
                                    </span>
                                    {n.actor?.username && (
                                      <span className="text-[11px] text-muted-foreground truncate">
                                        from @{n.actor.username}
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[12px] text-foreground font-medium line-clamp-2">
                                    {n.message ||
                                      "A formal staff warning was issued."}
                                  </span>
                                </div>
                              ) : n.type === "system" ? (
                                <div className="flex flex-col gap-0.5">
                                  <span className="text-[12.5px] font-semibold text-foreground">
                                    {n.title || "System notice"}
                                  </span>
                                  <span className="text-[11.5px] text-muted-foreground line-clamp-2">
                                    {n.message || "A system update was recorded."}
                                  </span>
                                </div>
                              ) : n.type === "upvote" ? (
                                <div className="flex flex-col gap-0.5">
                                  <span className="text-[12.5px] font-semibold text-foreground">
                                    {n.actor?.username || "A trader"} upvoted
                                    your {n.comment_id ? "comment" : "trade ad"}
                                  </span>
                                  {n.message && (
                                    <span className="text-[11.5px] text-muted-foreground truncate">
                                      &ldquo;{n.message}&rdquo;
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <div className="flex flex-col gap-0.5">
                                  <span className="text-[12.5px] font-semibold text-foreground">
                                    {n.actor?.username || "A trader"}{" "}
                                    {n.type === "reply"
                                      ? "replied to your comment"
                                      : "commented on your trade ad"}
                                  </span>
                                  {n.message && (
                                    <span className="text-[11.5px] text-muted-foreground truncate">
                                      &ldquo;{n.message}&rdquo;
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                            <span className="text-[10.5px] text-muted-foreground font-mono mt-1 tabular-nums">
                              {new Date(n.created_at).toLocaleDateString()} at{" "}
                              {new Date(n.created_at).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </div>
                          {!n.is_read && (
                            <span className="w-2 h-2 bg-primary rounded-full shrink-0 mt-1.5" />
                          )}
                        </button>
                      ))
                    )}
                  </div>

                  <div className="p-2 border-t border-border bg-card/70">
                    <Link
                      to="/notifications"
                      onClick={() => setIsNotifMenuOpen(false)}
                      className="flex items-center justify-center w-full h-8 text-[12.5px] font-semibold text-primary-foreground bg-primary hover:bg-primary/90 rounded-[6px] transition-colors"
                    >
                      View all notifications
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}

          {!isAuthLoading &&
            (profile ? (
              <div className="relative" ref={profileMenuRef}>
                <button
                  type="button"
                  aria-label="Account settings"
                  aria-expanded={isProfileMenuOpen}
                  onClick={() => {
                    setIsProfileMenuOpen((prev) => !prev);
                    setIsNotifMenuOpen(false);
                  }}
                  className="flex items-center justify-center h-8 px-1.5 bg-secondary/60 hover:bg-accent border border-border rounded-[6px] transition-colors active:scale-95 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  data-tooltip="Account settings"
                  data-tooltip-side="bottom"
                >
                  <div className="relative">
                    <UserAvatar
                      avatarUrl={profile.avatar_url}
                      username={profile.username}
                      discordId={profile.discord_id}
                      className="w-6 h-6 rounded-[4px] bg-background"
                      alt="Avatar"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full border border-popover"
                      style={{
                        backgroundColor: STATUS_COLORS[selfEffectiveStatus],
                      }}
                    />
                  </div>
                </button>

                {isProfileMenuOpen && (
                  <div className="absolute top-full right-0 mt-2 w-52 bg-popover border border-border-strong rounded-[10px] shadow-2xl z-[120] p-1.5 flex flex-col animate-popover-in">
                    <div className="px-2.5 py-2 mb-1 border-b border-border">
                      <span className="text-[12.5px] font-semibold text-foreground block truncate">
                        @{profile.username}
                      </span>
                      <span className="text-[10.5px] font-medium text-muted-foreground uppercase tracking-wider block mt-0.5">
                        Presence status
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={async () => {
                        await updateStatus("online");
                        useToastStore
                          .getState()
                          .addToast("Status set to Online.", "info");
                        setIsProfileMenuOpen(false);
                      }}
                      className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-[6px] hover:bg-accent transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="w-2 h-2 rounded-full bg-success"
                        />
                        <span className="text-[12.5px] font-medium text-foreground">
                          Online
                        </span>
                      </div>
                      {statusPreference === "online" && (
                        <Check className="w-3.5 h-3.5 text-primary" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        await updateStatus("dnd");
                        useToastStore
                          .getState()
                          .addToast("Status set to Do Not Disturb.", "info");
                        setIsProfileMenuOpen(false);
                      }}
                      className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-[6px] hover:bg-accent transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="w-2 h-2 rounded-full bg-destructive"
                        />
                        <span className="text-[12.5px] font-medium text-foreground">
                          Do Not Disturb
                        </span>
                      </div>
                      {statusPreference === "dnd" && (
                        <Check className="w-3.5 h-3.5 text-primary" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        await updateStatus("invisible");
                        useToastStore
                          .getState()
                          .addToast("Status set to Invisible.", "info");
                        setIsProfileMenuOpen(false);
                      }}
                      className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-[6px] hover:bg-accent transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="w-2 h-2 rounded-full bg-muted-foreground"
                        />
                        <span className="text-[12.5px] font-medium text-foreground">
                          Invisible
                        </span>
                      </div>
                      {statusPreference === "invisible" && (
                        <Check className="w-3.5 h-3.5 text-primary" />
                      )}
                    </button>

                    <div className="w-full h-px bg-border my-1" />

                    <button
                      type="button"
                      onClick={() => {
                        setIsProfileMenuOpen(false);
                        window.document.dispatchEvent(
                          new CustomEvent("navigate", { detail: "profile" })
                        );
                      }}
                      className="flex items-center gap-2 w-full px-2.5 py-1.5 rounded-[6px] hover:bg-accent transition-colors cursor-pointer"
                    >
                      <User className="w-3.5 h-3.5 text-muted-foreground" />
                      <span className="text-[12.5px] font-medium text-foreground">
                        Profile settings
                      </span>
                    </button>

                    <AsyncButton
                      type="button"
                      variant="ghost"
                      onClick={async () => {
                        await logout();
                        useToastStore
                          .getState()
                          .addToast("You have been signed out.", "info");
                        setIsProfileMenuOpen(false);
                      }}
                      className="flex items-center gap-2 w-full px-2.5 py-1.5 rounded-[6px] hover:bg-destructive/10 hover:text-destructive text-destructive font-medium text-[12.5px] justify-start h-auto min-h-[32px] mt-0.5"
                    >
                      <LogOut className="w-3.5 h-3.5 text-destructive" />
                      <span>Log out</span>
                    </AsyncButton>
                  </div>
                )}
              </div>
            ) : (
              <AsyncButton
                type="button"
                variant="secondary"
                aria-label="Sign in with Discord"
                onClick={async () => {
                  await loginWithDiscord();
                }}
                className="flex items-center gap-1.5 px-3 h-8 rounded-[6px] text-[12.5px] font-semibold shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Sign in</span>
              </AsyncButton>
            ))}

          <button
            type="button"
            aria-label="Keyboard shortcuts"
            onClick={() => {
              triggerHaptic("light");
              setShortcutsModalOpen(true);
            }}
            className="hidden md:flex items-center justify-center w-8 h-8 rounded-[6px] bg-transparent hover:bg-accent text-muted-foreground hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring shrink-0 cursor-pointer"
            data-tooltip="Keyboard shortcuts"
            data-tooltip-shortcut="?"
            data-tooltip-side="bottom"
          >
            <HelpCircle className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label="Toggle Trade Analyzer"
            onClick={handleToggleAnalyzer}
            className={`hidden md:inline-flex items-center gap-1.5 px-3 h-8 rounded-[6px] transition-colors active:scale-[0.98] font-semibold text-[12.5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer border shrink-0 ${
              isAnalyzerOpen
                ? "bg-secondary text-foreground border-border-strong hover:bg-accent"
                : "bg-primary text-primary-foreground border-primary hover:bg-primary/90 shadow-xs"
            } ${
              isMainStep3 || showCalcPulse
                ? "animate-pulse ring-2 ring-primary !z-[100005]"
                : ""
            }`}
            data-tooltip="Trade Analyzer"
            data-tooltip-shortcut="⌘J"
            data-tooltip-side="bottom"
          >
            <Calculator className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
            <span>Analyzer</span>
            {activeItemsCount > 0 && (
              <span
                className={`px-1.5 min-w-[18px] h-[18px] rounded-full font-mono text-[10.5px] font-bold tabular-nums flex items-center justify-center ${
                  isAnalyzerOpen
                    ? "bg-primary text-primary-foreground"
                    : "bg-primary-foreground/20 text-primary-foreground"
                }`}
                style={{
                  transform: badgeBump ? "scale(1.18)" : "scale(1)",
                  transition: MOTION_TRANSITION.buttonPress,
                }}
              >
                {activeItemsCount > 99 ? "99+" : activeItemsCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {commandPaletteOpen && <CommandPalette />}
    </header>
  );
}
