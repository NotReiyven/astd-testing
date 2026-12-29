import { useState, useMemo } from "react";
import { ChevronDown, Globe } from "lucide-react";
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
    label: "Workspace",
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

const TIER_DOT_COLORS: Record<string, string> = {
  New: "#eab308",
  S: "#dd7e6b",
  A: "#a855f7",
  B: "#3b82f6",
  C: "#22c55e",
  Pure: "#9ca3af",
  Oddities: "#8b5cf6",
  Untiered: "#71717a",
};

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
          color: TIER_DOT_COLORS[tier] || "#71717a",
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

  return (
    <aside
      aria-label="Primary navigation"
      className="flex flex-col h-dvh select-none bg-sidebar w-full"
    >
      {/* Locked height matches TopBar and TradeAnalyzer top header */}
      <div className="h-[var(--ui-height-nav)] flex-shrink-0 px-3 flex items-center border-b border-border bg-sidebar">
        <Link
          to="/"
          title="Visit the public ASTD Value List landing page"
          aria-label="Visit the public ASTD Value List landing page"
          className="group flex min-w-0 flex-1 items-center justify-between gap-2.5 rounded-[6px] px-1 py-1 text-foreground hover:bg-accent/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-[8px] bg-primary text-primary-foreground border border-white/15 flex items-center justify-center shrink-0 shadow-xs">
              <BrandLogo className="w-4.5 h-4.5 text-primary-foreground" />
            </div>
            <span className="font-display text-[15px] tracking-wide text-foreground truncate pt-0.5 leading-none">
              ASTD Value List
            </span>
          </div>
          <Globe
            className="w-3.5 h-3.5 text-muted-foreground group-hover:text-foreground transition-colors flex-shrink-0"
            aria-hidden="true"
          />
        </Link>
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 overflow-y-auto custom-scrollbar flex flex-col px-2.5 py-2">
        <div className="flex flex-col gap-4 pb-6">
          {CATEGORIES.map((cat) => {
            const isCollapsed = collapsedCategories[cat.id];

            return (
              <div key={cat.id} className="flex flex-col">
                <button
                  type="button"
                  onClick={() => toggleCategory(cat.id)}
                  aria-expanded={!isCollapsed}
                  className="flex items-center gap-1.5 px-2 py-1 mb-1 w-full text-left text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/80 hover:text-foreground transition-colors rounded-[4px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <ChevronDown
                    className={`w-3 h-3 shrink-0 transition-transform duration-150 ${
                      isCollapsed ? "-rotate-90" : ""
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{cat.label}</span>
                </button>

                {!isCollapsed && (
                  <div className="flex flex-col gap-0.5">
                    {cat.channels.map((channel) => {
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

                      return (
                        <div key={channel.id} className="flex flex-col relative">
                          <button
                            type="button"
                            onClick={() => handleChannelClick(channel.id)}
                            aria-current={isActive ? "page" : undefined}
                            className={`group relative w-full h-8 flex items-center gap-2.5 px-2.5 rounded-[6px] text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer ${
                              isTarget
                                ? "bg-primary text-primary-foreground z-50 relative animate-pulse shadow-sm font-semibold"
                                : isActive
                                ? "bg-primary/12 text-foreground font-semibold ring-1 ring-inset ring-primary/25"
                                : "text-muted-foreground font-medium hover:bg-accent/60 hover:text-foreground"
                            }`}
                          >
                            {isActive && !isTarget && (
                              <span
                                aria-hidden="true"
                                className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r-full bg-primary"
                              />
                            )}
                            <Icon
                              className={`w-4 h-4 shrink-0 transition-colors ${
                                isTarget
                                  ? "text-primary-foreground"
                                  : isActive
                                  ? "text-primary"
                                  : "text-muted-foreground group-hover:text-foreground"
                              }`}
                              aria-hidden="true"
                            />
                            <span className="truncate leading-none">
                              {channel.label}
                            </span>
                            {channel.id === "notifications" &&
                              unreadCount > 0 && (
                                <span
                                  className="ml-auto min-w-[18px] h-[18px] px-1.5 rounded-full bg-primary text-primary-foreground text-[10.5px] font-mono font-bold leading-[18px] text-center tabular-nums"
                                  aria-label={`${unreadCount} unread notifications`}
                                >
                                  {unreadCount > 99 ? "99+" : unreadCount}
                                </span>
                              )}
                          </button>

                          {channel.hasThreads && isActive && (
                            <div className="relative flex flex-col ml-[18px] mt-1.5 mb-2 pl-3 border-l border-border/80">
                              {dynamicTierGroups.map((group) => (
                                <div
                                  key={group.tier}
                                  className="flex flex-col mb-2 last:mb-0"
                                >
                                  <div className="flex items-center h-6 px-1">
                                    <span
                                      className="game-skew inline-flex items-center px-2 py-[3px] rounded-[2px] border border-black/15 shadow-xs"
                                      style={{
                                        backgroundColor: group.color,
                                        color: [
                                          "New",
                                          "S",
                                          "C",
                                          "Pure",
                                        ].includes(group.tier)
                                          ? "#0a0a0a"
                                          : "#ffffff",
                                      }}
                                    >
                                      <span className="game-unskew text-[10px] font-black italic uppercase tracking-wider leading-none truncate">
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
                                  </div>
                                  <div className="flex flex-col gap-0.5 ml-3 pl-2 border-l border-border/50">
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
                                        className="min-h-[26px] rounded-[5px] px-2 text-left text-[12px] font-normal text-muted-foreground hover:bg-accent/50 hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer truncate"
                                      >
                                        {child.label}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              ))}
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

      {/* Quiet Footer */}
      <div className="flex-shrink-0 border-t border-border px-3 py-2.5 bg-sidebar flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => handleChannelClick("terms-of-service")}
            className={`text-[11.5px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:underline ${
              activeChannel === "terms-of-service"
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Terms
          </button>
          <span className="text-border-strong text-[11px]" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            onClick={() => handleChannelClick("privacy-policy")}
            className={`text-[11.5px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:underline ${
              activeChannel === "privacy-policy"
                ? "text-primary"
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
          className="px-1.5 py-0.5 rounded-[4px] bg-popover hover:bg-accent border border-border text-[10.5px] font-mono text-muted-foreground hover:text-foreground transition-colors cursor-pointer shrink-0"
        >
          ⌘K
        </button>
      </div>
    </aside>
  );
}
