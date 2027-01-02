import { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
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
import {
  useNotificationStore,
  type AppNotification,
} from "../../../store/useNotificationStore";
import { useAdInteractionStore } from "../../../store/useAdInteractionStore";
import { CommandPalette } from "./CommandPalette";
import { triggerHaptic } from "../../../data/helpers";
import { UserAvatar } from "../shared/UserAvatar";
import { BrandLogo } from "../shared/BrandLogo";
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
  startGuide: (type: "guest_tour" | "auth_tour") => void;
  handleToggleAnalyzer: () => void;
  isAnalyzerOpen: boolean;
  isMainStep3: boolean;
  activeItemsCount: number;
  isDictionaryActive: boolean;
}

interface AnchorCoords {
  top: number;
  right: number;
}

function computeRightAnchoredCoords(
  el: HTMLElement | null,
  menuWidth: number
): AnchorCoords {
  if (!el) return { top: 56, right: 12 };
  const rect = el.getBoundingClientRect();
  const top = Math.round(rect.bottom + 8);
  const rawRight = Math.round(window.innerWidth - rect.right);
  const maxRight = Math.max(12, window.innerWidth - menuWidth - 12);
  const right = Math.max(12, Math.min(rawRight, maxRight));
  return { top, right };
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
  const [notifCoords, setNotifCoords] = useState<AnchorCoords>({
    top: 56,
    right: 12,
  });
  const [profileCoords, setProfileCoords] = useState<AnchorCoords>({
    top: 56,
    right: 12,
  });
  const [badgeBump, setBadgeBump] = useState(false);
  const prevItemsCountRef = useRef(activeItemsCount);
  const reducedMotion = usePrefersReducedMotion();

  const mobileInputRef = useRef<HTMLInputElement>(null);
  const desktopSearchRef = useRef<HTMLInputElement>(null);
  const profileTriggerRef = useRef<HTMLButtonElement>(null);
  const profilePortalRef = useRef<HTMLDivElement>(null);
  const notifTriggerRef = useRef<HTMLButtonElement>(null);
  const notifPortalRef = useRef<HTMLDivElement>(null);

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

  const updateNotifPosition = useCallback(() => {
    setNotifCoords(
      computeRightAnchoredCoords(
        notifTriggerRef.current,
        Math.min(368, window.innerWidth - 24)
      )
    );
  }, []);

  const updateProfilePosition = useCallback(() => {
    setProfileCoords(computeRightAnchoredCoords(profileTriggerRef.current, 232));
  }, []);

  useEffect(() => {
    if (!isNotifMenuOpen) return;
    updateNotifPosition();
    window.addEventListener("resize", updateNotifPosition);
    window.addEventListener("scroll", updateNotifPosition, true);
    return () => {
      window.removeEventListener("resize", updateNotifPosition);
      window.removeEventListener("scroll", updateNotifPosition, true);
    };
  }, [isNotifMenuOpen, updateNotifPosition]);

  useEffect(() => {
    if (!isProfileMenuOpen) return;
    updateProfilePosition();
    window.addEventListener("resize", updateProfilePosition);
    window.addEventListener("scroll", updateProfilePosition, true);
    return () => {
      window.removeEventListener("resize", updateProfilePosition);
      window.removeEventListener("scroll", updateProfilePosition, true);
    };
  }, [isProfileMenuOpen, updateProfilePosition]);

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
        const isSearchFocused =
          document.activeElement === desktopSearchRef.current ||
          document.activeElement === mobileInputRef.current;
        if (isSearchFocused || mobileSearchOpen) {
          setGlobalSearchQuery("");
          setMobileSearchOpen(false);
          if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
          }
        }
        setIsProfileMenuOpen(false);
        setIsNotifMenuOpen(false);
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [mobileSearchOpen, setCommandPaletteOpen, setGlobalSearchQuery]);

  useEffect(() => {
    if (mobileSearchOpen && mobileInputRef.current) {
      mobileInputRef.current.focus();
    }
  }, [mobileSearchOpen]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        isProfileMenuOpen &&
        !profileTriggerRef.current?.contains(target) &&
        !profilePortalRef.current?.contains(target)
      ) {
        setIsProfileMenuOpen(false);
      }
      if (
        isNotifMenuOpen &&
        !notifTriggerRef.current?.contains(target) &&
        !notifPortalRef.current?.contains(target)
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

  const handleNotificationClick = (notif: AppNotification) => {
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

  const statusOptions = [
    {
      id: "online" as const,
      label: "Online",
      sub: "Visible to traders",
      dotClass: "bg-emerald-500",
    },
    {
      id: "dnd" as const,
      label: "Do Not Disturb",
      sub: "Busy / in trade",
      dotClass: "bg-[#dc2626]",
    },
    {
      id: "invisible" as const,
      label: "Invisible",
      sub: "Appear offline",
      dotClass: "bg-muted-foreground",
    },
  ];

  return (
    <header className="flex flex-col w-full relative z-40">
      <div
        className={`flex-shrink-0 flex items-center justify-between px-3 md:px-4 h-[var(--ui-height-nav)] relative border-b border-border-strong bg-background p-halftone overflow-visible ${calcHeaderZ}`}
      >
        {mobileSearchOpen && (
          <div className="absolute inset-0 z-[100] bg-background p-halftone px-3 flex items-center gap-2 border-b border-border-strong">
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
              placeholder="Filter units..."
              className="flex-1 bg-transparent outline-none focus-visible:outline-none text-foreground text-base px-2 h-full font-medium placeholder:text-muted-foreground"
            />
            <button
              type="button"
              onClick={() => {
                setMobileSearchOpen(false);
                setCommandPaletteOpen(true);
              }}
              className="p-skew p-hard-press px-2.5 h-8 bg-card border border-border-strong text-[10.5px] font-black uppercase tracking-wider text-foreground shrink-0 cursor-pointer"
            >
              <span className="p-unskew block leading-none">Commands</span>
            </button>
            <button
              type="button"
              aria-label="Close search"
              onClick={() => {
                setMobileSearchOpen(false);
                setGlobalSearchQuery("");
              }}
              className="game-diamond w-8 h-8 ml-1 bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5 game-undiamond" />
            </button>
          </div>
        )}

        {/* Left: Sidebar toggle + editorial page title */}
        <div className="flex items-center gap-2.5 md:gap-3 pr-2 flex-1 min-w-0 pl-0.5">
          <button
            type="button"
            onClick={() => setIsRosterOpen(!isRosterOpen)}
            aria-label="Toggle sidebar"
            aria-expanded={isRosterOpen}
            className={`p-skew p-hard-press flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground border h-8 w-8 flex items-center justify-center cursor-pointer ${
              isRosterOpen
                ? "bg-foreground text-background border-foreground p-hard-shadow-sm"
                : "bg-card text-muted-foreground border-border-strong hover:text-foreground hover:border-foreground"
            }`}
          >
            <PanelLeft className="w-4 h-4 p-unskew" aria-hidden="true" />
          </button>

          <div className="flex items-center gap-2 min-w-0 overflow-hidden w-full">
            <span
              aria-hidden="true"
              className="hidden sm:block w-1.5 h-1.5 rotate-45 bg-foreground shrink-0"
            />
            <h1 className="text-[14.5px] sm:text-[15.5px] font-black italic uppercase tracking-tight text-foreground whitespace-nowrap truncate">
              {currentChannelInfo.title}
            </h1>

            {currentChannelInfo.subtitle && (
              <div className="hidden xl:flex items-center min-w-0 flex-1 overflow-hidden">
                <span
                  className="text-border-strong px-2 font-mono text-xs shrink-0"
                  aria-hidden="true"
                >
                  /
                </span>
                <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground truncate">
                  {currentChannelInfo.subtitle}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right utility cluster */}
        <div className="flex items-center justify-end gap-1.5 md:gap-2.5 shrink-0 pr-0.5">
          {pendingChangesCount > 0 && (
            <div
              className="hidden sm:flex items-center px-2.5 py-1 p-skew bg-card border border-amber-400/50 text-foreground text-[10px] font-black font-mono uppercase tracking-wider shrink-0 cursor-default"
              title={`${pendingChangesCount} offline changes queued. They will sync automatically.`}
            >
              <span className="p-unskew flex items-center gap-1.5 leading-none">
                <span className="w-1.5 h-1.5 rotate-45 bg-amber-400 shrink-0" />
                <GiCloudUpload
                  className="w-3.5 h-3.5 text-amber-400"
                  aria-hidden="true"
                />
                <span className="tabular-nums">{pendingChangesCount} queued</span>
              </span>
            </div>
          )}

          {/* Unified Search / Command Palette trigger */}
          {isValueList ? (
            <div
              className="hidden lg:flex items-center bg-card/90 rounded-[2px] px-2.5 h-8 w-[210px] xl:w-[260px] shrink-0 border border-border-strong cursor-text focus-within:border-foreground focus-within:ring-1 focus-within:ring-foreground/25 transition-[border-color,box-shadow] gap-2"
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
                placeholder="Filter units..."
                aria-label="Filter units"
                value={globalSearchQuery}
                onChange={(e) => setGlobalSearchQuery(e.target.value)}
                className="bg-transparent text-[12px] font-medium text-foreground w-full h-full outline-none focus-visible:outline-none placeholder:text-muted-foreground min-w-0"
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
                  className="p-skew px-2 py-0.5 bg-background hover:bg-foreground hover:text-background border border-border-strong text-[9.5px] font-mono font-bold text-muted-foreground transition-colors shrink-0 cursor-pointer"
                  data-tooltip="Command Palette"
                  data-tooltip-shortcut="Ctrl+K"
                  data-tooltip-side="bottom"
                >
                  <span className="p-unskew inline-flex items-center gap-0.5 leading-none whitespace-nowrap">
                    <span>Ctrl</span>
                    <span>K</span>
                  </span>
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
            } items-center gap-2 px-2.5 h-8 rounded-[2px] bg-card/90 hover:bg-popover border border-border-strong hover:border-foreground text-muted-foreground hover:text-foreground transition-colors text-[12px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground shrink-0 cursor-pointer`}
            data-tooltip="Search units & commands"
            data-tooltip-shortcut="Ctrl+K"
            data-tooltip-side="bottom"
          >
            <Search className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden xl:inline">Search units & actions...</span>
            <span className="xl:hidden">Search...</span>
            <kbd
              translate="no"
              className="p-skew px-2 py-0.5 bg-background border border-border-strong text-[9.5px] font-mono font-bold text-muted-foreground leading-none shrink-0"
            >
              <span className="p-unskew inline-flex items-center gap-0.5 whitespace-nowrap">
                <span>Ctrl</span>
                <span>K</span>
              </span>
            </kbd>
          </button>

          <button
            type="button"
            aria-label="Search units"
            onClick={() => setMobileSearchOpen(true)}
            className="md:hidden flex-shrink-0 w-8 h-8 flex items-center justify-center p-skew border border-border-strong bg-card text-muted-foreground hover:text-foreground hover:border-foreground transition-colors active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 p-unskew" />
          </button>

          <LiveAvatars />

          {!isAuthLoading && (
            <button
              ref={notifTriggerRef}
              type="button"
              aria-label="Notifications"
              aria-expanded={isNotifMenuOpen}
              onClick={() => {
                triggerHaptic("light");
                if (!isNotifMenuOpen) updateNotifPosition();
                setIsNotifMenuOpen((prev) => !prev);
                setIsProfileMenuOpen(false);
              }}
              className={`p-skew p-hard-press flex items-center justify-center w-8 h-8 border shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground relative ${
                isNotifMenuOpen
                  ? "bg-foreground text-background border-foreground p-hard-shadow-sm"
                  : "bg-card hover:bg-popover text-foreground border-border-strong hover:border-foreground"
              }`}
              data-tooltip="Notifications"
              data-tooltip-side="bottom"
            >
              <GiRingingBell className="w-4 h-4 p-unskew" />
              {unreadCount > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -top-1 -right-1 w-2.5 h-2.5 rotate-45 bg-[#dc2626] border border-background"
                />
              )}
            </button>
          )}

          {!isAuthLoading &&
            (profile ? (
              <button
                ref={profileTriggerRef}
                type="button"
                aria-label="Account settings"
                aria-expanded={isProfileMenuOpen}
                onClick={() => {
                  triggerHaptic("light");
                  if (!isProfileMenuOpen) updateProfilePosition();
                  setIsProfileMenuOpen((prev) => !prev);
                  setIsNotifMenuOpen(false);
                }}
                className={`p-skew p-hard-press flex items-center justify-center h-8 px-1.5 border shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground ${
                  isProfileMenuOpen
                    ? "bg-foreground border-foreground p-hard-shadow-sm"
                    : "bg-card hover:bg-popover border-border-strong hover:border-foreground"
                }`}
                data-tooltip="Account & Status"
                data-tooltip-side="bottom"
              >
                <div className="relative p-unskew">
                  <UserAvatar
                    avatarUrl={profile.avatar_url}
                    username={profile.username}
                    discordId={profile.discord_id}
                    className="w-5 h-5 rounded-[2px] bg-background"
                    alt="Avatar"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rotate-45 border border-background"
                    style={{
                      backgroundColor: STATUS_COLORS[selfEffectiveStatus],
                    }}
                  />
                </div>
              </button>
            ) : (
              <AsyncButton
                type="button"
                variant="secondary"
                preserveTransform
                aria-label="Sign in with Discord"
                onClick={async () => {
                  await loginWithDiscord();
                }}
                className="p-skew p-hard-press flex items-center px-3 h-8 bg-foreground text-background border border-foreground text-[11px] font-black uppercase tracking-wider shrink-0 p-hard-shadow-sm cursor-pointer"
              >
                <span className="p-unskew flex items-center gap-1.5 leading-none">
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Sign in</span>
                </span>
              </AsyncButton>
            ))}

          <button
            type="button"
            aria-label="Keyboard shortcuts"
            onClick={() => {
              triggerHaptic("light");
              setShortcutsModalOpen(true);
            }}
            className="hidden md:flex p-skew p-hard-press items-center justify-center w-8 h-8 bg-card hover:bg-foreground text-muted-foreground hover:text-background border border-border-strong hover:border-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground shrink-0 cursor-pointer"
            data-tooltip="Keyboard shortcuts"
            data-tooltip-shortcut="?"
            data-tooltip-side="bottom"
          >
            <HelpCircle className="w-3.5 h-3.5 p-unskew" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label="Toggle Trade Analyzer"
            onClick={handleToggleAnalyzer}
            className={`hidden md:inline-flex p-skew p-hard-press items-center px-3.5 h-8 font-black italic text-[11.5px] uppercase tracking-wider focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground cursor-pointer border shrink-0 ${
              isAnalyzerOpen
                ? "bg-card text-foreground border-border-strong hover:border-foreground"
                : "bg-foreground text-background border-foreground p-hard-shadow-sm"
            } ${
              isMainStep3 || showCalcPulse
                ? "ring-2 ring-foreground !z-[100005]"
                : ""
            }`}
            data-tooltip="Trade Analyzer"
            data-tooltip-shortcut="Ctrl+J"
            data-tooltip-side="bottom"
          >
            <span className="p-unskew flex items-center gap-1.5 leading-none">
              <Calculator
                className="w-3.5 h-3.5 flex-shrink-0"
                aria-hidden="true"
              />
              <span>Analyzer</span>
              {activeItemsCount > 0 && (
                <span
                  className={`px-1.5 min-w-[18px] h-[17px] rounded-[2px] font-mono text-[10px] font-black not-italic tabular-nums flex items-center justify-center ${
                    isAnalyzerOpen
                      ? "bg-foreground text-background"
                      : "bg-background text-foreground"
                  }`}
                  style={{
                    transform: badgeBump ? "scale(1.18)" : "scale(1)",
                    transition: MOTION_TRANSITION.buttonPress,
                  }}
                >
                  {activeItemsCount > 99 ? "99+" : activeItemsCount}
                </span>
              )}
            </span>
          </button>
        </div>
      </div>

      {/* PORTALED NOTIFICATIONS DROPDOWN (Always above sticky channel toolbars & topbar) */}
      {isNotifMenuOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={notifPortalRef}
            style={{
              top: notifCoords.top,
              right: notifCoords.right,
            }}
            className="fixed w-[368px] max-w-[calc(100vw-24px)] z-[100025] animate-popover-in"
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 translate-x-[5px] translate-y-[5px] border border-border-strong bg-foreground/10 p-slash-bg pointer-events-none"
            />
            <div className="relative bg-popover border-2 border-foreground p-cut-sm flex flex-col overflow-hidden">
              <div className="relative px-3.5 py-2.5 border-b-2 border-foreground flex items-center justify-between bg-background p-halftone overflow-hidden">
                <BrandLogo className="pointer-events-none absolute -right-3 -bottom-4 w-16 h-16 text-foreground/[0.06] -rotate-[12deg]" />
                <div className="relative z-10 flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rotate-45 bg-foreground shrink-0" />
                  <span className="text-[11px] font-black italic uppercase tracking-[0.14em] text-foreground">
                    Notifications
                  </span>
                  {unreadCount > 0 && (
                    <span className="p-skew px-1.5 py-[1px] bg-[#dc2626] text-white font-mono font-black text-[9px] tabular-nums">
                      <span className="p-unskew block">{unreadCount}</span>
                    </span>
                  )}
                </div>
                <div className="relative z-10 flex items-center gap-2.5">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        void markAllAsRead(profile?.id || null);
                        addToast("Marked all notifications as read.", "success");
                      }}
                      className="font-mono text-[10px] font-bold uppercase tracking-wider text-foreground hover:underline cursor-pointer focus-visible:outline-none"
                    >
                      Read all
                    </button>
                  )}
                  {notifications.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        void deleteAllNotifications(profile?.id || null);
                      }}
                      className="font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:text-destructive cursor-pointer focus-visible:outline-none"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-col max-h-[360px] overflow-y-auto custom-scrollbar">
                {notifications.length === 0 ? (
                  <div className="px-4 py-9 text-center flex flex-col items-center gap-2 p-halftone">
                    <GiRingingBell className="w-6 h-6 text-muted-foreground/50" />
                    <span className="font-mono text-[11px] uppercase tracking-wider font-bold text-muted-foreground">
                      All caught up
                    </span>
                  </div>
                ) : (
                  notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => handleNotificationClick(n)}
                      className={`w-full text-left flex items-start gap-3 p-3 border-b border-border/80 last:border-b-0 hover:bg-card transition-colors cursor-pointer focus-visible:outline-none ${
                        !n.is_read ? "bg-foreground/[0.045]" : ""
                      }`}
                    >
                      {n.type === "value_update" ? (
                        <div className="w-8 h-8 rounded-[2px] border border-border-strong bg-card flex items-center justify-center shrink-0 text-emerald-500">
                          <GiProgression className="w-4 h-4" />
                        </div>
                      ) : n.type === "warning" ? (
                        <div className="w-8 h-8 rounded-[2px] border border-[#dc2626]/60 bg-card flex items-center justify-center shrink-0 text-[#dc2626]">
                          <GiShield className="w-4 h-4" />
                        </div>
                      ) : n.type === "system" ? (
                        <div className="w-8 h-8 rounded-[2px] border border-border-strong bg-card flex items-center justify-center shrink-0 text-foreground">
                          <GiScrollUnfurled className="w-4 h-4" />
                        </div>
                      ) : (
                        <UserAvatar
                          avatarUrl={n.actor?.avatar_url}
                          username={n.actor?.username}
                          discordId={n.actor?.discord_id}
                          className="w-8 h-8 rounded-[2px] border border-border-strong bg-muted shrink-0"
                        />
                      )}
                      <div className="flex flex-col min-w-0 flex-1">
                        <div className="text-[12px] text-foreground leading-snug">
                          {n.type === "value_update" ? (
                            <div className="flex flex-col gap-0.5">
                              <span className="p-skew px-1.5 py-0.5 bg-card border border-border-strong text-foreground font-mono font-black uppercase text-[9px] self-start leading-none">
                                <span className="p-unskew flex items-center gap-1">
                                  <span className="w-1.5 h-1.5 rotate-45 bg-emerald-500" />
                                  Value update
                                </span>
                              </span>
                              <span className="text-[12px] font-bold text-foreground mt-0.5">
                                Market values updated
                              </span>
                              <span className="text-[11px] text-muted-foreground line-clamp-2">
                                {n.message ||
                                  "Values and tiers have been updated."}
                              </span>
                            </div>
                          ) : n.type === "warning" ? (
                            <div className="flex flex-col gap-1 min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="p-skew px-1.5 py-0.5 bg-card border border-[#dc2626]/70 text-foreground font-mono font-black uppercase text-[9px] shrink-0 leading-none">
                                  <span className="p-unskew flex items-center gap-1">
                                    <span className="w-1.5 h-1.5 rotate-45 bg-[#dc2626]" />
                                    Warning
                                  </span>
                                </span>
                                {n.actor?.username && (
                                  <span className="text-[10.5px] font-mono text-muted-foreground truncate">
                                    @{n.actor.username}
                                  </span>
                                )}
                              </div>
                              <span className="text-[11.5px] text-foreground font-medium line-clamp-2">
                                {n.message ||
                                  "A formal staff warning was issued."}
                              </span>
                            </div>
                          ) : n.type === "system" ? (
                            <div className="flex flex-col gap-0.5">
                              <span className="text-[12px] font-bold text-foreground">
                                {n.title || "System notice"}
                              </span>
                              <span className="text-[11px] text-muted-foreground line-clamp-2">
                                {n.message || "A system update was recorded."}
                              </span>
                            </div>
                          ) : n.type === "upvote" ? (
                            <div className="flex flex-col gap-0.5">
                              <span className="text-[12px] font-bold text-foreground">
                                {n.actor?.username || "A trader"} upvoted your{" "}
                                {n.comment_id ? "comment" : "trade ad"}
                              </span>
                              {n.message && (
                                <span className="text-[11px] text-muted-foreground truncate">
                                  &ldquo;{n.message}&rdquo;
                                </span>
                              )}
                            </div>
                          ) : (
                            <div className="flex flex-col gap-0.5">
                              <span className="text-[12px] font-bold text-foreground">
                                {n.actor?.username || "A trader"}{" "}
                                {n.type === "reply"
                                  ? "replied to your comment"
                                  : "commented on your trade ad"}
                              </span>
                              {n.message && (
                                <span className="text-[11px] text-muted-foreground truncate">
                                  &ldquo;{n.message}&rdquo;
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                        <span className="text-[10px] text-muted-foreground font-mono mt-1 tabular-nums">
                          {new Date(n.created_at).toLocaleDateString()} ·{" "}
                          {new Date(n.created_at).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      {!n.is_read && (
                        <span className="w-1.5 h-1.5 rotate-45 bg-[#dc2626] shrink-0 mt-1.5" />
                      )}
                    </button>
                  ))
                )}
              </div>

              <div className="p-2.5 border-t-2 border-foreground bg-background px-3">
                <Link
                  to="/notifications"
                  onClick={() => setIsNotifMenuOpen(false)}
                  className="p-skew p-hard-press flex items-center justify-center w-full h-8 text-[11px] font-black italic uppercase tracking-wider text-background bg-foreground border border-foreground"
                >
                  <span className="p-unskew block leading-none">
                    View All Notifications
                  </span>
                </Link>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* PORTALED PERSONA PRESENCE / ACCOUNT MENU */}
      {isProfileMenuOpen &&
        profile &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={profilePortalRef}
            style={{
              top: profileCoords.top,
              right: profileCoords.right,
            }}
            className="fixed w-[232px] max-w-[calc(100vw-24px)] z-[100025] animate-popover-in"
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 translate-x-[5px] translate-y-[5px] border border-border-strong bg-foreground/12 p-slash-bg pointer-events-none"
            />
            <div className="relative bg-popover border-2 border-foreground p-cut-sm overflow-hidden flex flex-col">
              {/* Identity Header */}
              <div className="relative px-3.5 py-2.5 border-b-2 border-foreground bg-background p-halftone overflow-hidden">
                <BrandLogo className="pointer-events-none absolute -right-3 -bottom-4 w-16 h-16 text-foreground/[0.06] -rotate-[14deg]" />
                <div className="relative z-10 flex items-center gap-2.5">
                  <div className="relative shrink-0">
                    <UserAvatar
                      avatarUrl={profile.avatar_url}
                      username={profile.username}
                      discordId={profile.discord_id}
                      className="w-8 h-8 rounded-[2px] border border-foreground bg-card"
                      alt={profile.username}
                    />
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rotate-45 border border-background"
                      style={{
                        backgroundColor: STATUS_COLORS[selfEffectiveStatus],
                      }}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-[12.5px] font-black italic uppercase tracking-tight text-foreground block truncate leading-tight">
                      @{profile.username}
                    </span>
                    <span className="inline-block mt-0.5 p-skew bg-foreground text-background px-1.5 py-[1px] font-mono text-[8.5px] font-black uppercase tracking-[0.16em]">
                      <span className="p-unskew block leading-none">
                        Status
                      </span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Presence Blades */}
              <div className="p-2 flex flex-col gap-1">
                {statusOptions.map((opt) => {
                  const active = statusPreference === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={async () => {
                        triggerHaptic("light");
                        await updateStatus(opt.id);
                        useToastStore
                          .getState()
                          .addToast(`Status set to ${opt.label}.`, "info");
                        setIsProfileMenuOpen(false);
                      }}
                      className={`group w-full flex items-center justify-between px-2.5 py-2 border text-left transition-all duration-150 cursor-pointer ${
                        active
                          ? "bg-foreground text-background border-foreground translate-x-[2px]"
                          : "bg-card/60 hover:bg-card text-foreground border-transparent hover:border-foreground hover:translate-x-[2px]"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          aria-hidden="true"
                          className={`w-2 h-2 rotate-45 shrink-0 ${opt.dotClass} ${
                            active ? "ring-1 ring-background" : ""
                          }`}
                        />
                        <div className="flex flex-col min-w-0">
                          <span className="text-[11.5px] font-black italic uppercase tracking-wide leading-none truncate">
                            {opt.label}
                          </span>
                          <span
                            className={`text-[9.5px] font-mono mt-0.5 truncate ${
                              active
                                ? "text-background/70"
                                : "text-muted-foreground"
                            }`}
                          >
                            {opt.sub}
                          </span>
                        </div>
                      </div>
                      {active && (
                        <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="border-t border-border-strong p-2 flex flex-col gap-1 bg-background/60">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic("light");
                    setIsProfileMenuOpen(false);
                    window.document.dispatchEvent(
                      new CustomEvent("navigate", { detail: "profile" })
                    );
                  }}
                  className="flex items-center gap-2.5 w-full px-2.5 py-1.5 border border-transparent hover:border-foreground hover:bg-card text-foreground transition-all duration-150 hover:translate-x-[2px] cursor-pointer"
                >
                  <User className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                  <span className="text-[11.5px] font-black italic uppercase tracking-wide">
                    Profile Settings
                  </span>
                </button>

                <AsyncButton
                  type="button"
                  variant="ghost"
                  preserveTransform
                  onClick={async () => {
                    await logout();
                    useToastStore
                      .getState()
                      .addToast("You have been signed out.", "info");
                    setIsProfileMenuOpen(false);
                  }}
                  className="flex items-center gap-2.5 w-full px-2.5 py-1.5 rounded-none border border-transparent hover:border-[#dc2626] hover:bg-[#b91c1c] hover:text-white text-[#ef4444] font-black italic uppercase tracking-wide text-[11.5px] justify-start h-auto min-h-[32px] transition-all duration-150 hover:translate-x-[2px]"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" />
                  <span>Log Out</span>
                </AsyncButton>
              </div>
            </div>
          </div>,
          document.body
        )}

      {commandPaletteOpen && <CommandPalette />}
    </header>
  );
}
