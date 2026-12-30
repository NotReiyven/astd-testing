// ================================================
// FILE: src/app/components/MainCanvas/CanvasControls.tsx
// ================================================

import {
  LayoutGrid,
  List,
  ArrowUpDown,
  Filter,
  AlignJustify,
  CheckSquare,
  Search,
  X,
} from "lucide-react";
import { GiCrossMark } from "react-icons/gi";
import { FilterKey } from "../../../types";
import { FILTERS, TIER_CONFIG } from "../../../data";
import { CustomDropdown } from "./CustomDropdown";
import { triggerHaptic, getTier } from "../../../data/helpers";
import { ResponsiveToolbar } from "../shared/ResponsiveToolbar";
import { useUnits } from "../../../context/UnitContext";
import { getContrastTextColor } from "../shared/DiscordRolePill";

const SORT_OPTIONS = {
  "value-desc": "Value: High to Low",
  "value-asc": "Value: Low to High",
  "liq-desc": "Liquidity: High to Low",
  "liq-asc": "Liquidity: Low to High",
  "rarity-desc": "Rarity: Rarest First",
  "rarity-asc": "Rarity: Lowest First",
  "alpha-asc": "Alphabetical: A-Z",
};

const FILTER_OPTIONS = {
  all: "All Statuses",
  stable: "Stable",
  unstable: "Unstable",
  rising: "Rising",
  dropping: "Dropping",
  inflated: "Inflated",
  deflated: "Deflated",
  varies: "Varies",
  lowballed: "Lowballed",
  highballed: "Highballed",
  gatekept: "Gatekept",
  collectible: "Collectible",
  hyped: "Hyped",
  manipulated: "Manipulated",
  "black-marketed": "Black Market",
};

const TIER_TAB_CHAOS = [
  "md:-rotate-[0.7deg]",
  "md:rotate-[0.6deg]",
  "md:-rotate-[0.45deg]",
  "md:rotate-[0.65deg]",
  "md:-rotate-[0.55deg]",
];

interface CanvasControlsProps {
  activeTierFilter: FilterKey;
  setActiveTierFilter: (f: FilterKey) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  deferredSearchQuery: string;
  hasFiltersApplied: boolean;
  handleResetFilters: () => void;
  statusFilter: string;
  setStatusFilter: (s: string) => void;
  sortMode: string;
  setSortMode: (s: string) => void;
  viewMode: "grid" | "list" | "compact";
  setViewMode: (v: "grid" | "list" | "compact") => void;
  isSelectMode: boolean;
  setIsSelectMode: (v: boolean) => void;
}

export function CanvasControls({
  activeTierFilter,
  setActiveTierFilter,
  searchQuery,
  setSearchQuery,
  deferredSearchQuery,
  hasFiltersApplied,
  handleResetFilters,
  statusFilter,
  setStatusFilter,
  sortMode,
  setSortMode,
  viewMode,
  setViewMode,
  isSelectMode,
  setIsSelectMode,
}: CanvasControlsProps) {
  const FilterNodes = (
    <>
      <CustomDropdown
        icon={Filter}
        value={statusFilter}
        options={FILTER_OPTIONS}
        onChange={(s) => {
          triggerHaptic("light");
          setStatusFilter(s);
          if (s !== "all")
            window.dispatchEvent(new Event("academy-used-filter"));
        }}
        defaultLabel="All Statuses"
        className="sm:min-w-[170px] md:min-w-[185px]"
      />
      <CustomDropdown
        icon={ArrowUpDown}
        value={sortMode}
        options={SORT_OPTIONS}
        onChange={(s) => {
          triggerHaptic("light");
          setSortMode(s);
        }}
        className="sm:min-w-[210px] md:min-w-[230px]"
      />
    </>
  );

  const ActionNodes = (
    <>
      <div className="flex gap-2 w-full md:w-auto px-0.5">
        <button
          type="button"
          onClick={() => {
            triggerHaptic("medium");
            setIsSelectMode(!isSelectMode);
          }}
          className={`p-skew p-hard-press flex items-center justify-center gap-1.5 px-4 h-[var(--ui-height-btn)] text-[11px] font-black italic uppercase tracking-wider border focus-visible:outline-none shrink-0 cursor-pointer flex-1 md:flex-none ${
            isSelectMode
              ? "bg-foreground text-background border-foreground p-hard-shadow-sm"
              : "bg-background text-foreground border-border-strong hover:bg-foreground hover:text-background hover:border-foreground"
          }`}
        >
          <span className="p-unskew flex items-center gap-1.5">
            <CheckSquare className="w-3.5 h-3.5" />
            <span>{isSelectMode ? "Cancel" : "Bulk Select"}</span>
          </span>
        </button>

        {hasFiltersApplied && (
          <button
            type="button"
            aria-label="Reset all filters"
            onClick={() => {
              triggerHaptic("medium");
              handleResetFilters();
            }}
            className="p-skew p-hard-press flex-shrink-0 flex items-center justify-center gap-1.5 px-3.5 h-[var(--ui-height-btn)] text-[11px] font-black italic uppercase tracking-wider text-white bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 cursor-pointer flex-1 md:flex-none"
            data-tooltip="Reset all filters"
            data-tooltip-side="bottom"
          >
            <span className="p-unskew flex items-center gap-1.5">
              <GiCrossMark className="w-3.5 h-3.5" />
              <span>Reset</span>
            </span>
          </button>
        )}
      </div>

      <div className="p-skew flex bg-background p-0.5 border border-border-strong ml-auto md:ml-0 h-[var(--ui-height-btn)]">
        <button
          type="button"
          onClick={() => {
            triggerHaptic("light");
            setViewMode("grid");
          }}
          aria-label="Grid View"
          data-tooltip="Grid View"
          data-tooltip-side="bottom"
          className={`px-2 transition-colors focus-visible:outline-none flex items-center justify-center h-full cursor-pointer ${
            viewMode === "grid"
              ? "bg-foreground text-background"
              : "text-muted-foreground hover:text-foreground hover:bg-card"
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5 p-unskew" />
        </button>
        <button
          type="button"
          onClick={() => {
            triggerHaptic("light");
            setViewMode("list");
          }}
          aria-label="List View"
          data-tooltip="List View"
          data-tooltip-side="bottom"
          className={`px-2 transition-colors focus-visible:outline-none flex items-center justify-center h-full cursor-pointer ${
            viewMode === "list"
              ? "bg-foreground text-background"
              : "text-muted-foreground hover:text-foreground hover:bg-card"
          }`}
        >
          <List className="w-3.5 h-3.5 p-unskew" />
        </button>
        <button
          type="button"
          onClick={() => {
            triggerHaptic("light");
            setViewMode("compact");
          }}
          aria-label="Compact View"
          data-tooltip="Compact View"
          data-tooltip-side="bottom"
          className={`hidden md:flex px-2.5 transition-colors focus-visible:outline-none items-center justify-center h-full cursor-pointer ${
            viewMode === "compact"
              ? "bg-foreground text-background"
              : "text-muted-foreground hover:text-foreground hover:bg-card"
          }`}
        >
          <AlignJustify className="w-3.5 h-3.5 p-unskew" />
        </button>
      </div>
    </>
  );

  const { units, isLoading } = useUnits();

  const hasNewUnits = isLoading || units.some((u) => getTier(u) === "New");
  const visibleFilters = FILTERS.filter((f) => f !== "New" || hasNewUnits);

  return (
    <div className="flex flex-col w-full bg-card border-b border-border-strong">
      {/* Mobile & Tablet Inline Search Bar (< lg) so phone/tablet users never miss unit search */}
      <div className="lg:hidden px-[var(--panel-p)] pt-2.5 pb-2 bg-background/95 p-halftone border-b border-border-strong">
        <div className="flex items-center bg-card rounded-[2px] px-3 h-9 w-full border border-border-strong focus-within:border-foreground focus-within:ring-1 focus-within:ring-foreground/25 transition-[border-color,box-shadow] gap-2">
          <Search
            className="w-4 h-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search unit or anime name..."
            aria-label="Search units"
            className="bg-transparent text-[13px] font-medium text-foreground w-full h-full outline-none focus-visible:outline-none placeholder:text-muted-foreground min-w-0"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                triggerHaptic("light");
                setSearchQuery("");
              }}
              className="p-1 text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Row 1: Coordinated-Chaos Tier Filter Strip + Units Counter */}
      <div className="flex w-full overflow-x-auto hide-scrollbar px-[var(--panel-p)] py-2 items-center justify-between gap-3 bg-background/95 p-halftone border-b border-border-strong">
        <div className="flex gap-1.5 overflow-x-auto hide-scrollbar shrink-0 h-[var(--ui-height-input)] items-center px-1.5">
          {visibleFilters.map((f, idx) => {
            const isActive = activeTierFilter === f && !deferredSearchQuery;
            const pillColor = TIER_CONFIG[f]?.badgeColor || "#71717a";
            const isNeutral = f === "All";
            const contrast = isNeutral
              ? "var(--background)"
              : getContrastTextColor(pillColor);

            return (
              <button
                key={f}
                type="button"
                onClick={() => {
                  triggerHaptic("light");
                  if (searchQuery) {
                    setSearchQuery("");
                  }
                  setActiveTierFilter(f);
                  if (f !== "All")
                    window.dispatchEvent(new Event("academy-used-filter"));
                }}
                className={`p-skew p-hard-press px-3.5 h-[28px] text-[11px] font-black italic tracking-wider uppercase whitespace-nowrap focus-visible:outline-none shrink-0 cursor-pointer flex items-center justify-center border ${
                  TIER_TAB_CHAOS[idx % TIER_TAB_CHAOS.length]
                } ${
                  isActive
                    ? isNeutral
                      ? "bg-foreground text-background border-foreground p-hard-shadow-sm"
                      : "p-hard-shadow-sm"
                    : "bg-card text-muted-foreground border-border-strong hover:text-foreground hover:border-foreground"
                }`}
                style={
                  isActive && !isNeutral
                    ? {
                        backgroundColor: pillColor,
                        color: contrast,
                        borderColor:
                          contrast === "#000000"
                            ? "rgba(0,0,0,0.3)"
                            : "rgba(255,255,255,0.28)",
                      }
                    : undefined
                }
              >
                <span className="p-unskew flex items-center gap-1.5 leading-none">
                  {!isActive && !isNeutral && (
                    <span
                      aria-hidden="true"
                      className="w-1.5 h-1.5 rotate-45 shrink-0"
                      style={{ backgroundColor: pillColor }}
                    />
                  )}
                  <span>{f}</span>
                </span>
              </button>
            );
          })}

          <div className="p-skew bg-card border border-border-strong px-3 h-[28px] flex items-center shrink-0 ml-2 md:rotate-[0.6deg]">
            <span className="p-unskew block text-[10px] font-black italic uppercase tracking-wider text-muted-foreground font-mono whitespace-nowrap tabular-nums">
              UNITS <span className="text-foreground">{units.length}</span>
            </span>
          </div>
        </div>
      </div>

      <ResponsiveToolbar
        title="List Controls"
        filterNodes={FilterNodes}
        actionNodes={ActionNodes}
        className="!border-none !shadow-none !bg-card/95"
      />
    </div>
  );
}
