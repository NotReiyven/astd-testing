// ================================================
// FILE: src/app/components/ProfileChannel.tsx
// ================================================

import { useState, useEffect, useMemo, memo } from "react";
import { motion } from "framer-motion";
import { useParams, useSearchParams } from "react-router-dom";
import {
  GiCharacter,
  GiSpikedHalo,
  GiChatBubble,
  GiChest,
  GiMegaphone,
  GiGamepad,
  GiHourglass,
  GiAbacus,
  GiWorld,
  GiPadlock,
  GiCycle,
  GiTrashCan,
  GiTrophyCup,
} from "react-icons/gi";
import {
  useProfileStore,
  UserProfileData,
  TradingStanceType,
  getBannerCssStyle,
  getJoinNumber,
  getEarlyUserRole,
} from "../../store/useProfileStore";
import { ProfileCustomizerModal } from "./Profile/ProfileCustomizerModal";
import { DeleteAccountModal } from "./Profile/DeleteAccountModal";
import { TradeJournalTab } from "./Profile/TradeJournalTab";
import { ProfileViewCount } from "./shared/ProfileViewCount";
import { useAuthStore, UserProfile } from "../../store/useAuthStore";
import {
  useTradingAdsStore,
  TradingAd,
} from "../../store/useTradingAdsStore";
import { useAdInteractionStore } from "../../store/useAdInteractionStore";
import { useInventoryStore } from "../../store/useInventoryStore";
import {
  useTradeStore,
  DEFAULT_ANALYZER_SETTINGS,
} from "../../store/useTradeStore";
import { useHistoryModalStore } from "../../store/useHistoryModalStore";
import { useToastStore } from "../../store/useToastStore";
import { triggerHaptic, resolveSafeUsername } from "../../data/helpers";
import {
  useLayoutStore,
  ThemeMode,
  BootChannel,
} from "../../store/useLayoutStore";
import { useUnits } from "../../context/UnitContext";
import { getUnitConservativeValue } from "./InventoryChannel/inventoryUtils";
import { useShowDelay } from "../../hooks/useShowDelay";
import { ErrorState } from "./ui/ErrorState";
import {
  GRID_STATUS_CFG,
  TIER_CONFIG,
  getTier,
  getObtainability,
} from "../../data";
import { TradeCard, MasterUnit } from "../../types";
import { safeOpenExternal } from "../../store/useExternalLinkStore";
import { UnitAvatar } from "./shared/UnitAvatar";
import { BrandLogo } from "./shared/BrandLogo";
import { UserAvatar } from "./shared/UserAvatar";
import { DiscordRolePill } from "./shared/DiscordRolePill";
import { ViewingUserBar } from "./shared/ViewingUserBar";
import { AsyncButton } from "./ui/AsyncButton";
import {
  STATUS_COLORS,
  useEffectiveStatus,
  useStatusPreference,
} from "../../hooks/usePresence";

/* -------------------------------------------------------------------------- */
/* Custom Inline SVG Icons (Zero Lucide Dependencies)                         */
/* -------------------------------------------------------------------------- */

const IconCheck = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    className={className}
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3.5 8.5L6.5 11.5L12.5 4.5" />
  </svg>
);

const IconClose = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    className={className}
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
  >
    <path d="M4 4L12 12M12 4L4 12" />
  </svg>
);

const IconEdit = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    className={className}
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M11.5 2.5L13.5 4.5L5.5 12.5H3.5V10.5L11.5 2.5Z" />
  </svg>
);

const IconCopy = ({ className = "w-3.5 h-3.5" }: { className?: string }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    className={className}
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
    <path d="M3 10.5V3.5C3 2.95 3.45 2.5 4 2.5H10.5" />
  </svg>
);

const IconShare = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    className={className}
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="12" cy="3.5" r="2" />
    <circle cx="4" cy="8" r="2" />
    <circle cx="12" cy="12.5" r="2" />
    <path d="M5.8 7L10.2 4.5M5.8 9L10.2 11.5" />
  </svg>
);

const IconLock = ({
  locked,
  className = "w-3.5 h-3.5",
}: {
  locked: boolean;
  className?: string;
}) =>
  locked ? (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3.5" y="7.5" width="9" height="6.5" rx="1.5" />
      <path d="M5.5 7.5V5C5.5 3.62 6.62 2.5 8 2.5C9.38 2.5 10.5 3.62 10.5 5V7.5" />
    </svg>
  ) : (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="8" cy="8" r="6" />
      <path d="M2 8H14M8 2C9.7 3.8 10.5 5.8 10.5 8C10.5 10.2 9.7 12.2 8 14C6.3 12.2 5.5 10.2 5.5 8C5.5 5.8 6.3 3.8 8 2Z" />
    </svg>
  );

const IconSliders = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    className={className}
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
  >
    <path d="M2.5 4.5H13.5M2.5 8H13.5M2.5 11.5H13.5" />
    <circle cx="5.5" cy="4.5" r="1.5" fill="var(--card)" />
    <circle cx="10.5" cy="8" r="1.5" fill="var(--card)" />
    <circle cx="6.5" cy="11.5" r="1.5" fill="var(--card)" />
  </svg>
);

const IconArrowRight = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    className={className}
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3.5 8H12.5M9 4.5L12.5 8L9 11.5" />
  </svg>
);

const IconRefresh = ({ className = "w-3.5 h-3.5" }: { className?: string }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    className={className}
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M13.5 3.5V7H10" />
    <path d="M13.1 10C12.3 12.1 10.3 13.5 8 13.5C5 13.5 2.5 11 2.5 8C2.5 5 5 2.5 8 2.5C10.1 2.5 11.9 3.6 12.8 5.3L13.5 7" />
  </svg>
);

/* -------------------------------------------------------------------------- */
/* Configuration Constants                                                    */
/* -------------------------------------------------------------------------- */

const TRADING_STANCES: {
  id: TradingStanceType;
  label: string;
  desc: string;
  color: string;
  bg: string;
  border: string;
}[] = [
  {
    id: "open",
    label: "Open to Offers",
    desc: "Actively accepting all fair trade offers",
    color: "#ffffff",
    bg: "#23a559",
    border: "rgba(255, 255, 255, 0.2)",
  },
  {
    id: "upgrading",
    label: "Upgrading Only",
    desc: "Trading multiple units up into higher tiers",
    color: "#ffffff",
    bg: "#d97706",
    border: "rgba(255, 255, 255, 0.2)",
  },
  {
    id: "downgrading",
    label: "Downgrading",
    desc: "Breaking down high-tier units for adds",
    color: "#ffffff",
    bg: "#0284c7",
    border: "rgba(255, 255, 255, 0.2)",
  },
  {
    id: "wishlist",
    label: "Hunting Wishlist",
    desc: "Primarily looking for Target Wishlist units",
    color: "#ffffff",
    bg: "#8b5cf6",
    border: "rgba(255, 255, 255, 0.2)",
  },
  {
    id: "afk",
    label: "AFK / Break",
    desc: "Slow responses or temporarily away",
    color: "#ffffff",
    bg: "#475569",
    border: "rgba(255, 255, 255, 0.2)",
  },
];

const PRESENCE_OPTIONS: {
  id: UserProfile["status"];
  label: string;
  desc: string;
  color: string;
}[] = [
  {
    id: "online",
    label: "Online",
    desc: "Visible as active on the trading board",
    color: "#23a559",
  },
  {
    id: "dnd",
    label: "Do Not Disturb",
    desc: "Signals that you prefer fewer pings",
    color: "#ef4444",
  },
  {
    id: "invisible",
    label: "Invisible",
    desc: "Appear offline to other traders",
    color: "#888888",
  },
];

const getReputationRank = (rep: number) => {
  if (rep < 0)
    return {
      label: "Exiled",
      color: "#ffffff",
      border: "rgba(255, 255, 255, 0.2)",
      bg: "#ef4444",
      next: 0,
      min: -100,
    };
  if (rep < 10)
    return {
      label: "Unranked",
      color: "#ffffff",
      border: "rgba(255, 255, 255, 0.2)",
      bg: "#475569",
      next: 10,
      min: 0,
    };
  if (rep < 50)
    return {
      label: "Apprentice",
      color: "#ffffff",
      border: "rgba(255, 255, 255, 0.2)",
      bg: "#d97706",
      next: 50,
      min: 10,
    };
  if (rep < 150)
    return {
      label: "Recognized",
      color: "#ffffff",
      border: "rgba(255, 255, 255, 0.2)",
      bg: "#475569",
      next: 150,
      min: 50,
    };
  if (rep < 300)
    return {
      label: "Trusted Merchant",
      color: "#000000",
      border: "rgba(0, 0, 0, 0.2)",
      bg: "#eab308",
      next: 300,
      min: 150,
    };
  if (rep < 500)
    return {
      label: "Elite Broker",
      color: "#ffffff",
      border: "rgba(255, 255, 255, 0.2)",
      bg: "#0284c7",
      next: 500,
      min: 300,
    };
  if (rep < 1000)
    return {
      label: "Vanguard",
      color: "#ffffff",
      border: "rgba(255, 255, 255, 0.2)",
      bg: "#2563eb",
      next: 1000,
      min: 500,
    };
  return {
    label: "Legend",
    color: "#ffffff",
    border: "rgba(255, 255, 255, 0.2)",
    bg: "#9333ea",
    next: 1000,
    min: 1000,
  };
};

function formatTimeAgo(dateStr: string): string {
  const ts = new Date(dateStr).getTime();
  if (Number.isNaN(ts)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(dateStr).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function formatRemainingTime(expiresStr: string): string | null {
  const exp = new Date(expiresStr).getTime();
  const diffMs = exp - Date.now();
  if (Number.isNaN(exp) || diffMs <= 0) return null;
  const hrs = Math.floor(diffMs / 3_600_000);
  const mins = Math.floor((diffMs % 3_600_000) / 60_000);
  if (hrs > 0) return `${hrs}h ${mins}m left`;
  return `${Math.max(1, mins)}m left`;
}

/* -------------------------------------------------------------------------- */
/* Ad History Unit Tile (Clickable to open Market History Modal)              */
/* -------------------------------------------------------------------------- */

const AdItemTile = memo(
  ({
    item,
    ALL_UNITS,
    onInspectUnit,
  }: {
    item: TradeCard;
    ALL_UNITS: MasterUnit[];
    onInspectUnit: (unitId: string) => void;
  }) => {
    const master = ALL_UNITS.find((u) => u.id === item.id);
    const conservativeVal = master
      ? getUnitConservativeValue(master) * item.qty
      : item.value * item.qty;

    return (
      <button
        type="button"
        onClick={() => onInspectUnit(item.id)}
        title={`${item.qty > 1 ? `${item.qty}x ` : ""}${master?.name || item.name} · ${
          master?.value === "owner" ? "O/C" : conservativeVal.toLocaleString()
        }`}
        className="relative aspect-square w-full game-chamfer-sm bg-muted border-2 border-border hover:border-primary transition-[transform,border-color] duration-150 overflow-hidden cursor-pointer group active:scale-95 hover:-translate-y-0.5 text-left"
      >
        <UnitAvatar
          unitId={item.id}
          unitName={item.name}
          imageUrl={master?.imageUrl}
          fallbackClassName="absolute inset-0 flex items-center justify-center text-white text-[11px] font-black z-0"
          imageClassName="absolute inset-0 w-full h-full object-cover z-10 bg-muted group-hover:scale-110 transition-transform duration-300"
        />

        <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/95 via-black/55 to-transparent z-20 pointer-events-none" />

        <div className="absolute inset-x-0 bottom-0 p-1.5 z-30 pointer-events-none flex flex-col justify-end">
          <span className="block text-[9.5px] font-black italic uppercase tracking-tight text-white leading-tight truncate game-text-outline">
            {master?.name || item.name}
          </span>
          <span className="block text-[9px] font-mono font-bold text-white/90 leading-tight truncate game-text-outline">
            {master?.value === "owner" ? "O/C" : conservativeVal.toLocaleString()}
          </span>
        </div>

        {item.qty > 1 && (
          <div className="game-skew absolute top-1 right-1 bg-black/85 text-white text-[9px] font-black px-1.5 py-0.5 rounded-[2px] z-30 shadow-sm leading-none tabular-nums">
            <span className="game-unskew block game-text-outline">x{item.qty}</span>
          </div>
        )}
      </button>
    );
  }
);

function AdItemGrid({
  items,
  ALL_UNITS,
  label,
  labelColor,
  onInspectUnit,
}: {
  items: TradeCard[];
  ALL_UNITS: MasterUnit[];
  label: string;
  labelColor: string;
  onInspectUnit: (unitId: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <div className="flex flex-col gap-2.5 flex-1 min-w-0">
      <div className="flex items-center justify-between border-b-2 border-border/60 pb-1.5">
        <span
          className="text-[11px] font-black italic uppercase tracking-wider"
          style={{ color: labelColor }}
        >
          {label} ({items.reduce((acc, i) => acc + i.qty, 0)})
        </span>
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
        {items.map((item, idx) => (
          <AdItemTile
            key={`${item.id}-${idx}`}
            item={item}
            ALL_UNITS={ALL_UNITS}
            onInspectUnit={onInspectUnit}
          />
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Skeleton Loading Components (Zero Layout Shift)                            */
/* -------------------------------------------------------------------------- */

function AdHistorySkeletonList({ count = 2 }: { count?: number }) {
  return (
    <div
      className="flex flex-col gap-4"
      role="status"
      aria-label="Loading ad history"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-card border border-border-strong p-cut-sm p-halftone p-5 flex flex-col gap-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border">
            <div className="flex items-center gap-2">
              <div className="h-5 w-24 rounded-[4px] bg-muted" />
              <div className="h-5 w-24 rounded-[4px] bg-popover border border-border" />
              <div className="h-4 w-36 rounded-[4px] bg-muted/70" />
            </div>
            <div className="flex items-center gap-2">
              <div className="h-7 w-24 rounded-[5px] bg-popover border border-border" />
              <div className="h-7 w-20 rounded-[5px] bg-popover border border-border" />
              <div className="h-7 w-7 rounded-[5px] bg-popover border border-border" />
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-[1fr_auto_1fr] gap-4 items-start">
            <div className="flex flex-col gap-2">
              <div className="h-3.5 w-24 rounded bg-muted/70" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[0, 1].map((tileIdx) => (
                  <div
                    key={tileIdx}
                    className="flex items-center gap-2.5 p-2 rounded-[6px] bg-popover border border-border"
                  >
                    <div className="w-11 h-11 rounded-[5px] bg-muted shrink-0" />
                    <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                      <div className="h-3.5 w-24 rounded bg-muted" />
                      <div className="h-3 w-16 rounded bg-muted/70" />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="hidden xl:flex items-center justify-center self-center w-8 h-8 rounded-[6px] bg-popover border border-border" />

            <div className="flex flex-col gap-2">
              <div className="h-3.5 w-24 rounded bg-muted/70" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[0, 1].map((tileIdx) => (
                  <div
                    key={tileIdx}
                    className="flex items-center gap-2.5 p-2 rounded-[6px] bg-popover border border-border"
                  >
                    <div className="w-11 h-11 rounded-[5px] bg-muted shrink-0" />
                    <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                      <div className="h-3.5 w-24 rounded bg-muted" />
                      <div className="h-3 w-16 rounded bg-muted/70" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function WishlistGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5"
      role="status"
      aria-label="Loading target wishlist"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-card border border-border-strong p-cut-sm p-halftone p-3.5 flex flex-col justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <div className="w-14 h-14 rounded-[6px] bg-muted border border-border shrink-0" />
            <div className="flex flex-col flex-1 gap-1.5 min-w-0">
              <div className="h-4 w-28 rounded bg-muted" />
              <div className="h-3 w-20 rounded bg-muted/70" />
              <div className="flex items-center gap-2 mt-1">
                <div className="h-4 w-16 rounded bg-muted" />
                <div className="h-4 w-16 rounded bg-muted/70" />
              </div>
            </div>
          </div>

          <div className="pt-2.5 border-t border-border/70 flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-2">
              <div className="h-6 rounded-[5px] bg-popover border border-border/70" />
              <div className="h-6 rounded-[5px] bg-popover border border-border/70" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="h-7 rounded-[5px] bg-popover border border-border" />
              <div className="h-7 rounded-[5px] bg-primary/10 border border-primary/25" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function ProfileChannelSkeleton({ compact }: { compact?: boolean }) {
  return (
    <div
      className="flex-1 w-full h-full font-sans relative overflow-y-auto custom-scrollbar pb-16 z-10 bg-canvas-diagonal"
      role="status"
      aria-label="Loading trader profile"
    >
      <div className="w-full relative shrink-0 border-b border-border-strong bg-card">
        <div
          className={`w-full relative overflow-hidden border-b border-border-strong bg-muted/50 p-halftone ${
            compact ? "h-[96px] md:h-[116px]" : "h-[136px] md:h-[168px]"
          }`}
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 pb-5 relative z-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 -mt-10 md:-mt-12">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4 min-w-0">
              <div className="w-[84px] h-[84px] md:w-[96px] md:h-[96px] rounded-[2px] border-2 border-foreground bg-muted p-halftone shrink-0" />

              <div className="flex flex-col gap-2 pb-0.5">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <div className="h-7 w-40 bg-muted border border-border" />
                  <div className="h-5 w-20 bg-muted/80 border border-border" />
                  <div className="h-5 w-28 bg-muted/80 border border-border" />
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-4 w-56 bg-muted/60 border border-border" />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <div className="h-9 w-32 p-skew bg-popover border border-border-strong" />
              <div className="h-9 w-36 p-skew bg-muted border border-border-strong" />
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 pt-6 flex flex-col gap-6">
        <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6 items-start">
          <aside className="flex flex-col gap-4">
            <div className="bg-card border border-border-strong p-cut-sm p-halftone p-5 flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-2.5">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="bg-popover border border-border p-3 flex flex-col gap-1.5"
                  >
                    <div className="h-3 w-20 bg-muted/70" />
                    <div className="h-5 w-16 bg-muted" />
                    <div className="h-2.5 w-14 bg-muted/60" />
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-2 pt-2 border-t border-border">
                <div className="flex justify-between">
                  <div className="h-3 w-24 bg-muted/70" />
                  <div className="h-3 w-20 bg-muted" />
                </div>
                <div className="w-full h-2 bg-popover border border-border/60" />
              </div>

              <div className="flex flex-col gap-2 pt-2 border-t border-border">
                <div className="h-3 w-16 bg-muted/70" />
                <div className="h-3.5 w-full bg-muted" />
                <div className="h-3.5 w-3/4 bg-muted/80" />
              </div>

              <div className="flex flex-col gap-2 pt-2 border-t border-border">
                <div className="h-3 w-28 bg-muted/70" />
                <div className="h-9 w-full bg-popover border border-border" />
                <div className="h-9 w-full bg-popover border border-border" />
              </div>

              <div className="h-10 w-full bg-popover border border-border" />
            </div>
          </aside>

          <div className="flex-1 flex flex-col min-w-0 gap-5">
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <div className="h-9 w-36 p-skew bg-card border border-border-strong" />
              <div className="h-9 w-40 p-skew bg-card/50 border border-border-strong" />
              <div className="h-9 w-44 p-skew bg-card/50 border border-border-strong" />
            </div>

            <div className="bg-card border border-border-strong p-halftone p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <div className="h-7 w-24 bg-muted" />
                <div className="h-7 w-20 bg-popover border border-border" />
                <div className="h-7 w-24 bg-popover border border-border" />
              </div>
              <div className="h-7 w-36 bg-popover border border-border" />
            </div>

            <AdHistorySkeletonList count={2} />
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Main ProfileChannel Component                                              */
/* -------------------------------------------------------------------------- */

export function ProfileChannel() {
  const {
    viewingProfileId,
    fetchProfile,
    saveProfileUpdates,
    returnChannel,
    setViewingProfile,
    recordView,
  } = useProfileStore();
  const {
    session,
    profile: currentUser,
    isLoading: isAuthLoading,
    loginWithDiscord,
    updateStatus,
  } = useAuthStore();
  const setViewingUser = useInventoryStore((s) => s.setViewingUser);
  const {
    theme,
    setTheme,
    globalCompactMode,
    setGlobalCompactMode,
    bootChannel,
    setBootChannel,
  } = useLayoutStore();

  const {
    analyzerSettings,
    updateAnalyzerSettings,
    addCard,
    overwrite,
    tradeJournal,
    journalPublic,
    toggleJournalPrivacy,
  } = useTradeStore();

  const openHistoryModal = useHistoryModalStore((s) => s.openModal);

  const { userId: routeUserId } = useParams<{ userId?: string }>();
  const [searchParams] = useSearchParams();
  const queryUserId =
    searchParams.get("u") ||
    searchParams.get("id") ||
    searchParams.get("userId");

  const targetId =
    routeUserId ||
    queryUserId ||
    viewingProfileId ||
    currentUser?.id ||
    session?.user?.id;
  const isOwner = Boolean(
    (currentUser?.id && currentUser.id === targetId) ||
      (session?.user?.id && session.user.id === targetId)
  );
  const isInspectingOtherUser = Boolean(!isOwner && targetId);

  const [profileData, setProfileData] = useState<UserProfileData | null>(
    () => {
      if (targetId && useProfileStore.getState().cache[targetId]?.data) {
        return useProfileStore.getState().cache[targetId].data;
      }
      if (isOwner && currentUser) {
        const ext = currentUser as typeof currentUser &
          Partial<UserProfileData>;
        return {
          ...currentUser,
          global_rep: ext.global_rep ?? 0,
          bio: ext.bio ?? "",
          banner_color: ext.banner_color ?? "#121214",
          roblox_username: ext.roblox_username ?? "",
        };
      }
      return null;
    }
  );
  const effectiveStatus = useEffectiveStatus(targetId, profileData?.status, {
    includeInvisibleForSelf: isOwner,
  });
  const ownerStatusPreference = useStatusPreference();
  const [isLoading, setIsLoading] = useState(() => {
    if (!targetId) return false;
    if (useProfileStore.getState().cache[targetId]?.data) return false;
    if (isOwner && currentUser) return false;
    return true;
  });
  const [activeTab, setActiveTab] = useState<
    "board" | "wishlist" | "journal" | "settings"
  >("board");
  const [joinNumber, setJoinNumber] = useState<number | null>(null);
  const [adFilter, setAdFilter] = useState<
    "all" | "live" | "expired" | "private"
  >("all");
  const [confirmDeleteAdId, setConfirmDeleteAdId] = useState<string | null>(
    null
  );
  const [deletingAdId, setDeletingAdId] = useState<string | null>(null);
  const [repostingAdId, setRepostingAdId] = useState<string | null>(null);

  const [wishlistSearch, setWishlistSearch] = useState("");

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  const [copiedProfileLink, setCopiedProfileLink] = useState(false);
  const [copiedDiscordId, setCopiedDiscordId] = useState(false);
  const [copiedRoblox, setCopiedRoblox] = useState(false);

  const {
    userAdHistory,
    isLoadingHistory,
    fetchUserAdHistory,
    deleteAd,
    repostAd,
  } = useTradingAdsStore();
  const openAdContext = useAdInteractionStore((s) => s.openAdContext);
  const {
    fetchWishlist,
    viewedWishlist,
    wishlistItems,
    viewedItems,
    items: ownInventoryItems,
    isLoading: isInventoryLoading,
    fetchInventory,
    toggleWishlist,
  } = useInventoryStore();
  const { units: ALL_UNITS } = useUnits();

  const showProfileSkeleton = useShowDelay(
    Boolean(targetId ? isLoading || isAuthLoading : isAuthLoading)
  );
  const showHistorySkeleton = useShowDelay(isLoadingHistory);
  const showWishlistSkeleton = useShowDelay(isInventoryLoading);

  useEffect(() => {
    let mounted = true;
    const loadData = async () => {
      if (!targetId) {
        if (mounted) {
          setIsLoading(false);
          setProfileData(null);
        }
        return;
      }
      const hasCached = Boolean(
        useProfileStore.getState().cache[targetId]?.data
      );
      if (!hasCached) {
        setIsLoading((prev) => prev || true);
      }

      const data = await fetchProfile(targetId);
      if (mounted && data) {
        setProfileData(data);

        const ownerMatch = Boolean(
          currentUser?.id && currentUser.id === targetId
        );

        const [joinNum] = await Promise.all([
          data.created_at
            ? getJoinNumber(data.created_at)
            : Promise.resolve(null),
          fetchUserAdHistory(targetId, {
            isOwner: ownerMatch,
            adHistoryPublic: data.ad_history_public ?? true,
            privateAdIds: data.private_ad_ids ?? [],
          }),
          fetchInventory(targetId, !ownerMatch),
          fetchWishlist(targetId, !ownerMatch),
        ]);

        if (mounted) {
          setJoinNumber(joinNum ?? data.join_number ?? null);
        }
      }
      if (mounted) setIsLoading(false);
    };

    loadData();
    return () => {
      mounted = false;
    };
  }, [
    targetId,
    currentUser?.id,
    fetchProfile,
    fetchUserAdHistory,
    fetchInventory,
    fetchWishlist,
  ]);

  useEffect(() => {
    if (targetId && !isOwner) {
      void recordView(targetId, "profile");
    }
  }, [targetId, isOwner, recordView]);

  const activeVaultItems = isOwner ? ownInventoryItems : viewedItems;
  const activeWishlistItems = isOwner ? wishlistItems : viewedWishlist;

  const handleCloseProfile = () => {
    triggerHaptic("light");
    const target = returnChannel || "trading-ads";
    setViewingProfile(null);
    setViewingUser(null, null, null);
    window.document.dispatchEvent(
      new CustomEvent("navigate", { detail: target })
    );
  };

  const openEditModal = () => {
    if (!profileData || !isOwner) return;
    triggerHaptic("light");
    setIsEditModalOpen(true);
  };

  const handleSaveProfile = async (updates: Partial<UserProfileData>) => {
    if (!isOwner || !targetId) return;
    setIsSaving(true);
    triggerHaptic("medium");

    const { error } = await saveProfileUpdates(targetId, updates);
    if (!error) {
      setProfileData((prev) => (prev ? { ...prev, ...updates } : null));
      setIsEditModalOpen(false);
      triggerHaptic("success");
      useToastStore
        .getState()
        .addToast("Profile customization saved!", "success");
    } else {
      useToastStore
        .getState()
        .addToast(
          "Could not save profile. Check your connection and try again.",
          "error"
        );
    }
    setIsSaving(false);
  };

  const handleToggleProfilePrivacy = async (
    field:
      | "ad_history_public"
      | "wishlist_public"
      | "hide_discord_id"
      | "hide_view_count"
  ) => {
    if (!isOwner || !targetId || !profileData) return;
    triggerHaptic("light");

    const currentVal =
      field === "hide_discord_id" || field === "hide_view_count"
        ? Boolean(profileData[field])
        : profileData[field] ?? true;
    const nextVal = !currentVal;

    const optimistic = { ...profileData, [field]: nextVal };
    setProfileData(optimistic);

    const { error } = await saveProfileUpdates(targetId, {
      [field]: nextVal,
    });
    if (error) {
      setProfileData(profileData);
      useToastStore
        .getState()
        .addToast("Failed to update privacy setting.", "error");
    } else {
      useToastStore
        .getState()
        .addToast("Privacy preference updated.", "success");
    }
  };

  const handleToggleSingleAdPrivacy = async (adId: string) => {
    if (!isOwner || !targetId || !profileData) return;
    triggerHaptic("light");

    const currentHidden = profileData.private_ad_ids || [];
    const isCurrentlyPrivate = currentHidden.includes(adId);
    const nextHidden = isCurrentlyPrivate
      ? currentHidden.filter((id) => id !== adId)
      : [...currentHidden, adId];

    setProfileData({ ...profileData, private_ad_ids: nextHidden });
    const { error } = await saveProfileUpdates(targetId, {
      private_ad_ids: nextHidden,
    });
    if (error) {
      setProfileData(profileData);
      useToastStore
        .getState()
        .addToast("Failed to update ad visibility.", "error");
    } else {
      useToastStore
        .getState()
        .addToast(
          isCurrentlyPrivate
            ? "Ad is now visible on your public profile."
            : "Ad hidden from visitors (Private).",
          "info"
        );
    }
  };

  const handleDeleteAdFromHistory = async (adId: string) => {
    if (!isOwner) return;
    triggerHaptic("heavy");
    setDeletingAdId(adId);
    try {
      const ok = await deleteAd(adId);
      setConfirmDeleteAdId(null);
      if (ok) {
        useToastStore
          .getState()
          .addToast("Trade ad permanently deleted.", "success");
      }
    } finally {
      setDeletingAdId(null);
    }
  };

  const handleRepostAd = async (ad: TradingAd) => {
    if (!isOwner) return;
    setRepostingAdId(ad.id);
    triggerHaptic("medium");
    await repostAd(ad);
    setRepostingAdId(null);
  };

  const handleLoadAdIntoCalculator = (ad: TradingAd) => {
    triggerHaptic("medium");
    overwrite(ad.give_items, ad.get_items);
    useToastStore
      .getState()
      .addToast("Loaded trade items into the Trade Analyzer!", "success");
  };

  const handleContact = () => {
    if (!profileData?.discord_id) return;
    triggerHaptic("medium");
    navigator.clipboard.writeText(
      `Hey! Saw your profile on ASTD Value List. Are you around to trade?`
    );
    safeOpenExternal(`https://discord.com/users/${profileData.discord_id}`);
  };

  const handleInspectVault = () => {
    if (!targetId || !profileData) return;
    triggerHaptic("medium");
    if (isOwner) {
      setViewingUser(null);
    } else {
      const origin = returnChannel || "trading-ads";
      setViewingUser(targetId, profileData.username, origin);
      setViewingProfile(targetId, origin);
    }
    window.document.dispatchEvent(
      new CustomEvent("navigate", { detail: "inventory" })
    );
  };

  const handleCopyProfileLink = () => {
    triggerHaptic("light");
    const identifier =
      profileData?.discord_id || targetId || profileData?.username;
    const uniqueUrl = identifier
      ? `${window.location.origin}/profile/${identifier}`
      : window.location.href;
    navigator.clipboard.writeText(uniqueUrl);
    setCopiedProfileLink(true);
    useToastStore.getState().addToast("Profile link copied!", "success");
    setTimeout(() => setCopiedProfileLink(false), 2000);
  };

  const handleCopyDiscordId = () => {
    if (!profileData?.discord_id) return;
    triggerHaptic("light");
    navigator.clipboard.writeText(profileData.discord_id);
    setCopiedDiscordId(true);
    setTimeout(() => setCopiedDiscordId(false), 2000);
  };

  const handleCopyRoblox = () => {
    if (!profileData?.roblox_username) return;
    triggerHaptic("light");
    navigator.clipboard.writeText(profileData.roblox_username);
    setCopiedRoblox(true);
    setTimeout(() => setCopiedRoblox(false), 2000);
  };

  const wishlistSearchResults = useMemo(() => {
    const q = wishlistSearch.trim().toLowerCase();
    if (!q) return [];
    const existingSet = new Set(
      activeWishlistItems.map((w) => w.unit_id)
    );
    return ALL_UNITS.filter(
      (u) =>
        !existingSet.has(u.id) &&
        (u.name.toLowerCase().includes(q) ||
          (u.subtitle && u.subtitle.toLowerCase().includes(q)))
    ).slice(0, 6);
  }, [wishlistSearch, ALL_UNITS, activeWishlistItems]);

  if (isAuthLoading && !targetId) {
    return <ProfileChannelSkeleton compact={globalCompactMode} />;
  }

  // UNAUTHENTICATED LOCAL PREFERENCES FALLBACK
  if (!targetId) {
    return (
      <div className="flex-1 w-full h-full font-sans overflow-y-auto custom-scrollbar p-4 sm:p-6 md:p-10 bg-canvas-diagonal flex flex-col items-center">
        <div className="max-w-3xl w-full flex flex-col gap-5 pb-12">
          <div className="bg-card border border-border rounded-[8px] p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex flex-col text-center sm:text-left gap-1">
              <h2 className="text-[18px] text-foreground">
                Trader Profile & Preferences
              </h2>
              <p className="text-[12.5px] text-muted-foreground">
                Local settings apply immediately to this browser. Sign in with
                Discord to unlock your custom profile banner, Ad History, and
                cloud Target Wishlist.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                triggerHaptic("medium");
                loginWithDiscord();
              }}
              className="px-4 py-2.5 bg-[#5865F2] hover:bg-[#4752C4] text-white text-[12.5px] rounded-[6px] flex items-center gap-2 transition-colors shrink-0 shadow-sm cursor-pointer focus-visible:outline-none"
            >
              <GiCharacter className="w-4 h-4" /> Sign In with Discord
            </button>
          </div>

          <div className="bg-card border border-border rounded-[8px] p-5 shadow-sm flex flex-col gap-4">
            <div className="flex flex-col gap-0.5 border-b border-border pb-3">
              <h3 className="text-[14px] text-foreground">
                Appearance & Layout Density
              </h3>
              <p className="text-[12px] text-muted-foreground">
                Choose the global color palette and card density across the
                value list and calculator.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                {
                  id: "dark",
                  label: "Deep Dark",
                  desc: "High-contrast dark mode",
                  swatch: "#0a0a0a",
                },
                {
                  id: "discord",
                  label: "Discord Blurple",
                  desc: "Matches Discord slate UI",
                  swatch: "#313338",
                },
                {
                  id: "light",
                  label: "Crisp Light",
                  desc: "High-visibility light mode",
                  swatch: "#fafafa",
                },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic("light");
                    setTheme(t.id as ThemeMode);
                  }}
                  className={`p-3.5 rounded-[6px] border text-left flex flex-col gap-1.5 focus-visible:outline-none cursor-pointer transition-colors ${
                    theme === t.id
                      ? "bg-popover border-primary ring-1 ring-primary/40"
                      : "bg-popover/40 border-border hover:bg-popover"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] text-foreground">
                      {t.label}
                    </span>
                    <span
                      className="w-4 h-4 rounded-full border border-border"
                      style={{ backgroundColor: t.swatch }}
                    />
                  </div>
                  <span className="text-[11.5px] text-muted-foreground">
                    {t.desc}
                  </span>
                </button>
              ))}
            </div>

            <div className="pt-3 border-t border-border/70 flex items-center justify-between gap-4">
              <div className="flex flex-col gap-0.5">
                <span className="text-[13px] text-foreground">
                  Global Compact Mode
                </span>
                <span className="text-[12px] text-muted-foreground">
                  Tightens padding and card spacing across the entire app.
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={globalCompactMode}
                aria-label="Toggle Global Compact Mode"
                onClick={() => {
                  triggerHaptic("medium");
                  setGlobalCompactMode(!globalCompactMode);
                }}
                className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer ${
                  globalCompactMode
                    ? "bg-primary"
                    : "bg-muted border border-border"
                }`}
              >
                <div
                  className={`absolute top-0.5 left-0.5 bg-white w-5 h-5 rounded-full transition-transform ${
                    globalCompactMode ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="bg-card border border-border rounded-[8px] p-5 shadow-sm flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex flex-col gap-0.5">
                <h3 className="text-[14px] text-foreground">
                  Navigation & Trade Analyzer Defaults
                </h3>
                <p className="text-[12px] text-muted-foreground">
                  Configure your default startup channel and which panels
                  appear in the Trade Analyzer.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic("light");
                  updateAnalyzerSettings(DEFAULT_ANALYZER_SETTINGS);
                  useToastStore
                    .getState()
                    .addToast(
                      "Trade Analyzer settings reset to defaults.",
                      "info"
                    );
                }}
                className="px-2.5 py-1.5 rounded-[5px] bg-popover hover:bg-muted border border-border text-muted-foreground hover:text-foreground text-[11px] font-mono flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
              >
                <IconRefresh className="w-3 h-3" />
                <span>Reset Defaults</span>
              </button>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-[12px] text-muted-foreground">
                Default Startup Channel
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  {
                    id: "last-used",
                    label: "Last Used",
                    desc: "Resume session",
                  },
                  {
                    id: "value-list",
                    label: "Value List",
                    desc: "Live tier grid",
                  },
                  {
                    id: "trading-ads",
                    label: "Trading Ads",
                    desc: "Community board",
                  },
                  {
                    id: "home",
                    label: "Home",
                    desc: "Update logs",
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic("light");
                      setBootChannel(opt.id as BootChannel);
                    }}
                    className={`p-3 rounded-[6px] border text-left flex flex-col gap-0.5 cursor-pointer transition-colors ${
                      bootChannel === opt.id
                        ? "bg-popover border-primary"
                        : "bg-popover/40 border-border hover:bg-popover"
                    }`}
                  >
                    <span className="text-[12.5px] text-foreground">
                      {opt.label}
                    </span>
                    <span className="text-[11px] text-muted-foreground truncate">
                      {opt.desc}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isProfileLoading = Boolean(
    targetId ? isLoading || isAuthLoading : isAuthLoading
  );

  if (isProfileLoading || showProfileSkeleton) {
    return <ProfileChannelSkeleton compact={globalCompactMode} />;
  }

  if (!profileData) {
    return (
      <div className="flex-1 w-full h-full font-sans overflow-y-auto custom-scrollbar p-6 md:p-10 bg-canvas-diagonal flex flex-col items-center justify-center">
        <ErrorState
          title="Trader Profile Not Found"
          description="We couldn't locate this user's profile. Check the link or return to the trading board."
          onRetry={() => {
            if (targetId) {
              setIsLoading(true);
              fetchProfile(targetId, true).then((data) => {
                if (data) setProfileData(data);
                setIsLoading(false);
              });
            }
          }}
          secondaryAction={{
            label: "Back to Trading Ads",
            onClick: () => {
              window.document.dispatchEvent(
                new CustomEvent("navigate", { detail: "trading-ads" })
              );
            },
          }}
          className="max-w-md w-full"
        />
      </div>
    );
  }

  const safeRep = profileData.global_rep ?? 0;
  const repRank = getReputationRank(safeRep);
  const accentColor = profileData.accent_color || "#7289da";
  const stanceCfg =
    TRADING_STANCES.find(
      (s) => s.id === (profileData.trading_stance || "open")
    ) || TRADING_STANCES[0];

  const privateAdSet = new Set(profileData.private_ad_ids || []);
  const nowMs = Date.now();

  const liveAdsCount = userAdHistory.filter(
    (a) => new Date(a.expires_at).getTime() > nowMs
  ).length;
  const expiredAdsCount = userAdHistory.filter(
    (a) => new Date(a.expires_at).getTime() <= nowMs
  ).length;
  const privateAdsCount = userAdHistory.filter((a) =>
    privateAdSet.has(a.id)
  ).length;

  const filteredAdHistory = userAdHistory.filter((ad) => {
    const isLive = new Date(ad.expires_at).getTime() > nowMs;
    const isPriv = privateAdSet.has(ad.id);
    if (adFilter === "live") return isLive;
    if (adFilter === "expired") return !isLive;
    if (adFilter === "private") return isPriv;
    return true;
  });

  const totalVaultValue = activeVaultItems.reduce((acc, i) => {
    const m = ALL_UNITS.find((u) => u.id === i.unit_id);
    return acc + (m ? getUnitConservativeValue(m) * i.quantity : 0);
  }, 0);

  const totalWishlistValue = activeWishlistItems.reduce((acc, i) => {
    const m = ALL_UNITS.find((u) => u.id === i.unit_id);
    return acc + (m ? getUnitConservativeValue(m) : 0);
  }, 0);

  const repProgressPct =
    safeRep >= 1000
      ? 100
      : Math.max(
          0,
          Math.min(
            100,
            ((safeRep - repRank.min) /
              Math.max(1, repRank.next - repRank.min)) *
              100
          )
        );

  const liveStatus = effectiveStatus;
  const statusDotColor = STATUS_COLORS[liveStatus];

  const isAdHistoryVisibleToVisitor =
    isOwner || (profileData.ad_history_public ?? true);
  const isWishlistVisibleToVisitor =
    isOwner || (profileData.wishlist_public ?? true);

  const safeDisplayName = resolveSafeUsername(profileData.username, {
    joinNumber,
    discordId: profileData.discord_id,
    userId: profileData.id,
  });

  return (
    <div className="flex-1 w-full h-full font-sans relative overflow-y-auto custom-scrollbar pb-16 z-10 bg-canvas-diagonal">
      {isInspectingOtherUser && (
        <ViewingUserBar
          targetUserId={targetId!}
          targetUsername={safeDisplayName}
          activeTab="profile"
          returnChannel={returnChannel}
          onSwitchTab={(tab) => {
            if (tab === "vault") {
              handleInspectVault();
            }
          }}
          onClose={handleCloseProfile}
        />
      )}

      <div className="w-full relative shrink-0 border-b border-border-strong bg-card">
        <div
          className={`w-full relative z-0 overflow-hidden border-b border-border-strong transition-[height] duration-200 ease-out ${
            globalCompactMode
              ? "h-[104px] md:h-[124px]"
              : "h-[144px] md:h-[176px]"
          }`}
          style={{
            ...getBannerCssStyle(
              profileData.banner_color,
              accentColor,
              profileData.banner_style || "gradient",
              profileData.banner_image_url
            ),
            contain: "paint",
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent pointer-events-none" />
        </div>

        {/* Outer wrapper MUST stay overflow-visible so avatar & nameplate break cleanly across the banner edge! */}
        <div className="relative z-20">
          {/* Clipped background layer holding halftone, BrandLogo watermark, and ghost rank */}
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-0 overflow-hidden bg-background/90 p-halftone"
          >
            <div className="hidden sm:block absolute -right-12 -top-10 opacity-[0.06] -rotate-12 text-foreground">
              <BrandLogo className="w-56 h-56" />
            </div>
            {typeof joinNumber === "number" && (
              <span className="hidden md:block absolute right-52 -bottom-7 font-mono text-[108px] font-black italic leading-none p-ghost-num opacity-28">
                #{joinNumber}
              </span>
            )}
          </div>

          <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 pb-5 relative z-30">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 -mt-12 md:-mt-14">
              <div className="flex flex-col sm:flex-row sm:items-end gap-4 sm:gap-5 min-w-0 flex-1">
                {/* Bold tilted cutout avatar floating over banner seam */}
                <div className="relative z-40 shrink-0 self-start sm:-rotate-[2.5deg] hover:rotate-0 transition-transform duration-200">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 translate-x-[5px] translate-y-[5px] bg-foreground/25 p-cut-sm"
                  />
                  <UserAvatar
                    avatarUrl={
                      isOwner && currentUser?.avatar_url
                        ? currentUser.avatar_url
                        : profileData.avatar_url
                    }
                    username={safeDisplayName}
                    discordId={profileData.discord_id}
                    className="relative w-[88px] h-[88px] md:w-[104px] md:h-[104px] p-cut-sm border-[3px] border-foreground bg-muted shadow-2xl"
                    alt={safeDisplayName}
                    priority={true}
                  />
                  <div
                    className="absolute -bottom-1 -right-1 w-4 h-4 rounded-[1px] rotate-45 border-[2.5px] border-background z-10"
                    style={{ backgroundColor: statusDotColor }}
                    title={`Status: ${liveStatus.toUpperCase()}`}
                  />
                </div>

              <div className="flex flex-col gap-2 min-w-0 flex-1 pb-0.5">
                <div className="flex items-center gap-2 flex-wrap min-w-0">
                  <h1 className="text-[22px] sm:text-[28px] font-black italic uppercase tracking-tight text-foreground game-text-outline leading-tight truncate">
                    {safeDisplayName}
                  </h1>

                  {typeof joinNumber === "number" && (
                    <span
                      className="game-skew inline-flex items-center text-[10px] font-mono font-bold px-2 py-0.5 rounded-[2px] bg-[#475569] text-white shrink-0 select-none shadow-xs"
                      title={`User #${joinNumber}`}
                    >
                      <span className="game-unskew game-text-outline">#{joinNumber}</span>
                    </span>
                  )}

                  {targetId && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic("light");
                        navigator.clipboard.writeText(targetId);
                        useToastStore
                          .getState()
                          .addToast(`User ID copied: ${targetId}`, "info");
                      }}
                      className="game-skew inline-flex items-center text-[10px] font-mono font-bold px-2 py-0.5 rounded-[2px] bg-popover hover:bg-muted text-muted-foreground hover:text-foreground border border-border shrink-0 cursor-pointer transition-colors active:scale-95"
                      title={`Copy User ID: ${targetId}`}
                    >
                      <span className="game-unskew flex items-center gap-1">
                        <IconCopy className="w-3 h-3" />
                        <span>ID</span>
                      </span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                  {(() => {
                    const earlyRole = getEarlyUserRole(
                      joinNumber ?? profileData.join_number
                    );
                    if (!earlyRole) return null;
                    return (
                      <span
                        className="game-skew game-sheen inline-flex items-center px-2.5 py-0.5 rounded-[2px] text-[10.5px] font-bold shrink-0 select-none shadow-xs"
                        style={{
                          backgroundColor: earlyRole.bg,
                          color: "#ffffff",
                          border: `1px solid ${earlyRole.border}`,
                        }}
                        title={earlyRole.tooltip}
                      >
                        <span className="game-unskew flex items-center gap-1.5 game-text-outline">
                          {earlyRole.label}
                        </span>
                      </span>
                    );
                  })()}

                  <span
                    className="game-skew game-sheen inline-flex items-center px-2.5 py-0.5 rounded-[2px] text-[10.5px] font-bold shadow-xs select-none"
                    style={{
                      backgroundColor: repRank.bg,
                      color: "#ffffff",
                      border: `1px solid ${repRank.border}`,
                    }}
                  >
                    <span className="game-unskew flex items-center gap-1 game-text-outline">
                      {repRank.label} ({safeRep > 0 ? `+${safeRep}` : safeRep})
                    </span>
                  </span>

                  <span
                    className="game-skew inline-flex items-center px-2.5 py-0.5 rounded-[2px] text-[10.5px] font-bold shadow-xs select-none"
                    style={{
                      backgroundColor: stanceCfg.bg,
                      color: "#ffffff",
                      border: `1px solid ${stanceCfg.border}`,
                    }}
                  >
                    <span className="game-unskew flex items-center gap-1.5 game-text-outline">
                      {stanceCfg.label}
                    </span>
                  </span>

                  <ProfileViewCount
                    profile={profileData}
                    isOwner={isOwner}
                  />
                </div>

                {isOwner && (
                  <div className="flex items-center gap-1 flex-wrap pt-0.5">
                    {PRESENCE_OPTIONS.map((p) => {
                      const active = ownerStatusPreference === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            triggerHaptic("light");
                            updateStatus(p.id);
                            setProfileData((prev) =>
                              prev ? { ...prev, status: p.id } : null
                            );
                          }}
                          className={`p-skew inline-flex items-center px-2.5 py-0.5 text-[9.5px] font-mono font-black uppercase tracking-wider transition-colors cursor-pointer border ${
                            active
                              ? "bg-card border-foreground text-foreground"
                              : "bg-transparent border-transparent text-muted-foreground hover:text-foreground hover:bg-card/60"
                          }`}
                        >
                          <span className="p-unskew flex items-center gap-1.5 leading-none">
                            <span
                              className="w-1.5 h-1.5 rotate-45 shrink-0"
                              style={{ backgroundColor: p.color }}
                            />
                            {p.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 px-1 sm:px-0">
              <button
                type="button"
                onClick={handleCopyProfileLink}
                className="p-skew p-hard-press game-sheen px-3.5 py-2 bg-background hover:bg-muted border border-border-strong hover:border-foreground text-foreground text-[11px] font-black italic uppercase tracking-wider flex items-center cursor-pointer focus-visible:outline-none"
              >
                <span className="p-unskew flex items-center gap-1.5">
                  {copiedProfileLink ? (
                    <>
                      <IconCheck className="w-3.5 h-3.5 text-success" />
                      <span className="text-success">Copied</span>
                    </>
                  ) : (
                    <>
                      <IconShare className="w-3.5 h-3.5 text-muted-foreground" />
                      <span>Share</span>
                    </>
                  )}
                </span>
              </button>

              {isOwner ? (
                <button
                  type="button"
                  onClick={openEditModal}
                  className="p-skew p-hard-press p-hard-shadow-sm game-sheen px-4 py-2 bg-foreground text-background border border-foreground text-[11px] font-black italic uppercase tracking-wider flex items-center cursor-pointer focus-visible:outline-none"
                >
                  <span className="p-unskew flex items-center gap-1.5">
                    <IconEdit className="w-3.5 h-3.5" />
                    <span>Customize</span>
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleContact}
                  className="p-skew p-hard-press p-hard-shadow-sm game-sheen px-4 py-2 bg-foreground text-background border border-foreground text-[11px] font-black italic uppercase tracking-wider flex items-center cursor-pointer focus-visible:outline-none"
                >
                  <span className="p-unskew flex items-center gap-1.5">
                    <GiChatBubble className="w-4 h-4" />
                    <span>Message</span>
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 pt-7 pb-14 flex flex-col gap-6 relative">
      {/* Subtle ambient BrandLogo star watermark anchoring bottom-right of canvas */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none fixed right-[-120px] bottom-[-120px] opacity-[0.035] -rotate-12 text-foreground z-0"
        >
          <BrandLogo className="w-[480px] h-[480px]" />
        </div>

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-7 items-start">
          <aside className="flex flex-col gap-4 lg:sticky lg:top-6">
            <div className="relative p-cut-sm bg-card p-halftone border border-border-strong p-5 flex flex-col gap-4 p-hard-shadow md:-rotate-[0.9deg] p-zine-hover overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none select-none absolute -right-10 -bottom-10 opacity-[0.05] -rotate-12 text-foreground z-0"
              >
                <BrandLogo className="w-44 h-44" />
              </div>

              <div className="relative z-10 grid grid-cols-2 gap-px bg-border-strong border border-border-strong overflow-hidden">
                <div className="bg-background/90 p-2.5 flex flex-col gap-0.5">
                  <span className="font-mono text-[9px] font-black uppercase tracking-[0.16em] text-muted-foreground">
                    Vault Value
                  </span>
                  <span className="text-[15.5px] font-mono font-black italic text-foreground truncate tabular-nums">
                    {totalVaultValue.toLocaleString()}
                  </span>
                  <span className="text-[10px] text-muted-foreground font-mono tabular-nums">
                    {activeVaultItems.reduce((a, b) => a + b.quantity, 0)} units
                  </span>
                </div>

                <div className="bg-background/90 p-2.5 flex flex-col gap-0.5">
                  <span className="font-mono text-[9px] font-black uppercase tracking-[0.16em] text-muted-foreground">
                    Ads
                  </span>
                  <span className="text-[15.5px] font-mono font-black italic text-foreground tabular-nums">
                    {isAdHistoryVisibleToVisitor ? userAdHistory.length : "Private"}
                  </span>
                  <span className="text-[10px] text-emerald-500 font-mono font-bold tabular-nums">
                    {isAdHistoryVisibleToVisitor ? `${liveAdsCount} live` : "Hidden"}
                  </span>
                </div>

                <div className="bg-background/90 p-2.5 flex flex-col gap-0.5">
                  <span className="font-mono text-[9px] font-black uppercase tracking-[0.16em] text-muted-foreground">
                    Wishlist
                  </span>
                  <span className="text-[15.5px] font-mono font-black italic text-foreground truncate tabular-nums">
                    {isWishlistVisibleToVisitor ? activeWishlistItems.length : "Private"}
                  </span>
                  <span className="text-[10px] text-muted-foreground font-mono truncate tabular-nums">
                    {isWishlistVisibleToVisitor
                      ? `${totalWishlistValue.toLocaleString()} val`
                      : "Hidden"}
                  </span>
                </div>

                <div className="bg-background/90 p-2.5 flex flex-col gap-0.5">
                  <span className="font-mono text-[9px] font-black uppercase tracking-[0.16em] text-muted-foreground">
                    Joined
                  </span>
                  <span className="text-[14.5px] font-mono font-black italic text-foreground">
                    {new Date(profileData.created_at).toLocaleDateString(undefined, {
                      year: "numeric",
                      month: "short",
                    })}
                  </span>
                  {typeof joinNumber === "number" && (
                    <span className="text-[10px] font-mono text-muted-foreground tabular-nums">
                      #{joinNumber}
                    </span>
                  )}
                </div>
              </div>

              <div className="relative z-10 flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold uppercase tracking-wider text-muted-foreground">
                    Reputation
                  </span>
                  <span className="font-mono font-bold" style={{ color: repRank.color }}>
                    {repRank.label} ({safeRep}/{repRank.next})
                  </span>
                </div>
                <div className="w-full h-2 -skew-x-12 bg-popover overflow-hidden">
                  <div
                    className="h-full transition-[width] duration-300"
                    style={{
                      width: `${repProgressPct}%`,
                      backgroundColor: repRank.color,
                    }}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1 pt-2 border-t-2 border-border/60">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">
                  Bio
                </span>
                {profileData.bio ? (
                  <p className="text-[13px] text-foreground leading-relaxed whitespace-pre-wrap break-words">
                    {profileData.bio}
                  </p>
                ) : (
                  <p className="text-[12.5px] text-muted-foreground italic">
                    No bio yet.
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-2 pt-2 border-t-2 border-border/60">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">
                  Accounts
                </span>

                {!profileData.hide_discord_id || isOwner ? (
                  <div className="flex items-center justify-between gap-2 py-1 min-w-0 overflow-hidden">
                    <div className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                      <span className="text-[11.5px] text-muted-foreground">
                        Discord
                      </span>
                      {profileData.hide_discord_id && isOwner && (
                        <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded-[2px] bg-[#d97706] text-white leading-none font-mono">
                          Hidden
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyDiscordId}
                      className="flex items-center gap-1.5 text-[11.5px] font-mono text-foreground hover:text-primary transition-colors cursor-pointer min-w-0 overflow-hidden"
                      title={`Copy Discord ID (${profileData.discord_id})`}
                    >
                      <span className="truncate">
                        {profileData.discord_id}
                      </span>
                      {copiedDiscordId ? (
                        <IconCheck className="w-3.5 h-3.5 text-[#23a559] shrink-0" />
                      ) : (
                        <IconCopy className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                      )}
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 py-1 text-[11.5px] text-muted-foreground whitespace-nowrap">
                    <span>Discord</span>
                    <span className="flex items-center gap-1">
                      <IconLock locked className="w-3 h-3" /> Private
                    </span>
                  </div>
                )}

                {profileData.roblox_username && (
                  <div className="flex items-center justify-between gap-2 py-1 min-w-0 overflow-hidden">
                    <span className="text-[11.5px] text-muted-foreground flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                      <GiGamepad className="w-3.5 h-3.5 text-primary shrink-0" />
                      Roblox
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyRoblox}
                      className="flex items-center gap-1.5 text-[12px] font-mono text-foreground hover:text-primary transition-colors cursor-pointer min-w-0 overflow-hidden"
                      title={`Copy Roblox Username (${profileData.roblox_username})`}
                    >
                      <span className="truncate">
                        {profileData.roblox_username}
                      </span>
                      {copiedRoblox ? (
                        <IconCheck className="w-3.5 h-3.5 text-[#23a559] shrink-0" />
                      ) : (
                        <IconCopy className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                      )}
                    </button>
                  </div>
                )}
              </div>

              {((profileData.role_details &&
                profileData.role_details.length > 0) ||
                (profileData.role && profileData.role !== "user")) && (
                <div className="flex flex-col gap-2 pt-2 border-t-2 border-border/60">
                  <span className="text-[10.5px] font-bold text-muted-foreground uppercase tracking-wider">
                    Roles ({profileData.role_details?.length || 1})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {profileData.role_details &&
                    profileData.role_details.length > 0 ? (
                      profileData.role_details.map((r) => (
                        <DiscordRolePill
                          key={r.name}
                          name={r.name}
                          label={r.label}
                          color={r.color}
                          size="sm"
                        />
                      ))
                    ) : (
                      <DiscordRolePill name={profileData.role} size="sm" />
                    )}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleInspectVault}
                className="p-skew p-hard-press p-hard-shadow-sm game-sheen w-full py-2.5 px-4 bg-foreground text-background text-[11.5px] font-black italic uppercase tracking-wider flex items-center justify-between border border-foreground cursor-pointer group focus-visible:outline-none"
              >
                <span className="p-unskew flex items-center gap-2">
                  <GiChest className="w-4 h-4" />
                  <span>
                    {isOwner ? "Open Vault" : "View Vault"}
                  </span>
                </span>
                <IconArrowRight className="p-unskew w-4 h-4 group-hover:translate-x-0.5 transition-transform duration-150" />
              </button>
            </div>
          </aside>

          <div className="flex-1 flex flex-col min-w-0 gap-5">
            <div
              className="flex items-center gap-2.5 overflow-x-auto hide-scrollbar shrink-0 py-2 px-1.5"
              role="tablist"
              aria-label="Profile sections"
            >
              {(
                [
                  {
                    id: "board",
                    label: "Ads",
                    icon: <GiMegaphone className="w-3.5 h-3.5" />,
                    count: isAdHistoryVisibleToVisitor ? userAdHistory.length : null,
                  },
                  {
                    id: "wishlist",
                    label: "Wishlist",
                    icon: <GiSpikedHalo className="w-3.5 h-3.5" />,
                    count: isWishlistVisibleToVisitor ? activeWishlistItems.length : null,
                  },
                  {
                    id: "journal",
                    label: "Journal",
                    icon: <GiTrophyCup className="w-3.5 h-3.5" />,
                    count: isOwner ? tradeJournal.length : null,
                  },
                  ...(isOwner
                    ? [
                        {
                          id: "settings" as const,
                          label: "Settings",
                          icon: <IconSliders className="w-3.5 h-3.5" />,
                          count: null,
                        },
                      ]
                    : []),
                ] as const
              ).map((tab, tIdx) => {
                const active = activeTab === tab.id;
                const tilt =
                  tIdx % 2 === 0
                    ? "md:-rotate-[1.6deg] md:translate-y-0"
                    : "md:rotate-[1.3deg] md:translate-y-0.5";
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
                    className={`relative p-skew shrink-0 px-4 py-2 text-[11.5px] font-black italic uppercase tracking-wider flex items-center cursor-pointer focus-visible:outline-none border transition-[transform,color,border-color,box-shadow] duration-150 ${
                      active
                        ? "text-background border-foreground p-hard-shadow-sm md:-rotate-[1.4deg] md:-translate-y-0.5 scale-[1.03] z-20"
                        : `${tilt} bg-card text-muted-foreground hover:text-foreground hover:border-foreground hover:rotate-0 hover:-translate-y-0.5 border-border-strong`
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="profile-tab-plate"
                        transition={{ type: "spring", stiffness: 520, damping: 34 }}
                        className="absolute inset-0 bg-foreground"
                      />
                    )}
                    <span className="p-unskew relative z-10 flex items-center gap-2 whitespace-nowrap leading-none">
                      {tab.icon}
                      <span>{tab.label}</span>
                      {tab.count !== null && (
                        <span
                          className={`px-1.5 py-0.5 text-[9.5px] font-mono not-italic leading-none tabular-nums ${
                            active
                              ? "bg-background/20 text-background"
                              : "bg-background border border-border text-muted-foreground"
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

            {activeTab === "board" && (
              <div className="flex flex-col gap-4 animate-fade-in">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 flex-wrap px-0.5">
                    {(
                      [
                        {
                          id: "all",
                          label: "All",
                          count: userAdHistory.length,
                        },
                        { id: "live", label: "Live", count: liveAdsCount },
                        {
                          id: "expired",
                          label: "Expired",
                          count: expiredAdsCount,
                        },
                        ...(isOwner
                          ? [
                              {
                                id: "private",
                                label: "Private",
                                count: privateAdsCount,
                              },
                            ]
                          : []),
                      ] as const
                    ).map((f) => {
                      const active = adFilter === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            triggerHaptic("light");
                            setAdFilter(
                              f.id as "all" | "live" | "expired" | "private"
                            );
                          }}
                          className={`p-skew p-hard-press px-3 py-1.5 text-[10.5px] font-black italic uppercase tracking-wider flex items-center cursor-pointer border ${
                            active
                              ? "bg-foreground text-background border-foreground"
                              : "bg-card text-muted-foreground hover:text-foreground hover:border-foreground border-border-strong"
                          }`}
                        >
                          <span className="p-unskew flex items-center gap-1.5">
                            <span>{f.label}</span>
                            <span className="font-mono text-[10px] opacity-80 tabular-nums">
                              {f.count}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {isOwner && (
                    <button
                      type="button"
                      onClick={() =>
                        handleToggleProfilePrivacy("ad_history_public")
                      }
                      className="p-skew p-hard-press px-3 py-1.5 text-[10.5px] font-mono font-bold uppercase tracking-wider flex items-center cursor-pointer shrink-0 bg-card border border-border-strong hover:border-foreground text-foreground"
                      title="Control whether visitors can view your Ad History"
                    >
                      <span className="p-unskew flex items-center gap-1.5">
                        <span
                          className={`w-1.5 h-1.5 rotate-45 shrink-0 ${
                            profileData.ad_history_public ?? true
                              ? "bg-success"
                              : "bg-warning"
                          }`}
                        />
                        {profileData.ad_history_public ?? true ? (
                          <GiWorld className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <GiPadlock className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>
                          {profileData.ad_history_public ?? true
                            ? "History: Public"
                            : "History: Private"}
                        </span>
                      </span>
                    </button>
                  )}
                </div>

                {!isAdHistoryVisibleToVisitor ? (
                  <div className="bg-card border border-dashed border-border-strong p-cut-sm p-halftone p-12 text-center flex flex-col items-center justify-center gap-2 min-h-[260px]">
                    <div className="p-skew w-10 h-10 bg-background border border-border-strong flex items-center justify-center text-muted-foreground mb-1">
                      <IconLock locked className="w-4 h-4 p-unskew" />
                    </div>
                    <h3 className="text-[15px] font-black italic uppercase text-foreground">
                      Ad History is Private
                    </h3>
                    <p className="text-[12.5px] font-mono text-muted-foreground max-w-sm">
                      {profileData.username} has chosen to keep their trading ad history private.
                    </p>
                  </div>
                ) : showHistorySkeleton ? (
                  <AdHistorySkeletonList count={2} />
                ) : filteredAdHistory.length === 0 ? (
                  <div className="bg-card border border-dashed border-border-strong p-cut-sm p-halftone p-12 text-center flex flex-col items-center justify-center gap-2 min-h-[260px]">
                    <GiMegaphone className="w-9 h-9 text-muted-foreground/50" />
                    <h3 className="text-[15px] font-black italic uppercase text-foreground">
                      No Trade Ads Found
                    </h3>
                    <p className="text-[12.5px] font-mono text-muted-foreground max-w-sm">
                      {adFilter === "all"
                        ? "No trade listings have been posted yet."
                        : `No ${adFilter} trade ads in history.`}
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-4 px-0.5">
                    {filteredAdHistory.map((ad, adIdx) => {
                      const remaining = formatRemainingTime(ad.expires_at);
                      const isLive = remaining !== null;
                      const isPrivateAd = privateAdSet.has(ad.id);

                      const isTakingOffers =
                        ad.ad_type === "lf_offers" ||
                        (ad.ad_type === "standard" &&
                          ad.get_items.length === 0);
                      const isInventory = ad.ad_type === "inventory";

                      let typeLabel = "Specific Trade";
                      let typeDot = "bg-foreground";
                      if (isInventory) {
                        typeLabel = "Vault Showcase";
                        typeDot = "bg-purple-400";
                      } else if (isTakingOffers) {
                        typeLabel = "Taking Offers";
                        typeDot = "bg-amber-400";
                      }
                      const tilt =
                        adIdx % 2 === 0
                          ? "md:-rotate-[0.28deg]"
                          : "md:rotate-[0.28deg]";

                      const totalGiveVal = ad.give_items.reduce((acc, i) => {
                        const m = ALL_UNITS.find((u) => u.id === i.id);
                        const liveVal = m
                          ? getUnitConservativeValue(m)
                          : i.value;
                        return acc + liveVal * i.qty;
                      }, 0);

                      const totalGetVal = ad.get_items.reduce((acc, i) => {
                        const m = ALL_UNITS.find((u) => u.id === i.id);
                        const liveVal = m
                          ? getUnitConservativeValue(m)
                          : i.value;
                        return acc + liveVal * i.qty;
                      }, 0);

                      return (
                        <div
                          key={ad.id}
                          className={`relative p-cut-sm bg-card border overflow-hidden p-hard-shadow-sm flex flex-col p-zine-hover ${tilt} ${
                            isLive
                              ? "border-border-strong"
                              : "border-border/80 opacity-95"
                          }`}
                        >
                          {/* Subtle giant ghost ad index number in background */}
                          <span
                            aria-hidden="true"
                            className="pointer-events-none select-none hidden sm:block absolute right-3 bottom-[-10px] font-mono text-[64px] font-black italic leading-none p-ghost-num opacity-18 z-0"
                          >
                            {String(adIdx + 1).padStart(2, "0")}
                          </span>

                          {/* Clean Single-Row Header on Desktop (metadata left, quiet actions right) */}
                          <div className="relative z-10 flex flex-wrap xl:flex-nowrap items-center justify-between gap-2.5 px-4 py-2.5 bg-background p-halftone border-b border-border-strong">
                            <div className="flex items-center gap-2 min-w-0 flex-wrap">
                              {isLive ? (
                                <span className="p-skew inline-flex items-center px-2 py-0.5 bg-card border border-border-strong text-foreground text-[9.5px] font-mono font-black uppercase tracking-wider shrink-0">
                                  <span className="p-unskew flex items-center gap-1.5 leading-none">
                                    <span className="w-1.5 h-1.5 rotate-45 bg-emerald-500" />
                                    {remaining}
                                  </span>
                                </span>
                              ) : (
                                <span className="p-skew inline-flex items-center px-2 py-0.5 bg-card border border-border text-muted-foreground text-[9.5px] font-mono font-black uppercase tracking-wider shrink-0">
                                  <span className="p-unskew leading-none">
                                    EXP · {formatTimeAgo(ad.created_at)}
                                  </span>
                                </span>
                              )}

                              <span className="p-skew text-[9.5px] font-mono font-black uppercase tracking-wider px-2 py-0.5 bg-card border border-border-strong text-foreground shrink-0">
                                <span className="p-unskew flex items-center gap-1.5 leading-none">
                                  <span className={`w-1.5 h-1.5 rotate-45 ${typeDot}`} />
                                  {typeLabel}
                                </span>
                              </span>

                              <span className="text-[11px] font-mono text-muted-foreground tabular-nums truncate">
                                <strong className="text-foreground">
                                  {totalGiveVal.toLocaleString()}
                                </strong>
                                {totalGetVal > 0 && (
                                  <>
                                    {" "}→{" "}
                                    <strong className="text-foreground">
                                      {totalGetVal.toLocaleString()}
                                    </strong>
                                  </>
                                )}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0 px-0.5">
                              <button
                                type="button"
                                onClick={() =>
                                  handleLoadAdIntoCalculator(ad)
                                }
                                className="p-skew p-hard-press px-2 py-1 bg-card hover:bg-popover border border-border-strong hover:border-foreground text-muted-foreground hover:text-foreground text-[9.5px] font-black uppercase tracking-wider cursor-pointer shrink-0"
                                title="Load these units into the Trade Analyzer"
                              >
                                <span className="p-unskew flex items-center gap-1 leading-none">
                                  <GiAbacus className="w-3 h-3 shrink-0" />
                                  <span>Calc</span>
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  triggerHaptic("light");
                                  void openAdContext(
                                    ad.id,
                                    currentUser?.id
                                  );
                                }}
                                className="p-skew p-hard-press px-2.5 py-1 bg-card hover:bg-foreground hover:text-background border border-foreground/75 hover:border-foreground text-foreground text-[9.5px] font-black uppercase tracking-wider cursor-pointer shrink-0"
                                title="View discussion, comments, and trade analytics for this listing"
                              >
                                <span className="p-unskew flex items-center gap-1 leading-none">
                                  <GiChatBubble className="w-3 h-3 shrink-0" />
                                  <span>Discuss</span>
                                </span>
                              </button>

                              {isOwner && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleToggleSingleAdPrivacy(ad.id)
                                    }
                                    className="p-skew p-hard-press px-2 py-1 bg-card hover:bg-popover border border-border-strong hover:border-foreground text-foreground text-[9.5px] font-black uppercase tracking-wider cursor-pointer shrink-0"
                                    title={
                                      isPrivateAd
                                        ? "Hidden from visitors. Click to make Public."
                                        : "Visible to visitors. Click to make Private."
                                    }
                                  >
                                    <span className="p-unskew flex items-center gap-1 leading-none">
                                      <span
                                        className={`w-1.5 h-1.5 rotate-45 ${
                                          isPrivateAd ? "bg-amber-400" : "bg-emerald-500"
                                        }`}
                                      />
                                      <span className="hidden sm:inline">
                                        {isPrivateAd ? "Priv" : "Pub"}
                                      </span>
                                    </span>
                                  </button>

                                  {!isLive && (
                                    <AsyncButton
                                      type="button"
                                      size="sm"
                                      variant="default"
                                      preserveTransform
                                      isLoading={repostingAdId === ad.id}
                                      onClick={() => handleRepostAd(ad)}
                                      className="p-skew p-hard-press px-2 py-1 h-auto bg-card hover:bg-foreground hover:text-background border border-border-strong hover:border-foreground text-foreground font-black uppercase text-[9.5px] tracking-wider shrink-0 cursor-pointer"
                                      title="Repost this trade to the live Trading Board for 24 hours"
                                    >
                                      <span className="p-unskew flex items-center gap-1 leading-none">
                                        <GiCycle className="w-3 h-3 shrink-0" />
                                        <span>Repost</span>
                                      </span>
                                    </AsyncButton>
                                  )}

                                  {confirmDeleteAdId === ad.id ? (
                                    <div className="p-skew inline-flex items-center gap-1 bg-[#b91c1c] border border-[#f87171]/60 px-2 py-1 text-white shrink-0">
                                      <AsyncButton
                                        type="button"
                                        size="sm"
                                        variant="destructive"
                                        preserveTransform
                                        isLoading={deletingAdId === ad.id}
                                        onClick={() =>
                                          handleDeleteAdFromHistory(ad.id)
                                        }
                                        className="h-auto p-0 text-[9.5px] font-black uppercase text-white leading-none border-transparent bg-transparent hover:underline"
                                      >
                                        <span className="p-unskew block">Del</span>
                                      </AsyncButton>
                                      <span className="text-white/60 p-unskew text-[9.5px]">/</span>
                                      <button
                                        type="button"
                                        disabled={deletingAdId === ad.id}
                                        onClick={() =>
                                          setConfirmDeleteAdId(null)
                                        }
                                        className="text-[9.5px] font-black uppercase text-white/90 hover:underline px-0.5 cursor-pointer leading-none disabled:opacity-50"
                                      >
                                        <span className="p-unskew block">No</span>
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setConfirmDeleteAdId(ad.id)
                                      }
                                      className="p-skew w-7 h-[22px] inline-flex items-center justify-center bg-card hover:bg-[#b91c1c] border border-border-strong hover:border-[#f87171]/60 text-muted-foreground hover:text-white transition-colors cursor-pointer shrink-0"
                                      title="Delete ad permanently"
                                      aria-label="Delete ad"
                                    >
                                      <GiTrashCan className="w-3 h-3 p-unskew shrink-0" />
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </div>

                          <div className="relative z-10 p-4 flex flex-col gap-3.5">
                            {ad.note && (
                              <div className="px-3 py-1.5 text-[12.5px] text-foreground/90 bg-background/70 border border-border-strong rounded-[2px] italic">
                                &ldquo;{ad.note}&rdquo;
                              </div>
                            )}

                            {isInventory ? (
                              <AdItemGrid
                                items={ad.give_items}
                                ALL_UNITS={ALL_UNITS}
                                label="Showcase Units"
                                labelColor="var(--muted-foreground)"
                                onInspectUnit={(uid) =>
                                  openHistoryModal(uid, "value")
                                }
                              />
                            ) : isTakingOffers ? (
                              <AdItemGrid
                                items={ad.give_items}
                                ALL_UNITS={ALL_UNITS}
                                label="Offering"
                                labelColor="var(--warning)"
                                onInspectUnit={(uid) =>
                                  openHistoryModal(uid, "value")
                                }
                              />
                            ) : (
                              <div className="grid grid-cols-1 xl:grid-cols-[1fr_auto_1fr] gap-4 items-start">
                                <AdItemGrid
                                  items={ad.give_items}
                                  ALL_UNITS={ALL_UNITS}
                                  label="Offering"
                                  labelColor="var(--warning)"
                                  onInspectUnit={(uid) =>
                                    openHistoryModal(uid, "value")
                                  }
                                />
                                <div className="hidden xl:flex items-center justify-center self-center">
                                  <span className="game-diamond w-7 h-7 bg-foreground text-background flex items-center justify-center text-[9.5px] font-black italic shadow-sm">
                                    <span className="game-undiamond leading-none">VS</span>
                                  </span>
                                </div>
                                <AdItemGrid
                                  items={ad.get_items}
                                  ALL_UNITS={ALL_UNITS}
                                  label="Requesting"
                                  labelColor="var(--foreground)"
                                  onInspectUnit={(uid) =>
                                    openHistoryModal(uid, "value")
                                  }
                                />
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {activeTab === "wishlist" && (
              <div className="flex flex-col gap-4 animate-fade-in">
                <div className="bg-card border border-border-strong p-cut-sm p-halftone p-4 flex flex-col gap-3 p-hard-shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-col gap-0.5">
                      <div className="flex items-center gap-2 font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                        <span className="w-1.5 h-1.5 rotate-45 bg-foreground shrink-0" />
                        <span>Wishlist</span>
                      </div>
                      <h3 className="text-[17px] font-black italic uppercase tracking-tight text-foreground leading-none">
                        Target Wishlist
                      </h3>
                      <span className="text-[11px] font-mono text-muted-foreground tabular-nums mt-0.5">
                        {isWishlistVisibleToVisitor
                          ? `${activeWishlistItems.length} units / ${totalWishlistValue.toLocaleString()} val`
                          : "Wishlist hidden from visitors"}
                      </span>
                    </div>

                    {isOwner && (
                      <button
                        type="button"
                        onClick={() =>
                          handleToggleProfilePrivacy("wishlist_public")
                        }
                        className="p-skew p-hard-press px-3 py-1.5 bg-card border border-border-strong hover:border-foreground text-foreground text-[10px] font-mono font-black uppercase tracking-wider flex items-center cursor-pointer"
                      >
                        <span className="p-unskew flex items-center gap-1.5 leading-none">
                          <span
                            className={`w-1.5 h-1.5 rotate-45 shrink-0 ${
                              profileData.wishlist_public ?? true
                                ? "bg-emerald-500"
                                : "bg-amber-400"
                            }`}
                          />
                          <IconLock
                            locked={!(profileData.wishlist_public ?? true)}
                          />
                          <span>
                            {profileData.wishlist_public ?? true
                              ? "Public"
                              : "Private"}
                          </span>
                        </span>
                      </button>
                    )}
                  </div>

                  {isOwner && currentUser && (
                    <div className="pt-2.5 border-t border-border-strong flex flex-col gap-2.5">
                      <div className="relative">
                        <input
                          id="profile-wishlist-search"
                          name="profile_wishlist_search"
                          type="text"
                          value={wishlistSearch}
                          onChange={(e) =>
                            setWishlistSearch(e.target.value)
                          }
                          placeholder="Search any unit to add to your Target Wishlist..."
                          className="w-full bg-background border border-border-strong rounded-[2px] px-3.5 py-2 font-mono text-[12px] text-foreground placeholder:text-muted-foreground outline-none focus:border-foreground transition-colors"
                        />
                        {wishlistSearch && (
                          <button
                            type="button"
                            onClick={() => setWishlistSearch("")}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1 cursor-pointer"
                            aria-label="Clear wishlist search"
                          >
                            <IconClose className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {wishlistSearchResults.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-0.5">
                          {wishlistSearchResults.map((unit) => (
                            <button
                              key={unit.id}
                              type="button"
                              onClick={() => {
                                triggerHaptic("medium");
                                toggleWishlist(currentUser.id, unit.id);
                                setWishlistSearch("");
                                useToastStore
                                  .getState()
                                  .addToast(
                                    `Added ${unit.name} to your Target Wishlist.`,
                                    "success"
                                  );
                              }}
                              className="flex items-center justify-between gap-2 p-2 rounded-[2px] bg-background hover:bg-popover border border-border-strong hover:border-foreground text-left transition-colors cursor-pointer"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <div className="w-8 h-8 rounded-[2px] bg-muted overflow-hidden shrink-0 relative border border-border-strong">
                                  <UnitAvatar
                                    unitId={unit.id}
                                    unitName={unit.name}
                                    imageUrl={unit.imageUrl}
                                    fallbackClassName="absolute inset-0 flex items-center justify-center text-white text-[10px]"
                                    imageClassName="absolute inset-0 w-full h-full object-cover"
                                  />
                                </div>
                                <div className="flex flex-col min-w-0">
                                  <span className="text-[11.5px] font-black italic uppercase text-foreground truncate">
                                    {unit.name}
                                  </span>
                                  <span className="text-[10px] font-mono text-muted-foreground tabular-nums">
                                    {unit.value === "owner"
                                      ? "O/C"
                                      : getUnitConservativeValue(
                                          unit
                                        ).toLocaleString()}
                                  </span>
                                </div>
                              </div>
                              <span className="p-skew text-[9.5px] font-mono font-black uppercase text-background px-2 py-0.5 bg-foreground border border-foreground shrink-0">
                                <span className="p-unskew block leading-none">+ Add</span>
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {!isWishlistVisibleToVisitor ? (
                  <div className="bg-card border border-dashed border-border-strong p-cut-sm p-halftone p-12 text-center flex flex-col items-center justify-center gap-2 min-h-[260px]">
                    <div className="p-skew w-10 h-10 bg-background border border-border-strong flex items-center justify-center text-muted-foreground mb-1">
                      <IconLock locked className="w-4 h-4 p-unskew" />
                    </div>
                    <h3 className="text-[15px] font-black italic uppercase text-foreground">
                      Target Wishlist is Private
                    </h3>
                    <p className="text-[12.5px] font-mono text-muted-foreground max-w-sm">
                      {profileData.username} has set their Target Wishlist to private.
                    </p>
                  </div>
                ) : showWishlistSkeleton &&
                  activeWishlistItems.length === 0 ? (
                  <WishlistGridSkeleton count={6} />
                ) : activeWishlistItems.length === 0 ? (
                  <div className="bg-card border border-dashed border-border-strong p-cut-sm p-halftone p-12 text-center flex flex-col items-center justify-center gap-2 min-h-[260px]">
                    <GiSpikedHalo className="w-9 h-9 text-muted-foreground/50" />
                    <h3 className="text-[15px] font-black italic uppercase text-foreground">
                      Empty Target Wishlist
                    </h3>
                    <p className="text-[12.5px] font-mono text-muted-foreground max-w-sm">
                      {isOwner
                        ? "Use the search bar above to add units you are hunting for."
                        : "This trader hasn't listed any target units yet."}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
                    {activeWishlistItems.map((item) => {
                      const master = ALL_UNITS.find(
                        (u) => u.id === item.unit_id
                      );
                      if (!master) return null;

                      const tierKey = getTier(master);
                      const tierColor =
                        TIER_CONFIG[tierKey]?.badgeColor ||
                        "var(--primary)";
                      const obtainability = getObtainability(master);
                      const cfg = master.status
                        ? GRID_STATUS_CFG[
                            master.status as keyof typeof GRID_STATUS_CFG
                          ]
                        : null;
                      const unitVal =
                        master.value === "owner"
                          ? "Owner's Choice"
                          : getUnitConservativeValue(
                              master
                            ).toLocaleString();

                      return (
                        <div
                          key={item.id}
                          className="group relative flex flex-col h-full bg-card game-chamfer border-2 transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-1 hover:shadow-[0_14px_28px_-10px_rgba(0,0,0,0.65)] overflow-hidden min-w-0"
                          style={{ borderColor: `${tierColor}55` }}
                        >
                          {/* Portrait Section */}
                          <div
                            onClick={() => openHistoryModal(master.id, "value")}
                            className="relative w-full overflow-hidden flex-shrink-0 bg-[#0b0c0e] cursor-pointer"
                            style={{ aspectRatio: "1/1", transform: "translateZ(0)" }}
                            title="Inspect Market History"
                          >
                            <UnitAvatar
                              unitId={master.id}
                              unitName={master.name}
                              imageUrl={master.imageUrl}
                              fallbackClassName="absolute inset-0 flex items-center justify-center text-white font-black text-4xl z-0"
                              imageClassName="absolute inset-0 w-full h-full object-cover z-10 bg-transparent group-hover:scale-105 transition-transform duration-300"
                            />

                            {/* Bottom vignette blending portrait into nameplate */}
                            <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-card via-card/75 to-transparent pointer-events-none z-20" />

                            {/* Top-right skewed Obtainability + Remove */}
                            <div className="absolute top-2 right-2 z-30 flex items-center gap-1.5">
                              <span className="game-skew inline-flex items-center px-2 py-1 rounded-[2px] bg-[#0a0a0a]/90 border border-white/15 text-white font-mono text-[9px] font-black uppercase tracking-wider leading-none shadow-sm select-none">
                                <span className="game-unskew flex items-center gap-1.5">
                                  <span
                                    className={`w-1.5 h-1.5 rotate-45 shrink-0 ${
                                      obtainability === "UNOB"
                                        ? "bg-[#ef4444]"
                                        : "bg-[#22c55e]"
                                    }`}
                                  />
                                  <span className="game-text-outline">
                                    {obtainability}
                                  </span>
                                </span>
                              </span>

                              {isOwner && currentUser && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    triggerHaptic("light");
                                    toggleWishlist(currentUser.id, master.id);
                                  }}
                                  className="rounded-[2px] bg-[#0a0a0a]/90 border border-white/15 hover:bg-[#b91c1c] hover:border-[#f87171]/60 text-white/80 hover:text-white p-1 transition-colors cursor-pointer shrink-0"
                                  title="Remove from Wishlist"
                                  aria-label={`Remove ${master.name} from wishlist`}
                                >
                                  <IconClose className="w-3 h-3" />
                                </button>
                              )}
                            </div>

                            {/* Overlaid Nameplate at portrait bottom edge */}
                            <div className="absolute inset-x-0 bottom-0 px-2.5 pb-2 z-30 pointer-events-none">
                              <h4 className="text-[13.5px] font-black italic uppercase tracking-tight leading-[1.12] text-white game-text-outline line-clamp-2">
                                {master.name}
                              </h4>
                              {master.subtitle && (
                                <p className="text-[10.5px] font-semibold truncate text-white/80 game-text-outline mt-0.5">
                                  {master.subtitle}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Lower Info Section */}
                          <div className="flex flex-col flex-1 px-2.5 pt-2 pb-2.5 gap-2 relative z-10 bg-card overflow-hidden">
                            <div
                              aria-hidden="true"
                              className="pointer-events-none select-none absolute -right-5 -bottom-5 opacity-[0.065] -rotate-12 z-0"
                              style={{ color: tierColor }}
                            >
                              <BrandLogo className="w-28 h-28" />
                            </div>

                            {cfg && (
                              <div className="relative z-10 flex items-center">
                                <span
                                  className="game-skew game-sheen inline-flex items-center px-2.5 py-0.5 rounded-[2px] font-mono font-bold tracking-wider uppercase text-[9.5px] select-none transition-transform duration-150 hover:scale-105"
                                  style={{
                                    backgroundColor: cfg.bg,
                                    border: `1px solid ${cfg.border}`,
                                    color: "#ffffff",
                                    boxShadow: `inset 0 1px 0 rgba(255,255,255,0.25), 0 2px 8px color-mix(in srgb, ${cfg.bg} 35%, transparent)`,
                                  }}
                                >
                                  <span className="game-unskew leading-none game-text-outline">
                                    {cfg.label}
                                  </span>
                                </span>
                              </div>
                            )}

                            <div className="relative z-10 mt-auto flex flex-col gap-2 pt-0.5 w-full">
                              <div
                                className="relative px-2.5 py-2 w-full min-w-0 cursor-pointer game-chamfer-sm border border-border/50 hover:border-border-strong transition-colors"
                                style={{
                                  background: `linear-gradient(95deg, ${tierColor}22 0%, ${tierColor}08 65%, transparent 100%)`,
                                }}
                                onClick={() => openHistoryModal(master.id, "value")}
                              >
                                <span className="block font-mono text-[8px] font-bold uppercase tracking-[0.16em] text-muted-foreground leading-none mb-1">
                                  Value
                                </span>
                                <span
                                  className={`block w-full truncate leading-none py-0.5 ${
                                    unitVal === "Owner's Choice"
                                      ? "text-[14px] md:text-[15px] bg-gradient-to-r from-[#c084fc] via-[#f472b6] to-[#fbbf24] bg-clip-text text-transparent font-black italic tracking-tight"
                                      : "text-[16px] font-black tracking-tight tabular-nums text-foreground font-mono"
                                  }`}
                                >
                                  {unitVal}
                                </span>
                                <div
                                  className="absolute left-0 right-0 bottom-0 h-[2px] pointer-events-none"
                                  style={{
                                    background: `linear-gradient(90deg, ${tierColor} 0%, transparent 100%)`,
                                  }}
                                />
                              </div>

                              <div className="grid grid-cols-2 divide-x divide-border/75 border-t border-border-strong/75 pt-2 font-mono min-w-0">
                                <button
                                  type="button"
                                  onClick={() => openHistoryModal(master.id, "rarity")}
                                  className="text-left pr-2 flex flex-col cursor-pointer hover:opacity-80 min-w-0 overflow-hidden"
                                >
                                  <span className="text-[8.5px] font-bold uppercase tracking-[0.14em] text-muted-foreground truncate">
                                    Rarity
                                  </span>
                                  <span className="text-[11.5px] font-black text-foreground truncate tabular-nums mt-0.5 leading-none">
                                    {master.rarity ?? 0}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openHistoryModal(master.id, "liquidity")}
                                  className="text-left pl-2.5 flex flex-col cursor-pointer hover:opacity-80 min-w-0 overflow-hidden"
                                >
                                  <span className="text-[8.5px] font-bold uppercase tracking-[0.14em] text-muted-foreground truncate">
                                    Liquidity
                                  </span>
                                  <span className="text-[11.5px] font-black text-foreground truncate mt-0.5 leading-none">
                                    {master.liquidity || "Average"}
                                  </span>
                                </button>
                              </div>

                              <div className="grid grid-cols-2 gap-1.5 pt-1">
                                <button
                                  type="button"
                                  onClick={() => openHistoryModal(master.id, "value")}
                                  className="game-skew w-full px-2 py-1.5 rounded-[2px] bg-popover hover:bg-muted border border-border text-foreground text-[10px] font-black italic uppercase tracking-wider flex items-center justify-center transition-colors cursor-pointer"
                                  title="View Market History"
                                >
                                  <span className="game-unskew flex items-center gap-1 leading-none">
                                    <GiHourglass className="w-3 h-3 shrink-0" />
                                    <span>History</span>
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    triggerHaptic("light");
                                    addCard("get", {
                                      id: master.id,
                                      name: master.name,
                                      subtitle: master.subtitle,
                                      value: getUnitConservativeValue(master),
                                      qty: 1,
                                    });
                                    useToastStore
                                      .getState()
                                      .addToast(
                                        `Added ${master.name} to 'You Get'`,
                                        "success"
                                      );
                                  }}
                                  className="game-skew game-sheen w-full px-2 py-1.5 rounded-[2px] bg-primary hover:brightness-110 text-primary-foreground font-black italic uppercase tracking-wider text-[10px] flex items-center justify-center transition-colors cursor-pointer shadow-xs"
                                  title="Add unit to Trade Calculator"
                                >
                                  <span className="game-unskew flex items-center justify-center leading-none">
                                    <span>+ Calc</span>
                                  </span>
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {activeTab === "journal" && (
              <div className="flex flex-col gap-5 animate-fade-in">
                <div className="relative p-cut-sm border border-border-strong bg-background p-halftone px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 overflow-hidden">
                  <span
                    aria-hidden="true"
                    className="hidden sm:block pointer-events-none select-none absolute right-48 -bottom-4 font-mono text-[60px] font-black italic leading-none p-ghost-num opacity-25"
                  >
                    LOG
                  </span>
                  <div className="relative z-10 flex flex-col gap-0.5 min-w-0">
                    <div className="flex items-center gap-2 font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                      <span className="w-1.5 h-1.5 rotate-45 bg-foreground shrink-0" />
                      <span>Trade Journal</span>
                    </div>
                    <h3 className="text-[19px] font-black italic uppercase tracking-tight text-foreground leading-none">
                      Trade Journal
                    </h3>
                    <p className="text-[12px] text-muted-foreground mt-0.5">
                      Log completed trades, track live profit drift, and review strategy performance.
                    </p>
                  </div>
                  {isOwner && (
                    <button
                      type="button"
                      role="switch"
                      aria-checked={journalPublic}
                      onClick={() => toggleJournalPrivacy()}
                      className={`relative z-10 p-skew p-hard-press px-3 py-1.5 border text-[10px] font-black uppercase tracking-wider cursor-pointer shrink-0 self-start sm:self-center ${
                        journalPublic
                          ? "bg-foreground text-background border-foreground p-hard-shadow-sm"
                          : "bg-card text-muted-foreground border-border-strong hover:text-foreground hover:border-foreground"
                      }`}
                    >
                      <span className="p-unskew flex items-center gap-2 leading-none">
                        <span
                          className={`w-1.5 h-1.5 rotate-45 ${
                            journalPublic ? "bg-emerald-500" : "bg-muted-foreground"
                          }`}
                        />
                        <span>{journalPublic ? "Public Journal" : "Private Journal"}</span>
                      </span>
                    </button>
                  )}
                </div>

                {isOwner || journalPublic ? (
                  <TradeJournalTab />
                ) : (
                  <div className="p-cut-sm border border-border-strong bg-card p-halftone text-center py-12 text-muted-foreground font-mono text-[12px] uppercase tracking-wider">
                    This trader has kept their Trade Journal private.
                  </div>
                )}
              </div>
            )}

            {activeTab === "settings" && isOwner && (
              <div className="flex flex-col gap-5 animate-fade-in">
                <div className="bg-card border border-border-strong p-cut-sm overflow-hidden p-hard-shadow-sm">
                  <div className="px-5 py-3.5 bg-background p-halftone border-b border-border-strong flex items-center justify-between gap-2">
                    <div className="flex flex-col gap-0.5">
                      <div className="flex items-center gap-2 font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                        <span className="font-black">01</span>
                        <span>/ Privacy & Security</span>
                      </div>
                      <h3 className="text-[15px] font-black italic uppercase tracking-tight text-foreground">
                        Profile Visibility
                      </h3>
                    </div>
                  </div>

                  <div className="p-5 flex flex-col divide-y divide-border">
                    {(
                      [
                        {
                          key: "ad_history_public" as const,
                          title: "Public Ad History",
                          desc: "Allow visitors to view your posted trade history. Ads marked Private stay hidden.",
                          val: profileData.ad_history_public ?? true,
                        },
                        {
                          key: "wishlist_public" as const,
                          title: "Public Target Wishlist",
                          desc: "Show the units you are hunting for on your public profile.",
                          val: profileData.wishlist_public ?? true,
                        },
                        {
                          key: "hide_discord_id" as const,
                          title: "Mask Raw Discord ID",
                          desc: "Hide your numeric Discord ID badge from your profile card.",
                          val: Boolean(profileData.hide_discord_id),
                        },
                        {
                          key: "hide_view_count" as const,
                          title: "Hide Profile View Counter",
                          desc: "Only you can see your view count and vault stats.",
                          val: Boolean(profileData.hide_view_count),
                        },
                      ] as const
                    ).map((item) => (
                      <div
                        key={item.key}
                        className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                      >
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <span className="text-[12.5px] font-black uppercase tracking-wide text-foreground">
                            {item.title}
                          </span>
                          <span className="text-[12px] text-muted-foreground">
                            {item.desc}
                          </span>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={item.val}
                          onClick={() => handleToggleProfilePrivacy(item.key)}
                          className={`p-skew w-10 h-5 p-0.5 border transition-colors shrink-0 flex items-center cursor-pointer ${
                            item.val
                              ? "bg-foreground border-foreground justify-end"
                              : "bg-background border-border-strong justify-start"
                          }`}
                        >
                          <span
                            className={`w-3.5 h-3.5 transition-colors ${
                              item.val ? "bg-background" : "bg-muted-foreground"
                            }`}
                          />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-card border border-border-strong p-cut-sm overflow-hidden p-hard-shadow-sm">
                  <div className="px-5 py-3.5 bg-background p-halftone border-b border-border-strong flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-col gap-0.5">
                      <div className="flex items-center gap-2 font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                        <span className="font-black">02</span>
                        <span>/ Appearance</span>
                      </div>
                      <h3 className="text-[15px] font-black italic uppercase tracking-tight text-foreground">
                        Theme & Density
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={openEditModal}
                      className="p-skew p-hard-press px-3 py-1.5 bg-card hover:bg-foreground hover:text-background border border-border-strong hover:border-foreground text-foreground text-[10px] font-black uppercase tracking-wider cursor-pointer shrink-0"
                    >
                      <span className="p-unskew flex items-center gap-1.5 leading-none">
                        <IconEdit className="w-3 h-3" />
                        <span>Edit Banner & Bio</span>
                      </span>
                    </button>
                  </div>

                  <div className="p-5 flex flex-col gap-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {[
                        {
                          id: "dark",
                          label: "Deep Dark",
                          desc: "High-contrast dark mode",
                          swatch: "#0a0a0a",
                        },
                        {
                          id: "discord",
                          label: "Discord Slate",
                          desc: "Matches Discord slate UI",
                          swatch: "#313338",
                        },
                        {
                          id: "light",
                          label: "Crisp Light",
                          desc: "High-visibility light mode",
                          swatch: "#fafafa",
                        },
                      ].map((t) => {
                        const active = theme === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              triggerHaptic("light");
                              setTheme(t.id as ThemeMode);
                            }}
                            className={`p-3.5 p-cut-sm border text-left flex flex-col gap-1.5 cursor-pointer transition-colors ${
                              active
                                ? "bg-popover border-foreground p-hard-shadow-sm"
                                : "bg-background/70 border-border-strong hover:border-foreground"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[12px] font-black italic uppercase tracking-wider text-foreground">
                                {t.label}
                              </span>
                              <span
                                className="w-3.5 h-3.5 rotate-45 border border-border-strong shrink-0"
                                style={{ backgroundColor: t.swatch }}
                              />
                            </div>
                            <span className="text-[11px] font-mono text-muted-foreground">
                              {t.desc}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="pt-4 border-t border-border flex items-center justify-between gap-4">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[12.5px] font-black uppercase tracking-wide text-foreground">
                          Global Compact Mode
                        </span>
                        <span className="text-[12px] text-muted-foreground">
                          Tightens padding and card spacing across the app to fit more units on screen.
                        </span>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={globalCompactMode}
                        onClick={() => {
                          triggerHaptic("medium");
                          setGlobalCompactMode(!globalCompactMode);
                        }}
                        className={`p-skew w-10 h-5 p-0.5 border transition-colors shrink-0 flex items-center cursor-pointer ${
                          globalCompactMode
                            ? "bg-foreground border-foreground justify-end"
                            : "bg-background border-border-strong justify-start"
                        }`}
                      >
                        <span
                          className={`w-3.5 h-3.5 transition-colors ${
                            globalCompactMode ? "bg-background" : "bg-muted-foreground"
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="bg-card border border-border-strong p-cut-sm overflow-hidden p-hard-shadow-sm">
                  <div className="px-5 py-3.5 bg-background p-halftone border-b border-border-strong flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-col gap-0.5">
                      <div className="flex items-center gap-2 font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                        <span className="font-black">03</span>
                        <span>/ Defaults</span>
                      </div>
                      <h3 className="text-[15px] font-black italic uppercase tracking-tight text-foreground">
                        Navigation & Analyzer
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic("light");
                        updateAnalyzerSettings(DEFAULT_ANALYZER_SETTINGS);
                        useToastStore
                          .getState()
                          .addToast(
                            "Trade Analyzer settings reset to defaults.",
                            "info"
                          );
                      }}
                      className="p-skew p-hard-press px-3 py-1.5 bg-card hover:bg-foreground hover:text-background border border-border-strong hover:border-foreground text-muted-foreground text-[10px] font-mono font-black uppercase tracking-wider cursor-pointer shrink-0"
                    >
                      <span className="p-unskew flex items-center gap-1.5 leading-none">
                        <IconRefresh className="w-3 h-3" />
                        <span>Reset</span>
                      </span>
                    </button>
                  </div>

                  <div className="p-5 flex flex-col gap-5">
                    <div className="flex flex-col gap-2.5">
                      <span className="font-mono text-[10px] font-black uppercase tracking-[0.18em] text-muted-foreground">
                        Default Startup Channel
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {[
                          { id: "last-used", label: "Last Used", desc: "Resume session" },
                          { id: "value-list", label: "Value List", desc: "Live tier grid" },
                          { id: "trading-ads", label: "Trading Ads", desc: "Community board" },
                          { id: "home", label: "Home", desc: "Update logs" },
                        ].map((opt) => {
                          const active = bootChannel === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                triggerHaptic("light");
                                setBootChannel(opt.id as BootChannel);
                              }}
                              className={`p-3 p-cut-sm border text-left flex flex-col gap-0.5 cursor-pointer transition-colors ${
                                active
                                  ? "bg-foreground text-background border-foreground p-hard-shadow-sm"
                                  : "bg-background/70 border-border-strong hover:border-foreground text-foreground"
                              }`}
                            >
                              <span className="text-[11.5px] font-black italic uppercase tracking-wider">
                                {opt.label}
                              </span>
                              <span
                                className={`text-[10.5px] font-mono truncate ${
                                  active ? "text-background/75" : "text-muted-foreground"
                                }`}
                              >
                                {opt.desc}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="pt-4 border-t border-border flex flex-col gap-2.5">
                      <span className="font-mono text-[10px] font-black uppercase tracking-[0.18em] text-muted-foreground">
                        Analyzer Panels & Metrics
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {(
                          [
                            {
                              key: "showSummaryMetrics",
                              label: "Forecast & Metrics Bar",
                              active: analyzerSettings?.showSummaryMetrics ?? true,
                            },
                            {
                              key: "showStFlip",
                              label: "ST Flip Indicator",
                              active: analyzerSettings?.showStFlip ?? true,
                            },
                            {
                              key: "showLtHold",
                              label: "LT Hold Indicator",
                              active: analyzerSettings?.showLtHold ?? true,
                            },
                            {
                              key: "showRarity",
                              label: "Rarity Comparison",
                              active: analyzerSettings?.showRarity ?? true,
                            },
                            {
                              key: "showLiquidity",
                              label: "Liquidity Comparison",
                              active: analyzerSettings?.showLiquidity ?? true,
                            },
                            {
                              key: "showMomentumSummary",
                              label: "Status Momentum Summary",
                              active: analyzerSettings?.showMomentumSummary ?? true,
                            },
                            {
                              key: "showTermsInTrade",
                              label: "Terms in This Trade",
                              active: analyzerSettings?.showTermsInTrade ?? true,
                            },
                            {
                              key: "showGiveNotices",
                              label: "You Give Unit Notices",
                              active: analyzerSettings?.showGiveNotices ?? true,
                            },
                            {
                              key: "showGetNotices",
                              label: "You Get Unit Notices",
                              active: analyzerSettings?.showGetNotices ?? true,
                            },
                            {
                              key: "collapseUnitsByDefault",
                              label: "Collapse Units by Default",
                              active: analyzerSettings?.collapseUnitsByDefault ?? false,
                            },
                          ] as const
                        ).map((item) => (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => {
                              triggerHaptic("light");
                              updateAnalyzerSettings({
                                [item.key]: !item.active,
                              });
                            }}
                            className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-[2px] bg-background/80 border border-border-strong hover:border-foreground transition-colors cursor-pointer text-left"
                          >
                            <span className="text-[12px] font-bold text-foreground truncate">
                              {item.label}
                            </span>
                            <span
                              className={`p-skew text-[9.5px] font-mono font-black uppercase px-2 py-0.5 border shrink-0 ${
                                item.active
                                  ? "bg-foreground border-foreground text-background"
                                  : "bg-card border-border-strong text-muted-foreground"
                              }`}
                            >
                              <span className="p-unskew block leading-none">
                                {item.active ? "Shown" : "Hidden"}
                              </span>
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="pt-4 border-t border-[#b91c1c]/40 flex flex-col gap-3">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-mono text-[10.5px] font-black uppercase tracking-[0.18em] text-red-400">
                          Danger Zone
                        </span>
                        <span className="text-[12px] text-muted-foreground">
                          Permanent actions for your account. Once deleted, your ads, vault, and profile data cannot be recovered.
                        </span>
                      </div>

                      <div className="p-4 p-cut-sm border border-[#b91c1c]/50 bg-[#b91c1c]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-[12.5px] font-black uppercase tracking-wide text-foreground">
                            Delete this account
                          </span>
                          <span className="text-[11.5px] text-muted-foreground">
                            Permanently delete your profile and all associated data.
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic("heavy");
                            setIsDeleteModalOpen(true);
                          }}
                          className="p-skew p-hard-press px-4 py-2 text-[10.5px] font-black uppercase tracking-wider text-white bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 cursor-pointer shrink-0 flex items-center justify-center p-hard-shadow-sm"
                        >
                          <span className="p-unskew flex items-center gap-1.5 leading-none">
                            <GiTrashCan className="w-3.5 h-3.5" />
                            <span>Delete Account</span>
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {profileData && isOwner && (
        <ProfileCustomizerModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          profileData={profileData}
          onSave={handleSaveProfile}
          isSaving={isSaving}
        />
      )}

      {isOwner && (
        <DeleteAccountModal
          isOpen={isDeleteModalOpen}
          onClose={() => setIsDeleteModalOpen(false)}
          username={
            profileData?.username ||
            currentUser?.username ||
            "your account"
          }
        />
      )}
    </div>
  );
}