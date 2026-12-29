import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { Globe } from "lucide-react";
import {
  GiCastle,
  GiOpenBook,
  GiBackpack,
  GiTrade,
  GiScrollUnfurled,
  GiWaxSeal,
  GiShieldEchoes,
  GiCharacter,
  GiRingingBell,
} from "react-icons/gi";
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
  isLocked: boolean;
  hasThreads?: boolean;
  icon: React.ElementType;
};

type CategoryConfig = { id: string; label: string; channels: ChannelConfig[] };

const BASE_CATEGORIES: CategoryConfig[] = [
  {
    id: "market",
    label: "Market",
    channels: [
      { id: "home", label: "Home", isLocked: true, icon: GiCastle },
      {
        id: "value-list",
        label: "Value List",
        isLocked: false,
        hasThreads: true,
        icon: GiScrollUnfurled,
      },
      {
        id: "trading-ads",
        label: "Trading Ads",
        isLocked: false,
        icon: GiTrade,
      },
    ],
  },
  {
    id: "workspace",
    label: "Account",
    channels: [
      {
        id: "inventory",
        label: "My Vault",
        isLocked: true,
        icon: GiBackpack,
      },
      {
        id: "profile",
        label: "Trader Profile",
        isLocked: true,
        icon: GiCharacter,
      },
      {
        id: "notifications",
        label: "Notifications",
        isLocked: true,
        icon: GiRingingBell,
      },
    ],
  },
  {
    id: "resources",
    label: "Resources",
    channels: [
      { id: "tutorial", label: "Academy", isLocked: true, icon: GiOpenBook },
      {
        id: "extra-notices",
        label: "Extra Notices",
        isLocked: true,
        icon: GiWaxSeal,
      },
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

// Deliberate alternating micro-tilts & offsets ("coordinated chaos")
const CHANNEL_CHAOS = [
  "-rotate-[1.5deg] translate-x-0",
  "rotate-[1.1deg] translate-x-1",
  "-rotate-[0.9deg] translate-x-0.5",
  "rotate-[1.35deg] -translate-x-0.5",
];

const CAT_CHAOS = [
  "-rotate-[1deg]",
  "rotate-[0.9deg]",
  "-rotate-[0.6deg]",
  "rotate-[1.1deg]",
];

const TIER_CHAOS = [
  "-rotate-[2.6deg] ml-0",
  "rotate-[1.9deg] ml-2.5",
  "-rotate-[1.5deg] ml-0.5",
  "rotate-[2.3deg] ml-3",
  "-rotate-[2.1deg] ml-0",
  "rotate-[1.5deg] ml-2",
  "-rotate-[1.8deg] ml-1",
  "rotate-[1.2deg] ml-2",
];

const SUB_CHAOS = [
  "ml-0.5 -rotate-[0.7deg]",
  "ml-3 rotate-[0.8deg]",
  "ml-1 -rotate-[0.4deg]",
  "ml-2.5 rotate-[0.6deg]",
];

export function Sidebar({
  activeChannel,
  setActiveChannel,
  onThreadClick,
  guideState,
}: {
  activeChannel: string;
  setActiveChannel: (c: string) => void;
  onThreadClick: (tier: FilterKey, sectionId: string) => void;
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
        channels: [
          {
            id: "admin-panel",
            label: "Admin Panel",
            isLocked: true,
            icon: GiShieldEchoes,
          },
        ],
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
    setActiveChannel(channelId);
  };

  let runningChannelIdx = 0;

  return (
    <aside
      aria-label="Primary navigation"
      className="relative flex flex-col h-dvh select-none bg-sidebar p-halftone w-full overflow-hidden border-r border-border-strong"
    >
      {/* Subtle diagonal slash corner texture */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-x-0 top-0 h-56 p-slash-bg opacity-55"
      />

      {/* Oversized ASTD star logo watermark peeking off bottom-right */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute -right-14 bottom-12 opacity-[0.055] -rotate-12 text-foreground z-0"
      >
        <BrandLogo className="w-56 h-56" />
      </div>

      {/* Locked top nav height matches TopBar and TradeAnalyzer */}
      <div className="relative z-10 h-[var(--ui-height-nav)] flex-shrink-0 px-3 flex items-center border-b border-border-strong bg-background/90">
        <Link
          to="/"
          title="Visit the public ASTD Value List landing page"
          aria-label="Visit the public ASTD Value List landing page"
          className="group flex min-w-0 flex-1 items-center justify-between gap-2 px-1 py-1 text-foreground transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-skew w-8 h-8 bg-foreground text-background border border-foreground p-hard-shadow-sm flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:-rotate-6 group-hover:scale-105">
              <BrandLogo className="w-4.5 h-4.5 p-unskew" />
            </div>
            <div className="flex flex-col min-w-0 leading-none">
              <span className="font-black italic uppercase text-[13.5px] tracking-tight text-foreground truncate">
                ASTD Value List
              </span>
              <span className="font-mono text-[8.5px] font-bold uppercase tracking-[0.22em] text-muted-foreground mt-0.5 truncate">
                Community Value List
              </span>
            </div>
          </div>
          <Globe
            className="w-3.5 h-3.5 text-muted-foreground group-hover:text-foreground group-hover:rotate-12 transition-[color,transform] flex-shrink-0"
            aria-hidden="true"
          />
        </Link>
      </div>

      {/* Navigation Groups */}
      <nav className="relative z-10 flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar flex flex-col px-3 py-3">
        <div className="flex flex-col gap-5 pb-8">
          {CATEGORIES.map((cat, catIdx) => {
            const isCollapsed = collapsedCategories[cat.id];
            const catChaos = CAT_CHAOS[catIdx % CAT_CHAOS.length];

            return (
              <div key={cat.id} className="relative flex flex-col">
                {/* Giant faint ghost section index behind each category header */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute -top-2 right-1 font-mono text-[42px] font-black italic leading-none p-ghost-num opacity-35"
                >
                  {String(catIdx + 1).padStart(2, "0")}
                </span>

                {/* Editorial Staggered Category Header */}
                <button
                  type="button"
                  onClick={() => toggleCategory(cat.id)}
                  aria-expanded={!isCollapsed}
                  className={`relative z-10 flex items-center gap-2 mb-2.5 w-full text-left cursor-pointer focus-visible:outline-none group origin-left transition-transform duration-150 hover:rotate-0 ${catChaos}`}
                >
                  <span className="p-skew inline-flex items-center gap-1.5 px-2 py-0.5 bg-background border border-border-strong group-hover:bg-foreground group-hover:text-background group-hover:border-foreground transition-colors shrink-0">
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
                    className="flex-1 h-px bg-border-strong/75"
                  />
                </button>

                {!isCollapsed && (
                  <div className="relative z-10 flex flex-col gap-1.5 pl-0.5 pr-1">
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
                      const Icon = channel.icon;
                      const chaosClass =
                        CHANNEL_CHAOS[localIdx % CHANNEL_CHAOS.length];

                      return (
                        <div key={channel.id} className="flex flex-col relative">
                          <button
                            type="button"
                            onClick={() => handleChannelClick(channel.id)}
                            aria-current={isActive ? "page" : undefined}
                            className={`group relative w-full h-[36px] flex items-center gap-2.5 px-3 text-left transition-[transform,color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground cursor-pointer origin-left ${
                              isTarget
                                ? "bg-foreground text-background z-50 -rotate-[1.5deg] p-hard-shadow-sm border border-foreground"
                                : isActive
                                ? "text-background -rotate-[1.6deg] translate-x-0.5 z-20"
                                : `${chaosClass} text-muted-foreground hover:text-foreground hover:rotate-0 hover:translate-x-1.5`
                            }`}
                          >
                            {/* Sliding Persona Inverted Command Cutout Plate */}
                            {isActive && !isTarget && (
                              <motion.span
                                layoutId="sidebar-active-plate"
                                transition={{
                                  type: "spring",
                                  stiffness: 520,
                                  damping: 36,
                                }}
                                className="absolute inset-0 bg-foreground border border-foreground -skew-x-12 p-hard-shadow-sm"
                              />
                            )}

                            {/* Subtle skewed backing plate on hover for inactive rows */}
                            {!isActive && !isTarget && (
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 -skew-x-12 bg-card/0 border border-transparent group-hover:bg-card group-hover:border-border-strong transition-colors"
                              />
                            )}

                            <Icon
                              className={`relative z-10 w-4 h-4 shrink-0 transition-transform duration-150 ${
                                isTarget || isActive
                                  ? "text-background scale-110"
                                  : "text-muted-foreground group-hover:text-foreground group-hover:-rotate-6"
                              }`}
                              aria-hidden="true"
                            />
                            <span
                              className={`relative z-10 truncate uppercase leading-none tracking-[0.04em] ${
                                isActive || isTarget
                                  ? "text-[13px] font-black italic"
                                  : "text-[12.5px] font-extrabold italic"
                              }`}
                            >
                              {channel.label}
                            </span>

                            {/* Active right-pointing Persona arrow */}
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

                          {/* Value List Coordinated-Chaos Tier Stickers & Staggered Sub-Tiers */}
                          {channel.hasThreads && isActive && (
                            <div className="relative flex flex-col ml-3 mt-2.5 mb-2 pl-3">
                              {/* Broken angled dashed zine guide spine */}
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute left-0 top-1 bottom-2 w-px border-l border-dashed border-border-strong"
                              />

                              {dynamicTierGroups.map((group, tIdx) => {
                                const tierTilt =
                                  TIER_CHAOS[tIdx % TIER_CHAOS.length];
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
                                    {/* Tiny slanted tick connecting spine to sticker */}
                                    <span
                                      aria-hidden="true"
                                      className="pointer-events-none absolute -left-3 top-3 w-3 h-px bg-border-strong -rotate-12 origin-left"
                                    />

                                    <div className="flex items-center gap-2 h-7">
                                      <span
                                        className={`inline-flex items-center px-2.5 py-[4px] -skew-x-12 border border-black/30 shadow-[3px_3px_0_rgba(0,0,0,0.5)] transition-transform duration-150 hover:rotate-0 hover:scale-105 origin-left ${tierTilt}`}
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
                                      <span className="font-mono text-[9px] font-bold text-muted-foreground/65 tabular-nums select-none">
                                        {String(group.count).padStart(2, "0")}
                                      </span>
                                    </div>

                                    <div className="flex flex-col gap-0.5 ml-2.5 mt-1 pl-2.5 border-l border-border/60">
                                      {group.children.map((child, sIdx) => {
                                        const subTilt =
                                          SUB_CHAOS[
                                            (tIdx + sIdx) % SUB_CHAOS.length
                                          ];
                                        return (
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
                                            className={`group/sub relative min-h-[26px] flex items-center gap-2 px-2 py-0.5 text-left text-[11.5px] font-bold italic text-muted-foreground hover:bg-foreground hover:text-background hover:rotate-0 hover:translate-x-1 transition-[transform,background-color,color] duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-foreground cursor-pointer origin-left -skew-x-6 ${subTilt}`}
                                          >
                                            <span
                                              aria-hidden="true"
                                              className="w-1.5 h-1.5 rotate-45 bg-border-strong group-hover/sub:bg-background shrink-0 transition-colors"
                                            />
                                            <span className="skew-x-6 truncate leading-none">
                                              {child.label}
                                            </span>
                                          </button>
                                        );
                                      })}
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

      {/* Sharp Editorial Footer */}
      <div className="relative z-10 flex-shrink-0 border-t border-border-strong px-3 py-2.5 bg-background/95 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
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
          <span
            className="w-1 h-1 rotate-45 bg-border-strong shrink-0"
            aria-hidden="true"
          />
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
          className="p-skew p-hard-press px-2 py-0.5 bg-card hover:bg-foreground hover:text-background border border-border-strong hover:border-foreground text-[10px] font-mono font-black text-muted-foreground cursor-pointer shrink-0"
        >
          <span className="p-unskew block leading-none">⌘K</span>
        </button>
      </div>
    </aside>
  );
}
