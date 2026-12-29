import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  GiCharacter,
  GiSpikedHalo,
  GiChatBubble,
  GiGamepad,
} from "react-icons/gi";
import {
  useProfileStore,
  getBannerCssStyle,
  TradingStanceType,
  getEarlyUserRole,
} from "../../../store/useProfileStore";
import { useInventoryStore } from "../../../store/useInventoryStore";
import {
  triggerHaptic,
  copyTextWithFallback,
  resolveSafeUsername,
} from "../../../data/helpers";
import { safeOpenExternal } from "../../../store/useExternalLinkStore";
import { useToastStore } from "../../../store/useToastStore";
import { ErrorState } from "../ui/ErrorState";
import { STATUS_COLORS, useEffectiveStatus } from "../../../hooks/usePresence";
import { UserAvatar } from "../shared/UserAvatar";
import { DiscordRolePill } from "../shared/DiscordRolePill";
import { BrandLogo } from "../shared/BrandLogo";
import { logger } from "../../../lib/logger";

const STANCE_LABELS: Record<
  TradingStanceType,
  { label: string; dotColor: string }
> = {
  open: { label: "Open to Offers", dotColor: "#22c55e" },
  upgrading: { label: "Upgrading Only", dotColor: "#f59e0b" },
  downgrading: { label: "Downgrading", dotColor: "#38bdf8" },
  wishlist: { label: "Hunting Wishlist", dotColor: "#c084fc" },
  afk: { label: "AFK / Break", dotColor: "#94a3b8" },
};

export function MiniProfilePopout() {
  const popoutUserId = useProfileStore((s) => s.popoutUserId);
  const popoutPosition = useProfileStore((s) => s.popoutPosition);
  const profile = useProfileStore((s) =>
    s.popoutUserId ? s.cache[s.popoutUserId]?.data ?? null : null
  );
  const closePopout = useProfileStore((s) => s.closePopout);
  const setViewingProfile = useProfileStore((s) => s.setViewingProfile);
  const fetchProfile = useProfileStore((s) => s.fetchProfile);
  const addToast = useToastStore((s) => s.addToast);
  const effectiveStatus = useEffectiveStatus(popoutUserId, profile?.status);

  const [copied, setCopied] = useState(false);
  const [fetchError, setFetchError] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [bounds, setBounds] = useState({ top: 0, left: 0 });
  const popoutRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!popoutUserId) {
      setFetchError(false);
      setIsRetrying(false);
      return;
    }
    if (profile) {
      setFetchError(false);
      return;
    }

    let cancelled = false;
    setFetchError(false);

    fetchProfile(popoutUserId).then((res) => {
      if (!cancelled && !res) {
        setFetchError(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [popoutUserId, profile, fetchProfile]);

  useEffect(() => {
    if (!popoutUserId) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closePopout();
        return;
      }

      if (e.key === "Tab" && popoutRef.current) {
        const focusable = Array.from(
          popoutRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey) {
          if (
            document.activeElement === first ||
            !popoutRef.current.contains(document.activeElement)
          ) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (
            document.activeElement === last ||
            !popoutRef.current.contains(document.activeElement)
          ) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [popoutUserId, closePopout]);

  useEffect(() => {
    if (!popoutUserId || !popoutRef.current) return;
    if (
      popoutRef.current &&
      !popoutRef.current.contains(document.activeElement)
    ) {
      const firstFocusable = popoutRef.current.querySelector<HTMLElement>(
        'button:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      firstFocusable?.focus();
    }
  }, [popoutUserId, profile, fetchError]);

  useEffect(() => {
    if (!popoutPosition || !popoutRef.current) return;

    const rect = popoutRef.current.getBoundingClientRect();
    const padding = 14;

    let { x, y } = popoutPosition;

    if (x + rect.width + padding > window.innerWidth) {
      x = window.innerWidth - rect.width - padding;
    }

    if (y + rect.height + padding > window.innerHeight) {
      y = Math.max(padding, window.innerHeight - rect.height - padding);
    }

    x = Math.max(padding, x);
    y = Math.max(padding, y);

    setBounds({ left: x, top: y });
  }, [popoutPosition, profile, fetchError]);

  if (!popoutUserId || !popoutPosition) return null;

  const handleRetryFetch = async () => {
    setIsRetrying(true);
    setFetchError(false);
    const res = await fetchProfile(popoutUserId, true);
    if (!res) {
      setFetchError(true);
    }
    setIsRetrying(false);
  };

  const handleCopyDiscord = async () => {
    if (!profile?.discord_id || profile.hide_discord_id) return;
    triggerHaptic("light");
    const ok = await copyTextWithFallback(profile.discord_id);
    if (ok) {
      setCopied(true);
      addToast("Copied Discord ID to clipboard.", "success");
      setTimeout(() => setCopied(false), 2000);
    } else {
      addToast(
        `Clipboard blocked by browser. Copy manually: ${profile.discord_id}`,
        "error"
      );
    }
  };

  const handleContact = async () => {
    if (!profile?.discord_id) return;
    triggerHaptic("medium");
    const greeting =
      "Hey! Saw your profile on ASTD Value List. Are you around to trade?";
    const ok = await copyTextWithFallback(greeting);
    if (ok) {
      addToast("Copied greeting message. Opening Discord...", "info");
    } else {
      addToast(
        "Could not copy greeting to clipboard. Opening Discord profile...",
        "warning"
      );
    }
    safeOpenExternal(`https://discord.com/users/${profile.discord_id}`);
    closePopout();
  };

  const handleViewFullProfile = () => {
    if (!profile) return;
    triggerHaptic("medium");

    let activeChannel = "trading-ads";
    try {
      const stored = localStorage.getItem("astd_channel");
      if (stored) activeChannel = JSON.parse(stored);
    } catch (err) {
      logger.warn(
        "ASTD-UI-041",
        "Failed to parse active channel from localStorage",
        {
          scope: "MiniProfilePopout",
          action: "handleViewFullProfile",
          error: err,
        }
      );
    }

    const safeDisplayName = resolveSafeUsername(profile.username, {
      joinNumber: profile.join_number,
      discordId: profile.discord_id,
      userId: profile.id,
    });

    setViewingProfile(profile.id, activeChannel);
    useInventoryStore
      .getState()
      .setViewingUser(profile.id, safeDisplayName, activeChannel);
    window.document.dispatchEvent(
      new CustomEvent("navigate", { detail: "profile" })
    );
    closePopout();
  };

  const stanceCfg =
    STANCE_LABELS[profile?.trading_stance || "open"] || STANCE_LABELS.open;

  const safeDisplayName = profile
    ? resolveSafeUsername(profile.username, {
        joinNumber: profile.join_number,
        discordId: profile.discord_id,
        userId: profile.id,
      })
    : "Trader";

  return createPortal(
    <>
      <div className="fixed inset-0 z-[100025]" onClick={closePopout} />

      <div
        ref={popoutRef}
        role="dialog"
        aria-label={
          profile ? `${safeDisplayName} profile card` : "Trader profile card"
        }
        className="fixed z-[100030] w-[328px] max-w-[calc(100vw-24px)] animate-popover-in"
        style={{
          left: bounds.left,
          top: bounds.top,
        }}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 translate-x-[6px] translate-y-[6px] border border-border-strong bg-foreground/12 p-slash-bg pointer-events-none"
        />

        <div className="relative bg-popover border-2 border-foreground p-cut-sm flex flex-col overflow-hidden">
          {!profile ? (
            fetchError ? (
              <ErrorState
                compact
                title="Profile Unavailable"
                description="Could not load this trader's profile right now."
                isRetrying={isRetrying}
                onRetry={handleRetryFetch}
                secondaryAction={{ label: "Close", onClick: closePopout }}
                className="border-none bg-transparent py-6"
              />
            ) : (
              <div
                role="status"
                aria-live="polite"
                className="h-[200px] flex flex-col items-center justify-center text-muted-foreground gap-3 p-halftone"
              >
                <BrandLogo className="w-8 h-8 text-foreground/40" />
                <span className="font-mono text-[11px] uppercase tracking-[0.18em]">
                  Loading Profile...
                </span>
              </div>
            )
          ) : (
            <>
              {/* Customized Banner */}
              <div
                className="h-[68px] w-full relative border-b-2 border-foreground"
                style={{
                  ...getBannerCssStyle(
                    profile.banner_color,
                    profile.accent_color,
                    profile.banner_style,
                    profile.banner_image_url
                  ),
                  contain: "paint",
                }}
              >
                <div className="absolute inset-0 bg-black/25 pointer-events-none" />
              </div>

              <div className="px-4 pb-4 relative">
                {/* Avatar above banner z-index */}
                <div
                  className="absolute -top-8 left-4 z-20 cursor-pointer hover:opacity-95 transition-opacity"
                  onClick={handleViewFullProfile}
                  title="View Full Profile"
                >
                  <div className="relative">
                    <UserAvatar
                      avatarUrl={profile.avatar_url}
                      username={safeDisplayName}
                      discordId={profile.discord_id}
                      className="w-16 h-16 rounded-[2px] border-2 border-foreground bg-card p-hard-shadow-sm"
                      alt={safeDisplayName}
                    />
                    <div
                      className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rotate-45 border-2 border-popover z-20"
                      style={{
                        backgroundColor: STATUS_COLORS[effectiveStatus],
                      }}
                      title={`Status: ${effectiveStatus.toUpperCase()}`}
                    />
                  </div>
                </div>

                {/* Skewed Tag Strip */}
                <div className="flex justify-end pt-2 pl-[82px] gap-1.5 min-h-[34px] items-center flex-wrap">
                  {typeof profile.join_number === "number" && (
                    <span
                      className="p-skew px-1.5 py-0.5 bg-foreground text-background text-[9.5px] font-mono font-black shrink-0 select-none"
                      title={`User #${profile.join_number}`}
                    >
                      <span className="p-unskew block leading-none">
                        #{profile.join_number}
                      </span>
                    </span>
                  )}

                  {(() => {
                    const earlyRole = getEarlyUserRole(profile.join_number);
                    if (!earlyRole) return null;
                    return (
                      <span
                        className="p-skew px-2 py-0.5 border text-[9.5px] font-bold font-mono uppercase tracking-wider shrink-0"
                        style={{
                          backgroundColor: earlyRole.bg,
                          color: earlyRole.color,
                          borderColor: earlyRole.border,
                        }}
                      >
                        <span className="p-unskew inline-flex items-center gap-1 leading-none">
                          <span
                            className="w-1.5 h-1.5 rotate-45 shrink-0"
                            style={{ backgroundColor: earlyRole.dotColor }}
                          />
                          {earlyRole.label}
                        </span>
                      </span>
                    );
                  })()}

                  <span className="p-skew px-2 py-0.5 bg-card border border-border-strong text-foreground text-[9.5px] font-mono font-bold uppercase tracking-wider shrink-0">
                    <span className="p-unskew inline-flex items-center gap-1 leading-none">
                      <span
                        className="w-1.5 h-1.5 rotate-45 shrink-0"
                        style={{ backgroundColor: stanceCfg.dotColor }}
                      />
                      {stanceCfg.label}
                    </span>
                  </span>
                </div>

                {/* Profile Dossier Box */}
                <div className="mt-2.5 flex flex-col bg-card p-3 border border-border-strong gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2
                      className="text-[16px] font-black italic uppercase tracking-tight text-foreground leading-none truncate cursor-pointer hover:underline"
                      onClick={handleViewFullProfile}
                    >
                      {safeDisplayName}
                    </h2>
                    <div className="p-skew px-2 py-0.5 border border-border-strong bg-background text-[10px] font-mono font-black shrink-0">
                      <span className="p-unskew inline-flex items-center gap-1 leading-none">
                        <GiSpikedHalo
                          className={`w-3 h-3 ${
                            profile.global_rep > 0
                              ? "text-emerald-500"
                              : profile.global_rep < 0
                              ? "text-[#dc2626]"
                              : "text-muted-foreground"
                          }`}
                        />
                        <span className="text-foreground">
                          {profile.global_rep > 0 ? "+" : ""}
                          {profile.global_rep} Rep
                        </span>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {!profile.hide_discord_id && Boolean(profile.discord_id) && (
                      <button
                        type="button"
                        className="flex items-center gap-1.5 text-foreground bg-background px-2 py-1 border border-border-strong hover:border-foreground cursor-pointer transition-colors group"
                        onClick={handleCopyDiscord}
                        title="Copy Discord ID"
                      >
                        <span className="text-[10.5px] font-mono truncate max-w-[130px] text-foreground">
                          {profile.discord_id}
                        </span>
                        {copied ? (
                          <span className="text-[9.5px] font-mono text-emerald-500 font-bold uppercase">
                            Copied
                          </span>
                        ) : (
                          <svg
                            viewBox="0 0 16 16"
                            fill="none"
                            className="w-3 h-3 text-muted-foreground group-hover:text-foreground"
                            stroke="currentColor"
                            strokeWidth="1.6"
                          >
                            <rect x="5" y="5" width="8" height="8" rx="1" />
                            <path d="M3 11V3.5C3 2.95 3.45 2.5 4 2.5H11" />
                          </svg>
                        )}
                      </button>
                    )}

                    {profile.roblox_username && (
                      <span className="flex items-center gap-1 text-[10.5px] font-mono text-foreground bg-background px-2 py-1 border border-border-strong">
                        <GiGamepad className="w-3.5 h-3.5 text-muted-foreground" />
                        {profile.roblox_username}
                      </span>
                    )}
                  </div>

                  {profile.bio && (
                    <div className="pt-2 border-t border-border">
                      <p className="text-[12px] text-muted-foreground leading-relaxed break-words whitespace-pre-wrap">
                        {profile.bio}
                      </p>
                    </div>
                  )}

                  {((profile.role_details && profile.role_details.length > 0) ||
                    (profile.role && profile.role !== "user")) && (
                    <div className="pt-2 border-t border-border flex flex-col gap-1.5">
                      <span className="text-[9.5px] font-mono font-bold text-muted-foreground uppercase tracking-[0.16em]">
                        Roles
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {profile.role_details &&
                        profile.role_details.length > 0 ? (
                          <>
                            {profile.role_details.slice(0, 3).map((r) => (
                              <DiscordRolePill
                                key={r.name}
                                name={r.name}
                                label={r.label}
                                color={r.color}
                                size="sm"
                              />
                            ))}
                            {profile.role_details.length > 3 && (
                              <span
                                onClick={handleViewFullProfile}
                                className="p-skew px-1.5 py-0.5 bg-background border border-border-strong text-[10px] font-mono font-bold text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                              >
                                <span className="p-unskew block">
                                  +{profile.role_details.length - 3}
                                </span>
                              </span>
                            )}
                          </>
                        ) : (
                          <DiscordRolePill name={profile.role} size="sm" />
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Action Blades */}
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={handleViewFullProfile}
                    className="p-skew p-hard-press flex-1 flex items-center justify-center py-2 bg-card hover:bg-muted border border-border-strong hover:border-foreground text-foreground text-[11px] font-black italic uppercase tracking-wider cursor-pointer"
                  >
                    <span className="p-unskew flex items-center gap-1.5">
                      <GiCharacter className="w-3.5 h-3.5" /> Profile
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic("light");
                      void copyTextWithFallback(
                        `${window.location.origin}/profile/${profile.id}`
                      );
                      addToast("Profile link copied.", "success");
                    }}
                    className="p-skew p-hard-press px-2.5 bg-card hover:bg-muted border border-border-strong hover:border-foreground text-foreground cursor-pointer shrink-0"
                    title="Copy Profile Link"
                    aria-label="Copy Profile Link"
                  >
                    <svg
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      className="w-3.5 h-3.5 p-unskew"
                    >
                      <path d="M6 9a3 3 0 0 0 4.24 0l2-2a3 3 0 0 0-4.24-4.24L7 3.76" />
                      <path d="M10 7a3 3 0 0 0-4.24 0l-2 2a3 3 0 0 0 4.24 4.24L9 12.24" />
                    </svg>
                  </button>

                  <button
                    type="button"
                    onClick={handleContact}
                    className="p-skew p-hard-press p-hard-shadow-sm flex-1 flex items-center justify-center py-2 bg-foreground text-background border border-foreground text-[11px] font-black italic uppercase tracking-wider cursor-pointer"
                  >
                    <span className="p-unskew flex items-center gap-1.5">
                      <GiChatBubble className="w-3.5 h-3.5" /> Message
                    </span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </>,
    document.body
  );
}
