import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { Globe, X } from "lucide-react";
import { Link } from "react-router-dom";
import { FilterKey } from "../../types";
import { useUnits } from "../../context/UnitContext";
import { getTier } from "../../data";
import { useAuthStore } from "../../store/useAuthStore";
import { useProfileStore } from "../../store/useProfileStore";
import { useInventoryStore } from "../../store/useInventoryStore";
import { useLayoutStore } from "../../store/useLayoutStore";
import { triggerHaptic } from "../../data/helpers";
import { useNotificationStore } from "../../store/useNotificationStore";
import { BrandLogo } from "./shared/BrandLogo";

type ChannelConfig = {
  id: string;
  label: string;
  hasThreads?: boolean;
};

type CategoryConfig = { id: string; label: string; channels: ChannelConfig[] };

const BASE_CATEGORIES: CategoryConfig[] = [
  {
    id: "market",
    label: "Market",
    channels: [
      { id: "home", label: "Home" },
      { id: "value-list", label: "Value List", hasThreads: true },
      { id: "trading-ads", label: "Trading Ads" },
    ],
  },
  {
    id: "workspace",
    label: "Account",
    channels: [
      { id: "inventory", label: "My Vault" },
      { id: "profile", label: "Trader Profile" },
      { id: "notifications", label: "Notifications" },
    ],
  },
  {
    id: "resources",
    label: "Resources",
    channels: [
      { id: "tutorial", label: "Academy" },
      { id: "extra-notices", label: "Extra Notices" },
    ],
  },
];

const TIER_BADGE_COLORS: Record<string, string> = {
  New: "#eab308",
  S: "#dd7e6b",
  A: "#a855f7",
  B: "#3b82f6",
  C: "#22c55e",
  Pure: "#9ca3af",
  Oddities: "#8b5cf6",
  Untiered: "#71717a",
};

// Subtle alternating micro-tilts for a clean Persona feel without noisy clutter
const CHANNEL_TILTS = [
  "-rotate-[1deg]",
  "rotate-[0.8deg]",
  "-rotate-[0.6deg]",
  "rotate-[0.9deg]",
];

const TIER_TILTS = [
  "-rotate-[1.8deg]",
  "rotate-[1.2deg]",
  "-rotate-[1deg]",
  "rotate-[1.5deg]",
];

export function Sidebar({
  activeChannel,
  setActiveChannel,
  onThreadClick,
  onClose,
  guideState,
}: {
  activeChannel: string;
  setActiveChannel: (c: string) => void;
  onThreadClick: (tier: FilterKey, sectionId: string) => void;
  onClose?: () => void;
  guideState?: { type: string | null; step: number };
}) {
  const [collapsedCategories, setCollapsedCategories] = useState<
    Record<string, boolean>
  >({});
  const { units } = useUnits();
  const { profile } = useAuthStore();
  const unreadCount = useNotificationStore((state) => state.unreadCount);
  const setViewingProfile = useProfileStore((s) => s.setViewingProfile);
  const setCommandPaletteOpen = useLayoutStore((s) => s.setCommandPaletteOpen);

  const role = profile?.role;
  const canModerate = role === "master" || role === "admin" || role === "mod";

  const CATEGORIES = useMemo(() => {
    const cats = [...BASE_CATEGORIES];
    if (canModerate) {
      cats.push({
        id: "administration",
        label: "Administration",
        channels: [{ id: "admin-panel", label: "Admin Panel" }],
      });
    }
    return cats;
  }, [canModerate]);

  const dynamicTierGroups = useMemo(() => {
    const order = ["New", "S", "A", "B", "C", "Pure", "Oddities", "Untiered"];
    const subCatPriority: Record<string, number> = {
      top: 1,
      high: 2,
      mid: 3,
      low: 4,
    };

    return order
      .map((tier) => {
        const tierUnits = units.filter((u) => getTier(u) === tier);
        const subCats = Array.from(
          new Set(tierUnits.map((u) => u.subCategory || "Uncategorized"))
        );

        if (["S", "A", "B", "C"].includes(tier)) {
          subCats.sort((a, b) => {
            const getRank = (name: string) => {
              const lower = name.toLowerCase();
              for (const key of Object.keys(subCatPriority)) {
                if (lower.includes(key)) return subCatPriority[key];
              }
              return 99;
            };
            return getRank(a) - getRank(b);
          });
        }

        return {
          tier,
          count: tierUnits.length,
          color: TIER_BADGE_COLORS[tier] || "#71717a",
          children: subCats.map((sub) => ({
            id: sub,
            label: sub,
          })),
        };
      })
      .filter((g) => g.children.length > 0);
  }, [units]);

  const toggleCategory = (id: string) => {
    triggerHaptic("light");
    setCollapsedCategories((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleChannelClick = (channelId: string) => {
    triggerHaptic("light");
    if (channelId === "profile") {
      setViewingProfile(null);
    }
    if (channelId === "inventory") {
      useInventoryStore.getState().setViewingUser(null, null, null);
    }
    if (channelId === activeChannel) {
      return;
    }
    setActiveChannel(channelId);
  };

  let runningChannelIdx = 0;

  return (
    <aside
      aria-label="Primary navigation"
      className="relative flex flex-col h-full select-none bg-sidebar w-full overflow-hidden border-r-2 border-foreground/20"
    >
      {/* Subtle ASTD star watermark peeking at bottom-right */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute -right-14 bottom-12 opacity-[0.045] -rotate-12 text-foreground z-0"
      >
        <BrandLogo className="w-52 h-52" />
      </div>

      {/* Top Brand Header */}
      <div className="relative z-10 h-[var(--ui-height-nav)] flex-shrink-0 px-3.5 flex items-center justify-between gap-2 border-b border-border-strong bg-background p-halftone">
        <Link
          to="/"
          title="Back to landing page"
          aria-label="Back to landing page"
          className="group flex min-w-0 flex-1 items-center justify-between gap-2 py-1 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-skew w-7 h-7 bg-foreground text-background border border-foreground flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:-rotate-6">
              <BrandLogo className="w-4 h-4 p-unskew" />
            </div>
            <span className="font-black italic uppercase text-[14px] tracking-tight text-foreground truncate leading-none">
              ASTD Value List
            </span>
          </div>
          <Globe
            className="w-3.5 h-3.5 text-muted-foreground group-hover:text-foreground transition-colors flex-shrink-0"
            aria-hidden="true"
          />
        </Link>

        {onClose && (
          <button
            type="button"
            onClick={() => {
              triggerHaptic("light");
              onClose();
            }}
            aria-label="Close sidebar"
            className="md:hidden game-diamond w-7 h-7 ml-1 bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5 game-undiamond" />
          </button>
        )}
      </div>

      {/* Clean Text-Only Persona Navigation */}
      <nav className="relative z-10 flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar flex flex-col px-3 py-3.5">
        <div className="flex flex-col gap-5 pb-8">
          {CATEGORIES.map((cat) => {
            const isCollapsed = collapsedCategories[cat.id];

            return (
              <div key={cat.id} className="relative flex flex-col">
                <button
                  type="button"
                  onClick={() => toggleCategory(cat.id)}
                  aria-expanded={!isCollapsed}
                  className="relative z-10 flex items-center gap-2 mb-2 w-full text-left cursor-pointer focus-visible:outline-none group"
                >
                  <span className="p-skew inline-flex items-center gap-1.5 px-2 py-0.5 bg-background border border-foreground/25 group-hover:bg-foreground group-hover:text-background group-hover:border-foreground transition-colors shrink-0">
                    <span className="p-unskew flex items-center gap-1.5 leading-none">
                      <span
                        aria-hidden="true"
                        className={`w-0 h-0 border-y-[3.5px] border-y-transparent border-l-[5px] border-l-current transition-transform duration-150 ${
                          isCollapsed ? "" : "rotate-90"
                        }`}
                      />
                      <span className="font-mono text-[9.5px] font-black uppercase tracking-[0.16em]">
                        {cat.label}
                      </span>
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className="flex-1 h-px bg-foreground/15"
                  />
                </button>

                {!isCollapsed && (
                  <div className="relative z-10 flex flex-col gap-1 pl-0.5 pr-1">
                    {cat.channels.map((channel) => {
                      const localIdx = runningChannelIdx++;
                      const isActive =
                        activeChannel === channel.id ||
                        (channel.id === "profile" &&
                          (activeChannel.startsWith("profile") ||
                            activeChannel.startsWith("users")));
                      const isTarget =
                        guideState?.type === "main" &&
                        guideState.step === 1 &&
                        channel.id === "value-list";
                      const tiltClass =
                        CHANNEL_TILTS[localIdx % CHANNEL_TILTS.length];

                      return (
                        <div key={channel.id} className="flex flex-col relative">
                          <button
                            type="button"
                            onClick={() => handleChannelClick(channel.id)}
                            aria-current={isActive ? "page" : undefined}
                            className={`group relative w-full h-[36px] flex items-center px-3.5 text-left transition-[transform,color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground cursor-pointer origin-left ${
                              isTarget
                                ? "bg-foreground text-background z-50 -rotate-[1.2deg] border border-foreground"
                                : isActive
                                ? "text-background -rotate-[1.4deg] translate-x-0.5 z-20"
                                : `${tiltClass} text-muted-foreground hover:text-foreground hover:rotate-0 hover:translate-x-1.5`
                            }`}
                          >
                            {/* Sliding Persona Inverted Plate */}
                            {isActive && !isTarget && (
                              <motion.span
                                layoutId="sidebar-active-plate"
                                transition={{
                                  type: "spring",
                                  stiffness: 520,
                                  damping: 36,
                                }}
                                className="absolute inset-0 bg-foreground border border-foreground -skew-x-12 shadow-[3px_3px_0_rgba(0,0,0,0.45)]"
                              />
                            )}

                            {/* Subtle hover plate for inactive rows */}
                            {!isActive && !isTarget && (
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 -skew-x-12 bg-card/0 border border-transparent group-hover:bg-card group-hover:border-foreground/25 transition-colors"
                              />
                            )}

                            <span
                              className={`relative z-10 truncate uppercase leading-none tracking-[0.05em] ${
                                isActive || isTarget
                                  ? "text-[13.5px] font-black italic"
                                  : "text-[13px] font-extrabold italic"
                              }`}
                            >
                              {channel.label}
                            </span>

                            {isActive &&
                              !isTarget &&
                              channel.id !== "notifications" && (
                                <span
                                  aria-hidden="true"
                                  className="relative z-10 ml-auto w-0 h-0 border-y-[4.5px] border-y-transparent border-l-[6px] border-l-background shrink-0"
                                />
                              )}

                            {channel.id === "notifications" &&
                              unreadCount > 0 && (
                                <span
                                  className="relative z-10 ml-auto p-skew min-w-[20px] h-[18px] px-1.5 bg-[#b91c1c] text-white border border-[#f87171]/70 text-[10px] font-mono font-black leading-[16px] text-center tabular-nums"
                                  aria-label={`${unreadCount} unread notifications`}
                                >
                                  <span className="p-unskew block">
                                    {unreadCount > 99 ? "99+" : unreadCount}
                                  </span>
                                </span>
                              )}
                          </button>

                          {/* Value List Tier Jump Links */}
                          {channel.hasThreads && isActive && (
                            <div className="relative flex flex-col ml-3 mt-2.5 mb-2 pl-3 border-l border-foreground/20">
                              {dynamicTierGroups.map((group, tIdx) => {
                                const tierTilt =
                                  TIER_TILTS[tIdx % TIER_TILTS.length];
                                const darkInk = [
                                  "New",
                                  "S",
                                  "C",
                                  "Pure",
                                ].includes(group.tier);

                                return (
                                  <div
                                    key={group.tier}
                                    className="flex flex-col mb-3 last:mb-0 relative"
                                  >
                                    <div className="flex items-center gap-2 h-6">
                                      <span
                                        className={`inline-flex items-center px-2.5 py-[3px] -skew-x-12 border border-black/30 shadow-[2px_2px_0_rgba(0,0,0,0.45)] transition-transform duration-150 hover:rotate-0 origin-left ${tierTilt}`}
                                        style={{
                                          backgroundColor: group.color,
                                          color: darkInk ? "#0a0a0a" : "#ffffff",
                                        }}
                                      >
                                        <span className="skew-x-12 text-[10px] font-black italic uppercase tracking-wider leading-none truncate">
                                          {group.tier === "New"
                                            ? "New Units"
                                            : `${group.tier} ${
                                                [
                                                  "Pure",
                                                  "Oddities",
                                                  "Untiered",
                                                ].includes(group.tier)
                                                  ? ""
                                                  : "Tier"
                                              }`.trim()}
                                        </span>
                                      </span>
                                      <span className="font-mono text-[9.5px] font-bold text-muted-foreground/70 tabular-nums select-none">
                                        {group.count}
                                      </span>
                                    </div>

                                    <div className="flex flex-col gap-0.5 ml-2 mt-1 pl-2.5 border-l border-foreground/15">
                                      {group.children.map((child) => (
                                        <button
                                          key={`${group.tier}-${child.id}`}
                                          type="button"
                                          onClick={() => {
                                            triggerHaptic("light");
                                            onThreadClick(
                                              group.tier as FilterKey,
                                              child.id
                                            );
                                          }}
                                          className="group/sub relative min-h-[25px] flex items-center gap-2 px-2 py-0.5 text-left text-[11.5px] font-bold italic text-muted-foreground hover:bg-foreground hover:text-background hover:translate-x-1 transition-[transform,background-color,color] duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground cursor-pointer origin-left -skew-x-6"
                                        >
                                          <span className="skew-x-6 truncate leading-none">
                                            {child.label}
                                          </span>
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </nav>

      {/* Clean Footer */}
      <div className="relative z-10 flex-shrink-0 border-t-2 border-foreground/20 px-3.5 py-2.5 bg-background flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => handleChannelClick("terms-of-service")}
            className={`font-mono text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer focus-visible:outline-none focus-visible:underline ${
              activeChannel === "terms-of-service"
                ? "text-foreground underline"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Terms
          </button>
          <span className="text-foreground/25 select-none" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            onClick={() => handleChannelClick("privacy-policy")}
            className={`font-mono text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer focus-visible:outline-none focus-visible:underline ${
              activeChannel === "privacy-policy"
                ? "text-foreground underline"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Privacy
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            triggerHaptic("light");
            setCommandPaletteOpen(true);
          }}
          aria-label="Open Command Palette"
          className="p-skew p-hard-press px-2 py-0.5 bg-card hover:bg-foreground hover:text-background border border-foreground/25 hover:border-foreground text-[10px] font-mono font-black text-muted-foreground cursor-pointer shrink-0"
        >
          <span className="p-unskew block leading-none">Ctrl+K</span>
        </button>
      </div>
    </aside>
  );
}
