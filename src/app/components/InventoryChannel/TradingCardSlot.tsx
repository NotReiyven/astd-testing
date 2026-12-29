import React, { memo } from "react";
import { GiPadlock, GiChest } from "react-icons/gi";
import { InventoryItem } from "../../../store/useInventoryStore";
import { MasterUnit } from "../../../types";
import { TIER_CONFIG, getTier, GRID_STATUS_CFG, getObtainability } from "../../../data";
import { getUnitConservativeValue } from "./inventoryUtils";
import { JargonWrap } from "../shared/Formatters";
import { UnitAvatar } from "../shared/UnitAvatar";
import { useTradeStore } from "../../../store/useTradeStore";
import { BrandLogo } from "../shared/BrandLogo";

const SLOT_CHAOS = [
  "md:-rotate-[0.6deg]",
  "md:rotate-[0.5deg]",
  "md:-rotate-[0.3deg]",
  "md:rotate-[0.65deg]",
  "md:-rotate-[0.45deg]",
  "md:rotate-[0.25deg]",
];

const IconPlus = ({ className }: { className?: string }) => (
  <svg
    className={className}
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2.5}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);

const IconMinus = ({ className }: { className?: string }) => (
  <svg
    className={className}
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2.5}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);

const IconCheck = ({
  className,
  strokeWidth = 3,
}: {
  className?: string;
  strokeWidth?: number;
}) => (
  <svg
    className={className}
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

interface TradingCardSlotProps {
  item: InventoryItem;
  master: MasterUnit;
  index?: number;
  onInspect: (item: InventoryItem, master: MasterUnit) => void;
  isSelectMode: boolean;
  isSelected: boolean;
  toggleSelect: (item: InventoryItem) => void;
  stagedGiveQty: number;
  stagedGetQty: number;
  onQtyChange: (unitId: string, delta: number) => void;
  isReadOnly?: boolean;
  isWishlist?: boolean;
  onQuickTransfer?: (unitId: string) => void;
}

export const getStatColor = (label: string, value: number | string) => {
  if (label === "R") {
    const numVal = Number(value) || 0;
    if (numVal >= 19) return "#4DB6AC";
    if (numVal >= 9) return "#81C784";
    if (numVal >= 6) return "#FFB74D";
    return "var(--destructive)";
  }
  if (label === "L") {
    const stringVal = String(value).toLowerCase();
    if (stringVal === "high") return "#4DB6AC";
    if (stringVal === "average") return "var(--muted-foreground)";
    return "var(--destructive)";
  }
  return "var(--foreground)";
};

export const TradingCardSlot = memo(
  ({
    item,
    master,
    index = 0,
    onInspect,
    isSelectMode,
    isSelected,
    toggleSelect,
    stagedGiveQty,
    stagedGetQty,
    onQtyChange,
    isReadOnly,
    isWishlist,
    onQuickTransfer,
  }: TradingCardSlotProps) => {
    const tierKey = getTier(master);
    const tierColor = TIER_CONFIG[tierKey]?.badgeColor || "#71717a";
    const dropCfg = master.status
      ? GRID_STATUS_CFG[master.status as keyof typeof GRID_STATUS_CFG]
      : null;

    const giveItems = useTradeStore((state) => state.giveItems);
    const getItems = useTradeStore((state) => state.getItems);
    const isInTrade =
      giveItems.some((c) => c.id === master.id) ||
      getItems.some((c) => c.id === master.id);

    const totalStaged = stagedGiveQty + stagedGetQty;
    const isFullyStaged = totalStaged >= item.quantity;

    const displayVal =
      master.value === "owner" ||
      master.valueDisplay === "Owner's Choice" ||
      master.valueDisplay === "O/C"
        ? "Owner's Choice"
        : master.valueDisplay && master.valueDisplay !== "N/A"
        ? master.valueDisplay
        : (getUnitConservativeValue(master) || "N/A").toLocaleString();

    const obtainability = getObtainability(master);
    const tiltClass = SLOT_CHAOS[index % SLOT_CHAOS.length];

    const handleDragStart = (e: React.DragEvent) => {
      if (item.is_pinned || isSelectMode || isReadOnly || isWishlist) {
        e.preventDefault();
        return;
      }
      const numericValue =
        typeof master.value === "number" ? master.value : master.valueMin || 0;
      const popupUnit = {
        id: master.id,
        name: master.name,
        subtitle: master.subtitle,
        value: numericValue,
      };
      e.dataTransfer.setData("unit", JSON.stringify(popupUnit));
      e.dataTransfer.effectAllowed = "copy";
    };

    const handleClick = () => {
      if (isSelectMode) toggleSelect(item);
      else onInspect(item, master);
    };

    const liqString = String(master.liquidity || "Average");
    const liqDisplay =
      liqString.toLowerCase() === "black marketed"
        ? "BM"
        : liqString.toUpperCase();
    const rarityDisplay =
      (Number(master.rarity) || 0) % 1 === 0
        ? String(master.rarity || 0)
        : Number(master.rarity).toFixed(1);

    return (
      <div
        onClick={handleClick}
        draggable={!item.is_pinned && !isSelectMode && !isReadOnly && !isWishlist}
        onDragStart={handleDragStart}
        className={`group relative flex flex-col h-full bg-card p-cut-sm border-2 p-zine-hover cursor-pointer overflow-hidden will-change-transform ${
          isSelected
            ? "border-foreground ring-1 ring-foreground rotate-0 shadow-[4px_4px_0_color-mix(in_srgb,var(--foreground)_32%,transparent)]"
            : isFullyStaged && !isWishlist
            ? `border-border opacity-50 ${tiltClass}`
            : `border-border-strong ${tiltClass}`
        }`}
      >
        {/* Slide-out quick qty rail */}
        {!isSelectMode && !isReadOnly && !isWishlist && (
          <div
            className="absolute top-0 bottom-[38%] left-0 w-8 bg-card/95 border-r border-border-strong flex flex-col justify-center items-center py-2 gap-1.5 [transform:translate3d(-100%,0,0)] group-hover:[transform:translate3d(0,0,0)] opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform z-50"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => onQtyChange(item.unit_id, 1)}
              aria-label="Increase quantity"
              className="w-6 h-6 flex items-center justify-center bg-background border border-border-strong hover:bg-foreground hover:text-background rounded-[2px] transition-colors focus-visible:outline-none cursor-pointer"
            >
              <IconPlus className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono font-black text-[11px] text-foreground py-0.5 tabular-nums">
              {item.quantity}
            </span>
            <button
              type="button"
              onClick={() => onQtyChange(item.unit_id, -1)}
              aria-label="Decrease quantity"
              className="w-6 h-6 flex items-center justify-center bg-background border border-border-strong hover:bg-[#b91c1c] hover:text-white hover:border-[#b91c1c] rounded-[2px] transition-colors focus-visible:outline-none cursor-pointer"
            >
              <IconMinus className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Selected sharp diamond check */}
        {isSelected && (
          <div className="absolute top-2.5 left-2.5 z-50 bg-foreground text-background border border-background/50 w-6 h-6 game-diamond flex items-center justify-center drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]">
            <IconCheck className="w-3.5 h-3.5 game-undiamond" strokeWidth={3.5} />
          </div>
        )}

        <div
          className="relative w-full overflow-hidden flex-shrink-0 bg-[#0b0c0e]"
          style={{ aspectRatio: "1/1", transform: "translateZ(0)" }}
        >
          {/* Bottom vignette blending portrait into card */}
          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-card via-card/75 to-transparent pointer-events-none z-20" />

          {/* Corner registration mark */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1.5 left-1.5 w-2.5 h-2.5 border-t border-l border-white/40 z-30"
          />

          {/* Top-right skewed badges (Obtainability + Lock + Qty) */}
          <div className="absolute top-2 right-2.5 z-40 flex items-center gap-1.5">
            <span className="game-skew inline-flex items-center px-2 py-1 rounded-[2px] bg-[#0a0a0a]/90 text-white font-mono text-[8.5px] font-black uppercase tracking-wider leading-none shadow-sm select-none">
              <span className="game-unskew flex items-center gap-1.5">
                <span
                  className={`w-1.5 h-1.5 rotate-45 shrink-0 ${
                    obtainability === "UNOB" ? "bg-[#ef4444]" : "bg-[#22c55e]"
                  }`}
                />
                <span className="game-text-outline">{obtainability}</span>
              </span>
            </span>

            {item.is_pinned && !isReadOnly && !isWishlist && (
              <div
                className="p-skew bg-black/85 border border-[#FAA61A]/60 text-[#FAA61A] px-1 py-0.5 flex items-center justify-center"
                title="Locked"
              >
                <GiPadlock className="w-3 h-3 fill-current p-unskew" />
              </div>
            )}
            {!isWishlist && (
              <div className="p-skew bg-foreground text-background font-mono font-black text-[10px] px-2 py-1 leading-none border border-background/25">
                <span className="p-unskew block tabular-nums">
                  ×{item.quantity}
                </span>
              </div>
            )}
          </div>

          {/* Overlaid Nameplate at portrait bottom edge */}
          <div className="absolute inset-x-0 bottom-0 px-2.5 pb-2 z-30 pointer-events-none">
            <h3 className="text-[13px] md:text-[13.5px] font-black italic uppercase tracking-tight leading-tight text-white game-text-outline line-clamp-2">
              {master.name}
            </h3>
            {master.subtitle && (
              <p className="text-[10px] font-semibold truncate text-white/80 game-text-outline mt-0.5">
                {master.subtitle}
              </p>
            )}
          </div>

          <UnitAvatar
            unitId={master.id}
            unitName={master.name}
            imageUrl={master.imageUrl}
            fallbackClassName="absolute inset-0 flex items-center justify-center text-white font-black text-4xl z-0"
            imageClassName="absolute inset-0 w-full h-full object-cover z-10 bg-transparent transition-transform duration-200 group-hover:scale-105"
          />

          {isInTrade && !isSelectMode && (
            <div className="absolute inset-0 bg-background/80 p-halftone z-[25] flex flex-col items-center justify-center pointer-events-none gap-2">
              <div className="game-diamond bg-foreground text-background border border-background/40 w-8 h-8 flex items-center justify-center drop-shadow-[0_3px_8px_rgba(0,0,0,0.45)]">
                <IconCheck className="w-4 h-4 game-undiamond text-success" strokeWidth={4} />
              </div>
              <span className="p-skew bg-foreground text-background px-2 py-0.5 text-[9px] font-mono font-black tracking-[0.18em] uppercase">
                <span className="p-unskew block">In Trade</span>
              </span>
            </div>
          )}

          {isWishlist && !isSelectMode && !isReadOnly && (
            <div className="absolute inset-0 bg-black/78 opacity-0 group-hover:opacity-100 transition-opacity duration-150 z-40 flex items-center justify-center p-4">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickTransfer?.(item.unit_id);
                }}
                className="p-skew p-hard-press p-hard-shadow-sm w-full bg-foreground text-background text-[11px] font-black italic uppercase tracking-wider py-2 flex items-center justify-center gap-1.5 cursor-pointer border border-foreground"
              >
                <span className="p-unskew flex items-center gap-1.5">
                  <GiChest className="w-3.5 h-3.5 shrink-0" />
                  <span className="leading-none">To Vault</span>
                </span>
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-col flex-1 px-2.5 pt-2 pb-2.5 gap-2 relative z-10 bg-card overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute -right-4 -bottom-4 opacity-[0.065] -rotate-12 z-0 text-foreground"
          >
            <BrandLogo className="w-24 h-24" />
          </div>

          {dropCfg && !isSelected && (
            <div className="relative z-10 flex items-center">
              <div
                className="game-skew game-sheen inline-flex items-center px-2 py-0.5 rounded-[2px] font-mono font-bold tracking-wider uppercase text-[9px] select-none transition-transform duration-150 hover:scale-105"
                style={{
                  background: dropCfg.bg,
                  border: `1px solid ${dropCfg.border}`,
                  color: "#ffffff",
                  boxShadow: `inset 0 1px 0 rgba(255,255,255,0.25), 0 2px 6px color-mix(in srgb, ${dropCfg.bg} 35%, transparent)`,
                }}
              >
                <span className="game-unskew leading-none game-text-outline">
                  {dropCfg.label}
                </span>
              </div>
            </div>
          )}

          <div className="relative z-10 mt-auto flex flex-col gap-2 pt-0.5 w-full">
            <div className="relative px-1.5 py-1 w-full min-w-0">
              <span className="text-[8px] font-mono font-bold uppercase tracking-[0.18em] text-muted-foreground block leading-none mb-0.5">
                Value
              </span>
              {displayVal === "Owner's Choice" ? (
                <span className="text-[13px] md:text-[14.5px] tracking-tight truncate block w-fit">
                  <JargonWrap
                    title="Owner's Choice (O/C)"
                    tip="This unit is so rare the owner dictates the price. Value depends entirely on what they want."
                  >
                    <span className="bg-gradient-to-r from-[#c084fc] via-[#f472b6] to-[#fbbf24] bg-clip-text text-transparent font-black italic tracking-tight">
                      Owner's Choice
                    </span>
                  </JargonWrap>
                </span>
              ) : (
                <span className="text-[14px] md:text-[16.5px] font-black italic tracking-tight tabular-nums text-foreground font-mono block w-full truncate leading-tight">
                  {displayVal}
                </span>
              )}
              <div
                className="absolute left-0 right-0 bottom-0 h-[1.5px] pointer-events-none"
                style={{
                  background: `linear-gradient(90deg, ${tierColor} 0%, var(--border) 75%, transparent 100%)`,
                }}
              />
            </div>

            <div className="grid grid-cols-2 divide-x divide-border border-t border-border-strong pt-1.5 font-mono min-w-0">
              <div className="flex flex-col pr-2 min-w-0 overflow-hidden">
                <span className="text-[8.5px] font-bold uppercase tracking-wider text-muted-foreground truncate">
                  Rarity
                </span>
                <span className="text-[10.5px] font-black text-foreground truncate tabular-nums">
                  {rarityDisplay}
                </span>
              </div>
              <div className="flex flex-col pl-2 min-w-0 overflow-hidden">
                <span className="text-[8.5px] font-bold uppercase tracking-wider text-muted-foreground truncate">
                  Liq
                </span>
                <span className="text-[10.5px] font-black text-foreground truncate">
                  {liqDisplay}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
);
