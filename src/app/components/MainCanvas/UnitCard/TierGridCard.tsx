// ================================================
// FILE: src/app/components/MainCanvas/UnitCard/TierGridCard.tsx
// ================================================

import React, { useState, useEffect, memo, useRef } from "react";
import { createPortal } from "react-dom";
import {
  GiPayMoney,
  GiReceiveMoney,
  GiHourglass,
  GiChest,
  GiCheckMark,
  GiSpinningBlades,
  GiMegaphone,
} from "react-icons/gi";
import { FiCopy } from "react-icons/fi";
import { PopupUnit, GridUnit, MasterUnit } from "../../../../types";
import {
  getTier,
  TIER_CONFIG,
  getObtainability,
  getProxyImage,
  GRID_STATUS_CFG,
  THEORY_RARITY_SCALE,
  THEORY_LIQUIDITY_SCALE,
  getRarityTooltip,
  getLiquidityTooltip,
  getObtainabilityTooltip,
} from "../../../../data";
import {
  getAvatarStyle,
  getInitials,
} from "../../TradeAnalyzer/summaryUtils";
import { useTradeStore } from "../../../../store/useTradeStore";
import { useHistoryModalStore } from "../../../../store/useHistoryModalStore";
import { triggerHaptic, copyTextWithFallback } from "../../../../data/helpers";
import { useAuthStore } from "../../../../store/useAuthStore";
import { useInventoryStore } from "../../../../store/useInventoryStore";
import {
  HighlightText,
  NoticeTooltip,
} from "../../shared/Formatters";
import { GridValueDisplay } from "./GridValueDisplay";
import { useToastStore } from "../../../../store/useToastStore";
import { BrandLogo } from "../../shared/BrandLogo";
import { logger } from "../../../../lib/logger";
import { UnitImageLightbox } from "../../shared/UnitImageLightbox";

const BLANK_PIXEL =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

const FAILED_IMAGE_URLS = new Set<string>();
const getFallbackUrl = (_unitId: string): string => BLANK_PIXEL;

function handleCardImageError(
  e: React.SyntheticEvent<HTMLImageElement>,
  primaryUrl: string,
  _fallbackUrl: string
) {
  const img = e.currentTarget;
  const stage = img.dataset.fb;

  if (stage === "1") {
    FAILED_IMAGE_URLS.add(primaryUrl);
    img.dataset.fb = "2";
    img.style.opacity = "0";
    img.src = BLANK_PIXEL;
    return;
  }

  FAILED_IMAGE_URLS.add(primaryUrl);
  img.dataset.fb = "1";
  img.style.opacity = "0";
  img.src = BLANK_PIXEL;
}

const CardImage = memo(function CardImage({
  unitId,
  unitName,
  initialsClassName = "text-4xl md:text-6xl",
}: {
  unitId: string;
  unitName: string;
  initialsClassName?: string;
}) {
  const primary = getProxyImage(unitId) as string;
  const fallback = getFallbackUrl(unitId);
  const primaryFailed = FAILED_IMAGE_URLS.has(primary);

  const src = !primaryFailed
    ? primary
    : FAILED_IMAGE_URLS.has(fallback)
    ? BLANK_PIXEL
    : fallback;

  return (
    <>
      <div
        aria-hidden="true"
        className={`absolute inset-0 flex items-center justify-center text-white font-black tracking-tight z-0 opacity-20 select-none pointer-events-none ${initialsClassName}`}
        style={getAvatarStyle(unitName)}
      >
        {getInitials(unitName)}
      </div>
      <img
        src={src}
        alt={unitName}
        width={150}
        height={150}
        decoding="async"
        data-fb={primaryFailed ? "1" : undefined}
        onError={(e) => handleCardImageError(e, primary, fallback)}
        className="absolute inset-0 w-full h-full object-cover z-10 bg-[#0b0c0e]"
        style={{
          objectPosition: "center 15%",
          opacity: src === BLANK_PIXEL ? 0 : undefined,
        }}
      />
    </>
  );
});

export function GridStatusBadge({ status }: { status: string }) {
  const c = GRID_STATUS_CFG[status as keyof typeof GRID_STATUS_CFG];
  const badgeRef = useRef<HTMLDivElement>(null);
  const [tipPos, setTipPos] = useState<{ x: number; y: number } | null>(null);

  if (!c) return null;

  const openTip = () => {
    const r = badgeRef.current?.getBoundingClientRect();
    if (!r) return;

    const tipWidth = 240;
    const padding = 16;
    let startX = r.left + r.width / 2;

    const leftEdge = startX - tipWidth / 2;
    const rightEdge = startX + tipWidth / 2;

    if (leftEdge < padding) {
      startX += padding - leftEdge;
    } else if (rightEdge > window.innerWidth - padding) {
      startX -= rightEdge - (window.innerWidth - padding);
    }

    setTipPos({ x: startX, y: r.top - 8 });
  };

  const toggleTip = (e?: React.MouseEvent | React.TouchEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (tipPos) setTipPos(null);
    else openTip();
  };

  return (
    <div
      ref={badgeRef}
      className="relative inline-flex cursor-help"
      data-tooltip={c.tip}
      onClick={toggleTip}
    >
      <div
        className="game-skew game-sheen inline-flex items-center px-2.5 py-0.5 rounded-[2px] font-mono font-bold tracking-wider uppercase text-[10px] select-none transition-transform duration-150 hover:scale-105"
        style={{
          background: c.bg,
          border: `1px solid ${c.border}`,
          color: "#ffffff",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.22), 0 2px 6px rgba(0,0,0,0.35)",
        }}
      >
        <span className="game-unskew leading-none game-text-outline">{c.label}</span>
      </div>

      {tipPos &&
        createPortal(
          <>
            <div
              className="md:hidden fixed inset-0 z-[99998]"
              onClick={(e) => {
                e.stopPropagation();
                setTipPos(null);
              }}
              onTouchStart={(e) => {
                e.stopPropagation();
                setTipPos(null);
              }}
            />
            <div
              className="md:hidden p-cut-sm px-3 py-2 pointer-events-none fixed z-[99999] shadow-2xl -translate-x-1/2 -translate-y-full border border-border-strong bg-popover"
              style={{
                top: tipPos.y,
                left: tipPos.x,
                minWidth: 210,
                maxWidth: 248,
              }}
            >
              <p className="text-[11px] font-semibold leading-snug text-foreground">
                {c.tip}
              </p>
            </div>
          </>,
          document.body
        )}
    </div>
  );
}

export function GridStatFooter({
  rarity,
  liquidity,
  onRarityClick,
  onLiquidityClick,
}: {
  rarity: number | string;
  liquidity: number | string;
  onRarityClick?: (e: React.MouseEvent) => void;
  onLiquidityClick?: (e: React.MouseEvent) => void;
}) {
  const numVal = Number(rarity) || 0;
  const rarityDisplay = numVal % 1 === 0 ? String(numVal) : numVal.toFixed(1);

  const liqStr = String(liquidity || "Average");
  const liqDisplay = liqStr.toLowerCase() === "black marketed" ? "BM" : liqStr;

  const rarityColor =
    THEORY_RARITY_SCALE.find((r) => r.val === Math.round(numVal))?.color ||
    "var(--foreground)";
  const liqColorObj = THEORY_LIQUIDITY_SCALE.find(
    (l) => l.val.toLowerCase() === liqStr.toLowerCase()
  );
  const liqColor = liqColorObj ? liqColorObj.color : "var(--foreground)";

  return (
    <div className="grid grid-cols-2 gap-2 pt-3 mt-3 border-t border-border/80 w-full font-mono">
      <div
        onClick={onRarityClick}
        className="flex flex-col bg-muted border border-transparent game-chamfer-sm px-2.5 py-1.5 transition-colors hover:border-muted-foreground cursor-pointer"
      >
        <span className="text-[11px] font-medium text-muted-foreground mb-0.5">
          Rarity
        </span>
        <span className="text-[13px] font-black" style={{ color: rarityColor }}>
          {rarityDisplay}
        </span>
      </div>

      <div
        onClick={onLiquidityClick}
        className="flex flex-col bg-muted border border-transparent game-chamfer-sm px-2.5 py-1.5 transition-colors hover:border-muted-foreground cursor-pointer"
      >
        <span className="text-[11px] font-medium text-muted-foreground mb-0.5">
          Liquidity
        </span>
        <span className="text-[12px] font-black truncate" style={{ color: liqColor }}>
          {liqDisplay}
        </span>
      </div>
    </div>
  );
}

interface TierGridCardProps {
  unit: GridUnit;
  searchQuery?: string;
  isSelectMode?: boolean;
  isSelected?: boolean;
  onToggleSelect?: (id: string) => void;
  index?: number;
}

const CARD_CHAOS = [
  "md:-rotate-[0.55deg]",
  "md:rotate-[0.45deg]",
  "md:-rotate-[0.3deg]",
  "md:rotate-[0.5deg]",
  "md:-rotate-[0.2deg]",
  "md:rotate-[0.35deg]",
];

function TierGridCardImpl({
  unit,
  searchQuery,
  isSelectMode,
  isSelected,
  onToggleSelect,
  index = 0,
}: TierGridCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isImageLightboxOpen, setIsImageLightboxOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isImageLightboxOpen) {
        e.preventDefault();
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [menuOpen, isImageLightboxOpen]);

  const addCard = useTradeStore((state) => state.addCard);
  const openModal = useHistoryModalStore((state) => state.openModal);
  const profile = useAuthStore((state) => state.profile);
  const addOrUpdateUnit = useInventoryStore((state) => state.addOrUpdateUnit);
  const addToast = useToastStore((state) => state.addToast);

  const isInTrade = useTradeStore(
    (s) =>
      s.giveItems.some((c) => c.id === unit.id) ||
      s.getItems.some((c) => c.id === unit.id)
  );

  const handleSaveToInventory = async () => {
    if (!profile) {
      useToastStore.getState().addToast(
        "Sign in with Discord to save units to your Vault.",
        "warning",
        {
          action: {
            label: "Login",
            onClick: () => {
              void useAuthStore.getState().loginWithDiscord();
            },
          },
        }
      );
      return;
    }

    setIsSaving(true);
    try {
      await addOrUpdateUnit(profile.id, unit.id, 1);
      useToastStore
        .getState()
        .addToast(`Added 1× ${unit.name} to your Vault.`, "success");
      setMenuOpen(false);
    } catch (err) {
      logger.error(
        "ASTD-INV-011",
        `Failed to save ${unit.name} to vault from TierGridCard`,
        {
          scope: "TierGridCard",
          action: "handleSaveToInventory",
          metadata: { unitId: unit.id },
          error: err,
        }
      );
      useToastStore
        .getState()
        .addToast(`Could not save ${unit.name} to your Vault. Try again.`, "error", {
          action: {
            label: "Retry",
            onClick: () => {
              void handleSaveToInventory();
            },
          },
        });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyName = async () => {
    triggerHaptic("light");
    const ok = await copyTextWithFallback(unit.name);
    if (ok) {
      addToast(`Copied "${unit.name}" to clipboard!`, "success");
    }
  };

  const numericValue =
    typeof unit.value === "number"
      ? unit.value
      : typeof unit.valueMin === "number" && unit.valueMin > 0
      ? unit.valueMin
      : 0;

  const popupUnit: PopupUnit = {
    id: unit.id,
    name: unit.name,
    subtitle: unit.subtitle,
    value: numericValue,
  };

  const obtainability = getObtainability(unit as MasterUnit);

  const handleAdd = (type: "give" | "get") => {
    addCard(type, { ...popupUnit, qty: 1 });
    window.dispatchEvent(
      new CustomEvent("trade-added", {
        detail: { name: popupUnit.name, type },
      })
    );
    setMenuOpen(false);
  };

  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData("unit", JSON.stringify(popupUnit));
    e.dataTransfer.effectAllowed = "copy";

    let ghost = document.getElementById("drag-ghost");
    if (!ghost) {
      ghost = document.createElement("div");
      ghost.id = "drag-ghost";
      ghost.style.position = "absolute";
      ghost.style.top = "-1000px";
      ghost.style.width = "1px";
      ghost.style.height = "1px";
      document.body.appendChild(ghost);
    }
    e.dataTransfer.setDragImage(ghost, 0, 0);
  };

  const handleCardClick = () => {
    triggerHaptic("light");
    if (isSelectMode && onToggleSelect) {
      onToggleSelect(unit.id);
      return;
    }
    setMenuOpen(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleCardClick();
    }
  };

  const tierKey = getTier(unit as MasterUnit);
  const tierColor = TIER_CONFIG[tierKey]?.badgeColor || "#71717a";
  const tiltClass = CARD_CHAOS[index % CARD_CHAOS.length];

  return (
    <>
      <div className="h-full touch-manipulation group/card">
        <div
          draggable={!isSelectMode}
          onDragStart={handleDragStart}
          onClick={handleCardClick}
          onKeyDown={handleKeyDown}
          role="button"
          tabIndex={0}
          aria-label={`${unit.name} - View details and actions`}
          onContextMenu={(e) => e.preventDefault()}
          className={`flex flex-col h-full p-cut-sm overflow-hidden cursor-pointer relative z-10 bg-card border-2 [contain:layout_style] p-zine-hover active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground ${
            isSelected
              ? "border-foreground ring-1 ring-foreground rotate-0 shadow-[4px_4px_0_color-mix(in_srgb,var(--foreground)_32%,transparent)]"
              : `border-border-strong ${tiltClass}`
          }`}
        >
          <div className="flex flex-col h-full overflow-hidden bg-card">
            <div
              className="relative w-full overflow-hidden flex-shrink-0 bg-[#0b0c0e]"
              style={{
                aspectRatio: "1/1",
                transform: "translateZ(0)",
              }}
            >
              <CardImage unitId={unit.id} unitName={unit.name} />

              {/* Bottom vignette blending portrait into the nameplate */}
              <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/95 via-black/65 to-transparent pointer-events-none z-20" />

              {/* Top-right skewed badges (Obtainability + Notice / Selected) */}
              <div className="absolute top-2 right-2 z-30 flex items-center gap-1.5">
                <span
                  data-tooltip={getObtainabilityTooltip(obtainability)}
                  className="game-skew inline-flex items-center px-2 py-1 rounded-[2px] bg-[#0a0a0a]/90 border border-white/15 text-white font-mono text-[9px] font-black uppercase tracking-wider leading-none shadow-sm select-none cursor-help"
                >
                  <span className="game-unskew flex items-center gap-1.5">
                    <span
                      className={`w-1.5 h-1.5 rotate-45 shrink-0 ${
                        obtainability === "UNOB" ? "bg-[#ef4444]" : "bg-[#22c55e]"
                      }`}
                    />
                    <span className="game-text-outline">{obtainability}</span>
                  </span>
                </span>

                {unit.notice && (
                  <div className="pointer-events-auto rounded-[2px] bg-[#0a0a0a]/90 border border-white/15 p-0.5 flex items-center justify-center shadow-sm hover:border-white/50 hover:scale-105 transition-[transform,border-color]">
                    <NoticeTooltip notice={unit.notice} />
                  </div>
                )}

                {isSelected && (
                  <div className="game-diamond bg-foreground text-background w-5 h-5 flex items-center justify-center shadow-[0_0_10px_rgba(255,255,255,0.4)] border border-white">
                    <GiCheckMark className="w-3 h-3 game-undiamond" />
                  </div>
                )}
              </div>

              {/* Overlaid Nameplate at portrait bottom edge */}
              <div className="absolute inset-x-0 bottom-0 px-2.5 pb-2 z-30 pointer-events-none">
                <h3 className="text-[14.5px] md:text-[15.5px] font-black italic uppercase tracking-tight leading-[1.12] text-white game-text-outline line-clamp-2">
                  <HighlightText query={searchQuery} text={unit.name} />
                </h3>
                {unit.subtitle && (
                  <p className="text-[11px] font-semibold truncate text-white/85 game-text-outline mt-0.5">
                    <HighlightText text={unit.subtitle} query={searchQuery} />
                  </p>
                )}
              </div>
            </div>

            {/* Lower Tactical Info Section */}
            <div className="flex flex-col flex-1 px-2.5 pt-2 pb-2.5 gap-2 relative z-10 bg-card overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none select-none absolute -right-5 -bottom-5 opacity-[0.065] -rotate-12 z-0"
                style={{ color: tierColor }}
              >
                <BrandLogo className="w-28 h-28" />
              </div>

              {/* Accent Tag */}
              {unit.status && (
                <div className="relative z-10 flex items-center min-h-[22px]">
                  <GridStatusBadge status={unit.status} />
                </div>
              )}

              {/* Clean Value + Stat Footer */}
              <div className="relative z-10 mt-auto flex flex-col gap-2 pt-0.5">
                <div
                  className="relative px-2.5 py-2 min-w-0 flex items-center justify-between gap-1 cursor-pointer game-chamfer-sm border border-border/50 hover:border-border-strong transition-colors"
                  onClick={(e) => {
                    e.stopPropagation();
                    openModal(unit.id, "value");
                  }}
                  style={{
                    background: `linear-gradient(95deg, ${tierColor}22 0%, ${tierColor}08 65%, transparent 100%)`,
                  }}
                >
                  <div className="flex flex-col min-w-0 flex-1">
                    <span className="font-mono text-[8px] font-bold uppercase tracking-[0.16em] text-muted-foreground leading-none mb-1">
                      Value
                    </span>
                    <GridValueDisplay unit={unit as GridUnit} />
                  </div>
                  <div
                    className="absolute left-0 right-0 bottom-0 h-[2px] pointer-events-none"
                    style={{
                      background: `linear-gradient(90deg, ${tierColor} 0%, transparent 100%)`,
                    }}
                  />
                </div>

                <div className="grid grid-cols-2 divide-x divide-border/75 border-t border-border-strong/75 pt-2 font-mono">
                  <button
                    type="button"
                    data-tooltip={getRarityTooltip(unit.rarity)}
                    onClick={(e) => {
                      e.stopPropagation();
                      openModal(unit.id, "rarity");
                    }}
                    className="text-left pr-2 flex flex-col cursor-pointer hover:opacity-80 transition-opacity"
                  >
                    <span className="text-[8.5px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                      Rarity
                    </span>
                    <span className="text-[11.5px] font-black text-foreground tabular-nums mt-0.5 leading-none">
                      {unit.rarity !== undefined && unit.rarity !== null ? unit.rarity : "N/A"}
                    </span>
                  </button>
                  <button
                    type="button"
                    data-tooltip={getLiquidityTooltip(unit.liquidity)}
                    onClick={(e) => {
                      e.stopPropagation();
                      openModal(unit.id, "liquidity");
                    }}
                    className="text-left pl-2.5 flex flex-col cursor-pointer hover:opacity-80 transition-opacity min-w-0"
                  >
                    <span className="text-[8.5px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                      Liquidity
                    </span>
                    <span className="text-[11.5px] font-black text-foreground truncate mt-0.5 leading-none">
                      {unit.liquidity || "Average"}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {isInTrade && !isSelectMode && (
              <div className="absolute inset-0 bg-[#0a0a0a]/88 z-[60] flex flex-col items-center justify-center pointer-events-none">
                <div className="game-diamond bg-foreground text-background w-8 h-8 flex items-center justify-center mb-2 border border-white/60">
                  <GiCheckMark className="w-3.5 h-3.5 game-undiamond" />
                </div>
                <span className="p-skew px-2.5 py-0.5 bg-foreground text-background text-[10px] font-mono font-black uppercase tracking-widest">
                  <span className="p-unskew block">In Trade</span>
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {menuOpen &&
        !isSelectMode &&
        createPortal(
          <div className="fixed inset-0 z-[1000000] flex flex-col justify-end md:justify-center md:items-center md:p-4">
            <div
              className="absolute inset-0 bg-black/82 p-slash-bg transition-opacity duration-150"
              onClick={() => setMenuOpen(false)}
            />

            <div className="relative w-full md:max-w-sm">
              <div
                aria-hidden="true"
                className="hidden md:block absolute inset-0 translate-x-[6px] translate-y-[6px] bg-foreground/15 border border-foreground/30 p-cut-sm pointer-events-none"
              />
              <div className="relative w-full bg-card p-cut-sm border-t md:border border-border-strong p-5 shadow-[0_32px_90px_-24px_rgba(0,0,0,0.9)] animate-slide-up md:animate-modal-pop overflow-hidden">
                <BrandLogo className="pointer-events-none absolute -right-8 -bottom-10 w-36 h-36 text-foreground/[0.04] -rotate-[12deg]" />
                <div className="md:hidden absolute top-3 left-1/2 -translate-x-1/2 w-12 h-1 bg-border-strong" />

                <div className="relative z-10 flex items-center justify-between mb-5 mt-2 md:mt-0 gap-3">
                <div className="flex items-center gap-3 min-w-0 pr-2">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic("light");
                      setIsImageLightboxOpen(true);
                    }}
                    title="Inspect full unit image"
                    aria-label={`Inspect full image for ${unit.name}`}
                    className="group w-12 h-12 rounded-[2px] overflow-hidden bg-muted border border-border-strong hover:border-foreground shrink-0 relative cursor-pointer transition-transform hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground"
                  >
                    <CardImage
                      unitId={unit.id}
                      unitName={unit.name}
                      initialsClassName="text-sm"
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/35 transition-colors z-20 flex items-center justify-center">
                      <svg
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="w-3.5 h-3.5 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow"
                      >
                        <path d="M10 2h4v4M14 2l-4.5 4.5M6 14H2v-4M2 14l4.5-4.5" />
                      </svg>
                    </div>
                  </button>

                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[15px] font-black italic uppercase text-foreground tracking-tight truncate">
                        {unit.name}
                      </span>
                      <button
                        onClick={handleCopyName}
                        className="p-1 rounded-[2px] text-muted-foreground hover:text-foreground hover:bg-popover transition-colors shrink-0 cursor-pointer"
                        title="Copy exact name"
                        aria-label="Copy unit name"
                      >
                        <FiCopy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-[11px] font-mono text-muted-foreground truncate">
                      {unit.subtitle}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close menu"
                  data-tooltip="Close"
                  className="game-diamond w-8 h-8 bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 text-white flex items-center justify-center shrink-0 focus-visible:outline-none transition-[transform,background-color] duration-150 active:scale-90 drop-shadow-[0_2px_5px_rgba(0,0,0,0.45)] cursor-pointer"
                >
                  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="w-3.5 h-3.5 game-undiamond">
                    <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
                  </svg>
                </button>
              </div>

              <div className="flex flex-col gap-2.5 px-1">
                <button
                  onClick={() => handleAdd("give")}
                  className="p-skew p-hard-press w-full flex items-center justify-center bg-popover hover:bg-foreground hover:text-background text-foreground border border-border-strong hover:border-foreground text-[11.5px] font-black uppercase tracking-wider h-[42px] focus-visible:outline-none cursor-pointer"
                >
                  <span className="p-unskew flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rotate-45 bg-[#FAA61A]" />
                    <GiPayMoney className="w-4 h-4" />
                    Add to 'You Give'
                  </span>
                </button>

                <button
                  onClick={() => handleAdd("get")}
                  className="p-skew p-hard-press w-full flex items-center justify-center bg-foreground text-background border border-foreground text-[11.5px] font-black uppercase tracking-wider h-[42px] focus-visible:outline-none p-hard-shadow-sm cursor-pointer"
                >
                  <span className="p-unskew flex items-center gap-2">
                    <GiReceiveMoney className="w-4 h-4" />
                    Add to 'You Get'
                  </span>
                </button>

                <button
                  onClick={handleSaveToInventory}
                  disabled={isSaving}
                  className="p-skew p-hard-press w-full flex items-center justify-center disabled:opacity-50 bg-popover hover:bg-foreground hover:text-background text-foreground border border-border-strong hover:border-foreground text-[11.5px] font-black uppercase tracking-wider h-[42px] focus-visible:outline-none cursor-pointer"
                >
                  <span className="p-unskew flex items-center gap-2">
                    {isSaving ? (
                      <GiSpinningBlades className="w-4 h-4 animate-spin" />
                    ) : (
                      <GiChest className="w-4 h-4" />
                    )}
                    {isSaving ? "Saving…" : "Save to My Inventory"}
                  </span>
                </button>

                <div className="grid grid-cols-2 gap-2 mt-0.5">
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      openModal(unit.id);
                    }}
                    className="p-skew p-hard-press flex items-center justify-center bg-background hover:bg-popover text-muted-foreground hover:text-foreground border border-border hover:border-border-strong text-[10.5px] font-black uppercase tracking-wider h-[40px] focus-visible:outline-none cursor-pointer"
                  >
                    <span className="p-unskew flex items-center gap-1.5">
                      <GiHourglass className="w-3.5 h-3.5 shrink-0" />
                      <span>History</span>
                    </span>
                  </button>

                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      window.document.dispatchEvent(
                        new CustomEvent("navigate", {
                          detail: `trading-ads?q=${encodeURIComponent(unit.name)}`,
                        })
                      );
                    }}
                    className="p-skew p-hard-press flex items-center justify-center bg-background hover:bg-popover text-muted-foreground hover:text-foreground border border-border hover:border-border-strong text-[10.5px] font-black uppercase tracking-wider h-[40px] focus-visible:outline-none cursor-pointer"
                  >
                    <span className="p-unskew flex items-center gap-1.5">
                      <GiMegaphone className="w-3.5 h-3.5 shrink-0" />
                      <span>Find Ads</span>
                    </span>
                  </button>
                </div>
              </div>

              <div className="w-full h-[env(safe-area-inset-bottom)] md:hidden mt-2" />
              </div>
            </div>
          </div>,
          document.body
        )}

      <UnitImageLightbox
        isOpen={isImageLightboxOpen}
        onClose={() => setIsImageLightboxOpen(false)}
        unitId={unit.id}
        unitName={unit.name}
        imageUrl={unit.imageUrl}
        tierKey={tierKey}
        tierColor={tierColor}
        status={unit.status}
        valueLabel={
          unit.valueDisplay ||
          (typeof unit.value === "number" ? unit.value.toLocaleString() : undefined)
        }
        obtainability={obtainability}
      />
    </>
  );
}

function areCardPropsEqual(prev: TierGridCardProps, next: TierGridCardProps) {
  const a = prev.unit;
  const b = next.unit;
  return (
    a.id === b.id &&
    a.value === b.value &&
    a.valueMin === b.valueMin &&
    a.valueDisplay === b.valueDisplay &&
    a.status === b.status &&
    a.rarity === b.rarity &&
    a.liquidity === b.liquidity &&
    a.notice === b.notice &&
    a.name === b.name &&
    a.subtitle === b.subtitle &&
    a.tier === b.tier &&
    a.obtainability === b.obtainability &&
    prev.isSelected === next.isSelected &&
    prev.isSelectMode === next.isSelectMode &&
    prev.searchQuery === next.searchQuery &&
    prev.onToggleSelect === next.onToggleSelect &&
    prev.index === next.index
  );
}

export const TierGridCard = memo(TierGridCardImpl, areCardPropsEqual);