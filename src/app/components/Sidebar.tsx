import { useState, useMemo } from "react";
import {
  Hash,
  ChevronDown,
  Plus,
  Globe,
} from "lucide-react";
import {
  GiCastle,
  GiOpenBook,
  GiBackpack,
  GiTrade,
  GiScrollUnfurled,
  GiWaxSeal,
  GiFeather,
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
import { triggerHaptic } from "../../data/helpers";
import { useNotificationStore } from "../../store/useNotificationStore";
import { BrandLogo } from "./shared/BrandLogo";

type ChannelConfig = {
  id: string;
  label: string;
  isLocked: boolean;
  hasThreads?: boolean;
  icon?: React.ElementType;
};
type CategoryConfig = { id: string; label: string; channels: ChannelConfig[] };

const BASE_CATEGORIES: CategoryConfig[] = [
  {
    id: "important",
    label: "important",
    channels: [
      { id: "home", label: "home", isLocked: true, icon: GiCastle },
      { id: "tutorial", label: "tutorial", isLocked: true, icon: GiOpenBook },
      {
        id: "extra-notices",
        label: "extra-notices",
        isLocked: true,
        icon: GiWaxSeal,
      },
    ],
  },
  {
    id: "trading",
    label: "trading",
    channels: [
      { id: "notifications", label: "notifications", isLocked: true, icon: GiRingingBell },
        { id: "profile", label: "my-profile", isLocked: true, icon: GiCharacter },
      { id: "inventory", label: "my-inventory", isLocked: true, icon: GiBackpack },
      {
        id: "trading-ads",
        label: "trading-ads",
        isLocked: false,
        icon: GiTrade,
      },
      {
        id: "value-list",
        label: "value-list",
        isLocked: false,
        hasThreads: true,
        icon: GiScrollUnfurled
      },
    ],
  },
  {
    id: "legal",
    label: "legal",
    channels: [
      {
        id: "terms-of-service",
        label: "terms-of-service",
        isLocked: true,
        icon: GiFeather,
      },
      {
        id: "privacy-policy",
        label: "privacy-policy",
        isLocked: true,
        icon: GiShieldEchoes,
      },
    ],
  },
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

  const role = profile?.role;
  const canModerate = role === "master" || role === "admin" || role === "mod";

  const CATEGORIES = useMemo(() => {
    const cats = [...BASE_CATEGORIES];
    if (canModerate) {
      cats.push({
        id: "administration",
        label: "administration",
        channels: [
          {
            id: "admin-panel",
            label: "admin-panel",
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
    const colorMap: Record<string, string> = {
      New: "#eab308",
      S: "#dd7e6b",
      A: "#a855f7",
      B: "#3b82f6",
      C: "#22c55e",
      Pure: "#9ca3af",
      Oddities: "#8b5cf6",
      Untiered: "#52525b",
    };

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
          color: colorMap[tier] || "#52525b",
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
    <div className="flex flex-col h-screen select-none border-r border-border md:border-r-0 bg-card w-full">
      {/* Locked explicit height h-[52px] to perfectly align with TopBar and TradeAnalyzer */}
      <div className="relative h-[52px] flex-shrink-0 px-3.5 flex items-center border-b border-border game-header-bar overflow-hidden">
        <div className="absolute inset-0 game-halftone pointer-events-none opacity-20" />
        <Link
          to="/"
          title="Visit the public ASTD Value List landing page"
          aria-label="Visit the public ASTD Value List landing page"
          className="relative z-10 flex min-w-0 flex-1 items-center justify-between gap-2.5 rounded-[4px] text-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-[4px] bg-primary/15 border border-primary/40 flex items-center justify-center shrink-0 shadow-xs">
              <BrandLogo className="w-4 h-4 text-primary" />
            </div>
            <span className="font-black italic uppercase tracking-wide text-[13.5px] truncate">
              ASTD Value List
            </span>
          </div>
          <Globe className="w-4 h-4 text-muted-foreground flex-shrink-0" aria-hidden="true" />
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col pt-2">
        <div className="flex flex-col px-2.5 pb-[100px] md:pb-6">
          {CATEGORIES.map((cat) => {
            const isCollapsed = collapsedCategories[cat.id];

            return (
              <div key={cat.id} className="mt-3.5 flex flex-col">
                <div
                  className="flex items-center justify-between px-1.5 py-1 mb-1.5 group cursor-pointer text-muted-foreground hover:text-foreground"
                  onClick={() => toggleCategory(cat.id)}
                >
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    <ChevronDown
                      className={`w-3 h-3 shrink-0 transition-transform ${
                        isCollapsed ? "-rotate-90" : ""
                      }`}
                    />
                    <span className="text-[10px] font-black italic uppercase tracking-widest truncate">
                      {cat.label}
                    </span>
                    <div className="flex-1 h-px bg-border/60 ml-1" />
                  </div>
                  <Plus className="w-3 h-3 ml-1.5 opacity-0 group-hover:opacity-100 shrink-0" />
                </div>

                <div
                  className={`overflow-hidden ${
                    isCollapsed ? "hidden" : "block"
                  }`}
                >
                  <div className="flex flex-col gap-1">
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
                      const Icon = channel.icon || Hash;

                      return (
                        <div
                          key={channel.id}
                          className="flex flex-col relative"
                        >
                          <button
                            onClick={() => handleChannelClick(channel.id)}
                            className={`group relative w-full flex items-center justify-between px-2.5 py-1.5 rounded-[5px] border transition-[background-color,border-color,color,transform] duration-150 focus-visible:outline-none cursor-pointer active:scale-[0.98] ${
                              isTarget
                                ? "bg-primary text-primary-foreground border-primary z-50 relative animate-pulse shadow-sm"
                                : isActive
                                ? "bg-primary/15 text-foreground font-black italic border-primary/50 shadow-xs"
                                : "text-muted-foreground hover:bg-muted/60 hover:text-foreground border-transparent hover:border-border/60"
                            }`}
                          >
                            {isActive && !isTarget && (
                              <span
                                aria-hidden="true"
                                className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-primary"
                              />
                            )}
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <div
                                className={`relative flex items-center justify-center w-6 h-6 rounded-[4px] border shrink-0 transition-colors ${
                                  isTarget
                                    ? "bg-white/20 border-white/40 text-white"
                                    : isActive
                                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                                    : "bg-popover border-border text-muted-foreground group-hover:text-foreground group-hover:border-muted-foreground/50"
                                }`}
                              >
                                <Icon className="w-3.5 h-3.5" />
                              </div>
                              <span className="text-[12.5px] uppercase tracking-wide leading-none truncate">
                                {channel.label}
                              </span>
                              {channel.id === "notifications" && unreadCount > 0 && (
                                <span
                                  className="ml-auto min-w-[18px] h-[18px] px-1 rounded-[3px] bg-destructive text-destructive-foreground text-[10px] font-black leading-[18px] text-center tabular-nums"
                                  aria-label={`${unreadCount} unread notifications`}
                                >
                                  {unreadCount > 99 ? "99+" : unreadCount}
                                </span>
                              )}
                            </div>
                          </button>

                          {channel.hasThreads && isActive && (
                            <div className="relative flex flex-col ml-[22px] mt-1 mb-3">
                              <div className="absolute left-[-12px] top-0 bottom-[14px] w-[1px] bg-border" />
                              {dynamicTierGroups.map((group) => (
                                <div
                                  key={group.tier}
                                  className="relative flex flex-col mb-2"
                                >
                                  <div className="relative flex items-center min-h-[26px]">
                                    <div className="absolute left-[-12px] top-[-8px] w-[10px] h-[20px] border-l border-b border-border rounded-bl-[4px]" />
                                    <span
                                      className="text-[10px] font-bold uppercase tracking-widest pl-2"
                                      style={{ color: group.color }}
                                    >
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
                                  </div>
                                  <div className="relative flex flex-col ml-[6px] mt-0.5">
                                    <div className="absolute left-[-8px] top-[-4px] bottom-[10px] w-[1px] bg-border" />
                                    {group.children.map((child, cIdx) => {
                                      const isLastChild =
                                        cIdx === group.children.length - 1;
                                      return (
                                        <button
                                          key={`${group.tier}-${child.id}`}
                                          onClick={() => {
                                            triggerHaptic("light");
                                            onThreadClick(
                                              group.tier as FilterKey,
                                              child.id
                                            );
                                          }}
                                          className="relative flex items-center min-h-[26px] rounded-[4px] px-2 text-muted-foreground hover:bg-muted/50 hover:text-foreground text-left focus-visible:outline-none cursor-pointer"
                                        >
                                          {isLastChild ? (
                                            <div className="absolute left-[-8px] top-[-10px] w-[8px] h-[22px] border-l border-b border-border rounded-bl-[4px]" />
                                          ) : (
                                            <div className="absolute left-[-8px] top-1/2 w-[8px] h-[1px] bg-border" />
                                          )}
                                          <span className="text-[12px] font-medium leading-none pl-2 truncate">
                                            {child.label}
                                          </span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}