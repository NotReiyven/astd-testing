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
    const tierColor = TIER_CONFIG[tierKey]?.badgeColor || "var(--primary)";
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

    const handleDragStart = (e: React.DragEvent) => {
      if (
        item.is_pinned ||
        isSelectMode ||
        isReadOnly ||
        isWishlist
      ) {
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
        draggable={
          !item.is_pinned &&
          !isSelectMode &&
          !isReadOnly &&
          !isWishlist
        }
        onDragStart={handleDragStart}
        className={`group relative flex flex-col h-full bg-card game-chamfer border-[3px] transition-[border-color,box-shadow,transform,opacity] duration-200 cursor-pointer overflow-hidden will-change-transform ${
          isSelected
            ? "border-primary ring-2 ring-primary scale-[0.98]"
            : isFullyStaged && !isWishlist
            ? "border-border opacity-50 hover:border-muted-foreground"
            : "hover:-translate-y-1 hover:shadow-xl"
        }`}
        style={{
          borderColor: !isSelected && !(isFullyStaged && !isWishlist) ? `${tierColor}45` : undefined,
        }}
      >
        {!isSelectMode && !isReadOnly && !isWishlist && (
          <div
            className="absolute top-0 bottom-[35%] left-0 w-8 bg-card/95 border-r border-border flex flex-col justify-center items-center py-2 gap-2 [transform:translate3d(-100%,0,0)] group-hover:[transform:translate3d(0,0,0)] opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform z-50 rounded-br-[8px]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => onQtyChange(item.unit_id, 1)}
              aria-label="Increase quantity"
              className="w-6 h-6 flex items-center justify-center bg-muted hover:bg-primary/20 hover:text-primary rounded-[4px] transition-colors focus-visible:outline-none cursor-pointer"
            >
              <IconPlus className="w-4 h-4" />
            </button>
            <span className="font-mono font-bold text-[11px] text-foreground py-1">
              {item.quantity}
            </span>
            <button
              onClick={() => onQtyChange(item.unit_id, -1)}
              aria-label="Decrease quantity"
              className="w-6 h-6 flex items-center justify-center bg-muted hover:bg-destructive/20 hover:text-destructive rounded-[4px] transition-colors focus-visible:outline-none cursor-pointer"
            >
              <IconMinus className="w-4 h-4" />
            </button>
          </div>
        )}

        {isSelected && (
          <div className="absolute top-2 right-2 z-50 bg-primary text-primary-foreground w-6 h-6 rounded-full flex items-center justify-center shadow-md">
            <IconCheck className="w-4 h-4" strokeWidth={3} />
          </div>
        )}

        <div
          className="relative w-full overflow-hidden flex-shrink-0 bg-[#0b0c0e]"
          style={{ aspectRatio: "1/1", transform: "translateZ(0)" }}
        >
          {/* Bottom vignette blending portrait into the nameplate */}
          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-card via-card/70 to-transparent pointer-events-none z-20" />

          {/* Top-left hexagonal tier crest */}
          <div
            className="absolute top-2 left-2.5 z-30 inline-flex items-center gap-1.5 px-3 py-1 bg-[#0b0d17]/85 shadow-md pointer-events-none select-none"
            style={{
              clipPath: "polygon(7px 0, calc(100% - 7px) 0, 100% 50%, calc(100% - 7px) 100%, 7px 100%, 0 50%)",
            }}
          >
            <span
              className="w-2 h-2 rotate-45 shrink-0"
              style={{ backgroundColor: tierColor }}
            />
            <span className="text-[10.5px] font-black italic uppercase tracking-wider text-white game-text-outline leading-none">
              {tierKey}
            </span>
          </div>

          {/* Top-right skewed badges (Obtainability + Lock + Qty) */}
          <div className="absolute top-2 right-2.5 z-50 flex items-center gap-1.5">
            <span className="game-skew inline-flex items-center px-2 py-1 rounded-[2px] bg-[#0b0d17]/85 text-white font-mono text-[9px] font-black uppercase tracking-wider leading-none shadow-sm select-none">
              <span className="game-unskew flex items-center gap-1.5">
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    obtainability === "UNOB" ? "bg-[#ef4444]" : "bg-[#22c55e]"
                  }`}
                />
                <span className="game-text-outline">{obtainability}</span>
              </span>
            </span>

            {item.is_pinned && !isReadOnly && !isWishlist && (
              <div
                className="text-[#FAA61A] game-text-outline flex items-center justify-center"
                title="Locked"
              >
                <GiPadlock className="w-3.5 h-3.5 fill-current" />
              </div>
            )}
            {!isWishlist && (
              <div className="game-skew bg-[#0b0d17]/85 text-white font-mono font-black text-[10px] px-2 py-1 rounded-[2px] shadow-sm leading-none">
                <span className="game-unskew block game-text-outline">
                  x{item.quantity}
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
            imageClassName="absolute inset-0 w-full h-full object-cover z-10 bg-transparent"
          />

          {isInTrade && !isSelectMode && (
            <div className="absolute inset-0 bg-background/75 z-[25] flex flex-col items-center justify-center pointer-events-none">
              <div className="bg-[#23a559] text-white rounded-full p-2 shadow-lg mb-1 border border-white/10">
                <IconCheck className="w-5 h-5" strokeWidth={4} />
              </div>
              <span className="text-[10px] font-black tracking-[0.2em] uppercase text-white drop-shadow-md">
                In Trade
              </span>
            </div>
          )}

          {isWishlist && !isSelectMode && !isReadOnly && (
            <div className="absolute inset-0 bg-black/70 opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-40 flex items-center justify-center p-4">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickTransfer?.(item.unit_id);
                }}
                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground text-[11px] font-bold py-2 rounded-[4px] shadow-sm flex items-center justify-center gap-1.5 transition-transform active:scale-95 cursor-pointer"
              >
                <GiChest className="w-3.5 h-3.5 shrink-0" />
                <span className="leading-none">To Vault</span>
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-col flex-1 px-2.5 pt-1.5 pb-2.5 gap-2 relative z-10 bg-card overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute -right-4 -bottom-4 opacity-[0.11] -rotate-12 z-0"
            style={{ color: tierColor }}
          >
            <BrandLogo className="w-28 h-28" />
          </div>

          {dropCfg && !isSelected && (
            <div className="relative z-10 flex items-center">
              <div
                className="game-skew game-sheen inline-flex items-center px-2 py-0.5 rounded-[2px] font-mono font-bold tracking-wider uppercase text-[9.5px] select-none transition-transform duration-150 hover:scale-105"
                style={{
                  background: dropCfg.bg,
                  border: `1px solid ${dropCfg.border}`,
                  color: "#ffffff",
                  boxShadow: `inset 0 1px 0 rgba(255,255,255,0.25), 0 2px 8px color-mix(in srgb, ${dropCfg.bg} 35%, transparent)`,
                }}
              >
                <span className="game-unskew leading-none game-text-outline">{dropCfg.label}</span>
              </div>
            </div>
          )}

          <div className="relative z-10 mt-auto flex flex-col gap-2 pt-1 w-full">
            <div
              className="pl-2.5 border-l-[4px] w-full min-w-0"
              style={{ borderColor: tierColor }}
            >
              {displayVal === "Owner's Choice" ? (
                <span className="text-[13px] md:text-[15px] font-black tracking-tight truncate block w-fit bg-foreground text-background px-1.5 py-0.5 rounded-[2px] uppercase">
                  <JargonWrap
                    title="Owner's Choice (O/C)"
                    tip="This unit is so rare the owner dictates the price. Value depends entirely on what they want."
                  >
                    Owner's Choice
                  </JargonWrap>
                </span>
              ) : (
                <span className="text-[14px] md:text-[17px] font-black tracking-tighter tabular-nums text-foreground font-mono block w-full truncate">
                  {displayVal}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 border-t-[3px] border-border/75 pt-2 font-mono min-w-0">
              <div className="flex flex-col pr-2 min-w-0 overflow-hidden">
                <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground truncate">
                  Rarity
                </span>
                <span className="text-[10.5px] sm:text-[11px] font-black text-foreground truncate">
                  {rarityDisplay}
                </span>
              </div>
              <div className="flex flex-col pl-2 min-w-0 overflow-hidden">
                <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground truncate">
                  Liquidity
                </span>
                <span className="text-[10.5px] sm:text-[11px] font-black text-foreground truncate">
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
