import { memo, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  X,
  ArrowUpCircle,
  ArrowDownCircle,
  History,
  ArrowDown,
  ArrowUp,
  Loader2,
  Package,
  Megaphone,
} from "lucide-react";
import { PopupUnit, MasterUnit } from "../../../types";
import {
  GRID_STATUS_CFG,
  getTier,
  TIER_CONFIG,
  formatShortSubTier,
  getRarityTooltip,
  getLiquidityTooltip,
} from "../../../data";
import { useTradeStore } from "../../../store/useTradeStore";
import { useHistoryModalStore } from "../../../store/useHistoryModalStore";
import { triggerHaptic } from "../../../data/helpers";
import { HighlightText } from "./UnitGrid";
import { useAuthStore } from "../../../store/useAuthStore";
import { useInventoryStore } from "../../../store/useInventoryStore";
import { UnitAvatar } from "../shared/UnitAvatar";
import { BrandLogo } from "../shared/BrandLogo";
import { logger } from "../../../lib/logger";
import {
  usePrefersReducedMotion,
  MOTION_EASING_ARRAY,
} from "../../../lib/motionTokens";

const LIST_GRID_REGULAR =
  "md:grid md:grid-cols-[44px_minmax(180px,1fr)_116px_54px_68px_minmax(130px,220px)] lg:grid-cols-[44px_minmax(220px,1fr)_128px_58px_74px_minmax(180px,260px)] md:gap-3 lg:gap-4";
const LIST_GRID_COMPACT =
  "md:grid md:grid-cols-[minmax(180px,1fr)_116px_54px_68px_minmax(130px,220px)] lg:grid-cols-[minmax(220px,1fr)_128px_58px_74px_minmax(180px,260px)] md:gap-3 lg:gap-4";

const getStatColor = (label: string, value: number | string) => {
  if (label === "R") {
    const numVal = Number(value) || 0;
    if (numVal >= 19) return "#4DB6AC";
    if (numVal >= 9) return "#81C784";
    if (numVal >= 6) return "#FFB74D";
    return "var(--destructive)";
  }
  if (label === "L") {
    const stringVal = String(value).toLowerCase();
    if (stringVal.includes("high")) return "#4DB6AC";
    if (stringVal.includes("low")) return "var(--destructive)";
    return "var(--muted-foreground)";
  }
  return "var(--foreground)";
};

function formatLiquidityShort(value?: string | null): string {
  const s = String(value || "Average").toLowerCase();
  if (s.includes("high")) return "HIGH";
  if (s.includes("low")) return "LOW";
  return "AVG";
}

function isOwnerChoice(unit: MasterUnit) {
  return (
    unit.value === "owner" ||
    unit.valueDisplay === "Owner's Choice" ||
    unit.valueDisplay === "O/C"
  );
}

export const ListHeaderRow = memo(function ListHeaderRow({
  sortMode,
  setSortMode,
  viewMode,
}: {
  sortMode: string;
  setSortMode: (s: string) => void;
  viewMode: string;
}) {
  const isCompact = viewMode === "compact";

  const handleSort = (key: "value" | "rarity" | "liquidity") => {
    triggerHaptic("light");
    if (key === "value")
      setSortMode(sortMode === "value-desc" ? "value-asc" : "value-desc");
    if (key === "rarity")
      setSortMode(sortMode === "rarity-desc" ? "rarity-asc" : "rarity-desc");
    if (key === "liquidity")
      setSortMode(sortMode === "liq-desc" ? "liq-asc" : "liq-desc");
  };

  const getSortIcon = (key: "value" | "rarity" | "liq") => {
    if (sortMode === `${key}-desc`)
      return <ArrowDown className="w-3 h-3 shrink-0" />;
    if (sortMode === `${key}-asc`)
      return <ArrowUp className="w-3 h-3 shrink-0" />;
    return null;
  };

  const isValueSorted = sortMode.startsWith("value-");
  const isRaritySorted = sortMode.startsWith("rarity-");
  const isLiqSorted = sortMode.startsWith("liq-");

  return (
    <div className="hidden md:block w-full border-x border-border-strong bg-background/95 p-halftone px-[var(--panel-p)] py-2">
      <div
        className={`${
          isCompact ? LIST_GRID_COMPACT : LIST_GRID_REGULAR
        } items-center text-muted-foreground text-[10px] font-mono font-black uppercase tracking-[0.14em] select-none w-full`}
      >
        {!isCompact && (
          <div className="flex items-center justify-center" aria-hidden="true">
            <span className="w-1.5 h-1.5 rotate-45 bg-foreground/70" />
          </div>
        )}

        <div className="min-w-0 flex items-center gap-1.5 text-foreground">
          {isCompact && (
            <span
              aria-hidden="true"
              className="w-1.5 h-1.5 rotate-45 bg-foreground/70 shrink-0"
            />
          )}
          <span>Unit</span>
        </div>

        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={() => handleSort("value")}
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 transition-colors cursor-pointer focus-visible:outline-none ${
              isValueSorted
                ? "p-skew bg-foreground text-background"
                : "hover:text-foreground"
            }`}
          >
            <span
              className={
                isValueSorted
                  ? "p-unskew inline-flex items-center gap-1 leading-none"
                  : "inline-flex items-center gap-1 leading-none"
              }
            >
              {getSortIcon("value")}
              <span>Value</span>
            </span>
          </button>
        </div>

        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={() => handleSort("rarity")}
            data-tooltip="Rarity (0 to 20)"
            data-tooltip-sub="Higher number means fewer copies exist in ASTD. Click to sort."
            data-tooltip-side="top"
            className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 transition-colors cursor-pointer focus-visible:outline-none ${
              isRaritySorted
                ? "p-skew bg-foreground text-background"
                : "hover:text-foreground"
            }`}
          >
            <span
              className={
                isRaritySorted
                  ? "p-unskew inline-flex items-center gap-0.5 leading-none"
                  : "inline-flex items-center gap-0.5 leading-none"
              }
            >
              <span>R</span>
              {getSortIcon("rarity")}
            </span>
          </button>
        </div>

        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={() => handleSort("liquidity")}
            data-tooltip="Liquidity (Trade Speed)"
            data-tooltip-sub="How quickly and easily this unit trades for fair value. Click to sort."
            data-tooltip-side="top"
            className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 transition-colors cursor-pointer focus-visible:outline-none ${
              isLiqSorted
                ? "p-skew bg-foreground text-background"
                : "hover:text-foreground"
            }`}
          >
            <span
              className={
                isLiqSorted
                  ? "p-unskew inline-flex items-center gap-0.5 leading-none"
                  : "inline-flex items-center gap-0.5 leading-none"
              }
            >
              <span>Liq</span>
              {getSortIcon("liq")}
            </span>
          </button>
        </div>

        <div className="pl-3.5 border-l border-border-strong min-w-0 truncate">
          Notices
        </div>
      </div>
    </div>
  );
});

export const UnitListRow = memo(function UnitListRow({
  unit,
  index = 0,
  isLast,
  searchQuery,
  viewMode,
}: {
  unit: MasterUnit;
  index?: number;
  isLast: boolean;
  searchQuery?: string;
  viewMode: string;
}) {
  const prefersReduced = usePrefersReducedMotion();
  const [menuOpen, setMenuOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const addCard = useTradeStore((s) => s.addCard);
  const openModal = useHistoryModalStore((s) => s.openModal);
  const profile = useAuthStore((s) => s.profile);
  const addOrUpdateUnit = useInventoryStore((s) => s.addOrUpdateUnit);

  const isCompact = viewMode === "compact";
  const oc = isOwnerChoice(unit);
  const statusCfg = unit.status
    ? GRID_STATUS_CFG[unit.status as keyof typeof GRID_STATUS_CFG]
    : null;
  const tierKey = getTier(unit);
  const tierColor = TIER_CONFIG[tierKey]?.badgeColor || "#71717a";
  const shortSubTier = formatShortSubTier(tierKey, unit.subCategory);
  const subTierTooltipTitle = unit.subCategory || `${tierKey} Tier`;
  const subTierTooltipSub = unit.subCategoryRange
    ? `Tier placement: ${unit.subCategoryRange}`
    : `${TIER_CONFIG[tierKey]?.label || tierKey} placement on the Value List.`;
  const rarityTip = getRarityTooltip(unit.rarity);
  const liquidityTip = getLiquidityTooltip(unit.liquidity);
  const liqShort = formatLiquidityShort(unit.liquidity);

  useEffect(() => {
    if (!menuOpen) return;
    const modal = document.getElementById(`unit-modal-${unit.id}`);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setMenuOpen(false);
      }
      if (e.key === "Tab" && modal) {
        const focusables = modal.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [tabindex="0"]'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    setTimeout(() => modal?.querySelector<HTMLElement>("button")?.focus(), 40);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen, unit.id]);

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

  const handleAdd = (type: "give" | "get") => {
    triggerHaptic("medium");
    addCard(type, { ...popupUnit, qty: 1 });
    window.dispatchEvent(
      new CustomEvent("trade-added", {
        detail: { name: popupUnit.name, type },
      })
    );
    setMenuOpen(false);
  };

  const handleSaveToInventory = async () => {
    const { useToastStore } = await import("../../../store/useToastStore");
    if (!profile) {
      useToastStore
        .getState()
        .addToast("Sign in with Discord to save units to your Vault.", "warning", {
          action: {
            label: "Login",
            onClick: () => {
              void useAuthStore.getState().loginWithDiscord();
            },
          },
        });
      return;
    }

    setIsSaving(true);
    try {
      await addOrUpdateUnit(profile.id, unit.id, 1);
      useToastStore
        .getState()
        .addToast(`Added 1x ${unit.name} to your Vault.`, "success");
      setMenuOpen(false);
    } catch (err) {
      logger.error(
        "ASTD-INV-010",
        `Failed to add ${unit.name} to vault from UnitListTable`,
        {
          scope: "UnitListTable",
          action: "handleAddToVault",
          metadata: { unitId: unit.id },
          error: err,
        }
      );
      useToastStore
        .getState()
        .addToast(`Could not save ${unit.name} to your Vault. Try again.`, "error");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            triggerHaptic("light");
            setMenuOpen(true);
          }
        }}
        className={`group relative w-full overflow-hidden border-x border-border-strong transition-[background-color,border-color] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-foreground [contain:layout_style] ${
          index % 2 === 0 ? "bg-card" : "bg-card/85"
        } hover:bg-popover ${
          isLast ? "border-b-2 border-b-foreground/50" : "border-b border-b-border"
        }`}
        onClick={() => {
          triggerHaptic("light");
          setMenuOpen(true);
        }}
      >
        {/* Sharp Monochrome Persona Hover Indicator */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-[3px] bg-foreground opacity-0 group-hover:opacity-100 transition-opacity duration-150"
        />

        {/* Desktop Pixel-Aligned Persona Grid View */}
        <div
          className={`hidden ${
            isCompact ? LIST_GRID_COMPACT : LIST_GRID_REGULAR
          } items-center w-full px-[var(--panel-p)] ${
            isCompact ? "py-2" : "py-2.5"
          }`}
        >
          {!isCompact && (
            <div className="relative w-10 h-10 shrink-0 transition-transform duration-150 md:-rotate-[1.5deg] group-hover:rotate-0">
              <span
                aria-hidden="true"
                className="absolute inset-0 translate-x-[2px] translate-y-[2px] bg-foreground/15 border border-foreground/25 rounded-[2px] pointer-events-none"
              />
              <div className="relative z-10 w-10 h-10 rounded-[2px] bg-muted overflow-hidden border border-border-strong group-hover:border-foreground transition-colors">
                <UnitAvatar
                  unitId={unit.id}
                  unitName={unit.name}
                  imageUrl={unit.imageUrl}
                />
              </div>
              <span
                className="p-skew absolute -bottom-1 -right-1 z-20 px-1 py-[0.5px] font-mono text-[8px] font-black uppercase text-white leading-none"
                style={{ backgroundColor: tierColor }}
              >
                <span className="p-unskew block game-text-outline">
                  {tierKey}
                </span>
              </span>
            </div>
          )}

          <div className="flex flex-col min-w-0 justify-center gap-0.5 transition-transform duration-150 group-hover:translate-x-[2px]">
            <div className="flex items-center gap-2 min-w-0">
              <span
                data-tooltip={subTierTooltipTitle}
                data-tooltip-sub={subTierTooltipSub}
                data-tooltip-side="top"
                className="p-skew px-1.5 py-[1px] font-mono text-[8.5px] font-black uppercase text-white shrink-0"
                style={{ backgroundColor: tierColor }}
              >
                <span className="p-unskew block game-text-outline leading-none">
                  {shortSubTier}
                </span>
              </span>
              <span className="text-[14.5px] md:text-[15px] font-black italic uppercase tracking-tight text-foreground truncate">
                <HighlightText text={unit.name} query={searchQuery} />
              </span>
              {statusCfg && (
                <span
                  data-tooltip={statusCfg.label}
                  data-tooltip-sub={statusCfg.tip}
                  data-tooltip-side="top"
                  className="game-skew game-sheen inline-flex items-center px-1.5 py-[1px] rounded-[2px] font-mono font-bold tracking-wider uppercase text-[8.5px] select-none shrink-0 cursor-help"
                  style={{
                    background: statusCfg.bg,
                    border: `1px solid ${statusCfg.border}`,
                    color: "#ffffff",
                  }}
                >
                  <span className="game-unskew leading-none game-text-outline">
                    {statusCfg.label}
                  </span>
                </span>
              )}
            </div>
            {!isCompact && unit.subtitle && (
              <span className="text-[11px] font-mono text-muted-foreground truncate">
                <HighlightText text={unit.subtitle} query={searchQuery} />
              </span>
            )}
          </div>

          <div
            className="flex justify-end cursor-pointer hover:opacity-80 transition-opacity font-mono tabular-nums min-w-0"
            onClick={(e) => {
              e.stopPropagation();
              openModal(unit.id, "value");
            }}
          >
            <span
              className={`text-[13.5px] font-black italic truncate ${
                oc
                  ? "bg-gradient-to-r from-[#c084fc] via-[#f472b6] to-[#fbbf24] bg-clip-text text-transparent"
                  : "text-foreground"
              }`}
            >
              {oc ? "O/C" : unit.valueDisplay || unit.value.toLocaleString()}
            </span>
          </div>

          <div
            data-tooltip={rarityTip}
            data-tooltip-side="top"
            className="flex justify-center cursor-pointer hover:opacity-80 transition-opacity"
            onClick={(e) => {
              e.stopPropagation();
              openModal(unit.id, "rarity");
            }}
          >
            <span
              className="px-1.5 py-0.5 bg-background border border-border-strong font-mono text-[11px] font-black tabular-nums leading-none"
              style={{ color: getStatColor("R", unit.rarity) }}
            >
              {unit.rarity}
            </span>
          </div>

          <div
            data-tooltip={liquidityTip}
            data-tooltip-side="top"
            className="flex justify-center cursor-pointer hover:opacity-80 transition-opacity"
            onClick={(e) => {
              e.stopPropagation();
              openModal(unit.id, "liquidity");
            }}
          >
            <span
              className="p-skew px-1.5 py-0.5 bg-background border border-border-strong font-mono text-[9.5px] font-black uppercase leading-none"
              style={{ color: getStatColor("L", unit.liquidity || "average") }}
            >
              <span className="p-unskew block">{liqShort}</span>
            </span>
          </div>

          <div className="pl-3.5 border-l border-border flex items-center min-w-0">
            {unit.notice ? (
              <span className="text-[11.5px] text-muted-foreground line-clamp-2 leading-snug">
                {unit.notice}
              </span>
            ) : (
              <span className="text-[10.5px] font-mono uppercase tracking-wider text-muted-foreground/50">
                No notes
              </span>
            )}
          </div>
        </div>

        {/* Mobile View */}
        <div className="flex md:hidden flex-col w-full p-[var(--panel-p)] gap-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {!isCompact && (
                <div className="w-10 h-10 rounded-[2px] border border-border-strong bg-muted overflow-hidden shrink-0 relative">
                  <UnitAvatar
                    unitId={unit.id}
                    unitName={unit.name}
                    imageUrl={unit.imageUrl}
                  />
                </div>
              )}
              <div className="flex flex-col min-w-0 flex-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    data-tooltip={subTierTooltipTitle}
                    data-tooltip-sub={subTierTooltipSub}
                    data-tooltip-side="top"
                    className="p-skew px-1.5 py-[1px] font-mono text-[8px] font-black uppercase text-white shrink-0"
                    style={{ backgroundColor: tierColor }}
                  >
                    <span className="p-unskew block game-text-outline leading-none">
                      {shortSubTier}
                    </span>
                  </span>
                  <span className="text-[14.5px] font-black italic uppercase tracking-tight text-foreground truncate">
                    <HighlightText text={unit.name} query={searchQuery} />
                  </span>
                </div>
                {!isCompact && (
                  <span className="text-[11px] font-mono text-muted-foreground truncate">
                    <HighlightText
                      text={unit.subtitle || "Official Unit"}
                      query={searchQuery}
                    />
                  </span>
                )}
              </div>
            </div>
            <div
              className={`shrink-0 text-right font-mono font-black italic text-[14px] tabular-nums ${
                oc
                  ? "bg-gradient-to-r from-[#c084fc] via-[#f472b6] to-[#fbbf24] bg-clip-text text-transparent"
                  : "text-foreground"
              }`}
            >
              {oc ? "O/C" : unit.valueDisplay || unit.value.toLocaleString()}
            </div>
          </div>

          <div className="flex items-center gap-2 text-[10.5px] font-mono border-t border-border pt-2 flex-wrap">
            {statusCfg && (
              <span
                data-tooltip={statusCfg.label}
                data-tooltip-sub={statusCfg.tip}
                data-tooltip-side="top"
                className="game-skew inline-flex items-center px-1.5 py-[1px] rounded-[2px] font-mono font-bold tracking-wider uppercase text-[8.5px]"
                style={{
                  background: statusCfg.bg,
                  border: `1px solid ${statusCfg.border}`,
                  color: "#ffffff",
                }}
              >
                <span className="game-unskew leading-none game-text-outline">
                  {statusCfg.label}
                </span>
              </span>
            )}
            <span
              data-tooltip={rarityTip}
              data-tooltip-side="top"
              className="px-1.5 py-0.5 bg-background border border-border-strong text-muted-foreground"
            >
              R{" "}
              <span
                className="font-black"
                style={{ color: getStatColor("R", unit.rarity) }}
              >
                {unit.rarity}
              </span>
            </span>
            <span
              data-tooltip={liquidityTip}
              data-tooltip-side="top"
              className="px-1.5 py-0.5 bg-background border border-border-strong text-muted-foreground"
            >
              LIQ{" "}
              <span
                className="font-black"
                style={{ color: getStatColor("L", unit.liquidity || "average") }}
              >
                {liqShort}
              </span>
            </span>
            {unit.notice && (
              <span className="flex-1 text-right text-muted-foreground truncate ml-auto">
                {unit.notice}
              </span>
            )}
          </div>
        </div>
      </div>

      {createPortal(
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              key={`unit-list-menu-${unit.id}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, pointerEvents: "auto" }}
              exit={{ opacity: 0, pointerEvents: "none" }}
              transition={{ duration: prefersReduced ? 0.01 : 0.12 }}
              id={`unit-modal-${unit.id}`}
              role="dialog"
              aria-modal="true"
              aria-label={`${unit.name} actions`}
              className="fixed inset-0 z-[1000000] flex flex-col justify-end md:justify-center md:items-center p-0 md:p-4"
            >
              <div
                className="absolute inset-0 bg-black/80"
                onClick={() => setMenuOpen(false)}
              />

              <motion.div
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
                animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
                transition={{
                  duration: prefersReduced ? 0.01 : 0.15,
                  ease: MOTION_EASING_ARRAY.easeOut,
                }}
                style={{ willChange: "transform, opacity" }}
                className="relative w-full md:max-w-sm"
              >
                <div
                  aria-hidden="true"
                  className="hidden md:block absolute inset-0 translate-x-[6px] translate-y-[6px] bg-foreground/15 border border-foreground/30 p-slash-bg p-cut-sm pointer-events-none"
                />
                <div className="relative w-full bg-card p-cut-sm border-t-2 md:border-2 border-foreground p-5 overflow-hidden">
                  <BrandLogo className="pointer-events-none absolute -right-8 -bottom-10 w-36 h-36 text-foreground/[0.04] -rotate-[12deg]" />

                  <div className="relative z-10 flex items-center justify-between mb-5 mt-1 md:mt-0 gap-3">
                    <div className="flex items-center gap-3 min-w-0 pr-2">
                      <div className="relative w-12 h-12 shrink-0 md:-rotate-[2deg]">
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 translate-x-[2px] translate-y-[2px] bg-foreground/20 border border-foreground/30 rounded-[2px] pointer-events-none"
                        />
                        <div className="relative z-10 w-12 h-12 rounded-[2px] overflow-hidden bg-muted border border-border-strong">
                          <UnitAvatar
                            unitId={unit.id}
                            unitName={unit.name}
                            imageUrl={unit.imageUrl}
                          />
                        </div>
                      </div>
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-1.5 text-[9px] font-mono uppercase tracking-wider text-muted-foreground">
                          <span
                            className="w-1.5 h-1.5 rotate-45 inline-block"
                            style={{ backgroundColor: tierColor }}
                          />
                          <span>{unit.subCategory || `Tier ${tierKey}`}</span>
                        </div>
                        <span className="text-[15.5px] font-black italic uppercase text-foreground tracking-tight truncate">
                          {unit.name}
                        </span>
                        <span className="text-[11px] font-mono text-muted-foreground truncate">
                          {unit.subtitle}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setMenuOpen(false)}
                      aria-label="Close"
                      className="game-diamond w-8 h-8 bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 text-white flex items-center justify-center shrink-0 focus-visible:outline-none transition-[transform,background-color] duration-150 active:scale-90 cursor-pointer"
                    >
                      <X className="w-4 h-4 game-undiamond" />
                    </button>
                  </div>

                  <div className="relative z-10 flex flex-col gap-2.5 px-1">
                    <button
                      type="button"
                      onClick={() => handleAdd("give")}
                      className="p-skew p-hard-press w-full flex items-center justify-center bg-popover hover:bg-foreground hover:text-background text-foreground border border-border-strong hover:border-foreground text-[11.5px] font-black italic uppercase tracking-wider h-[42px] focus-visible:outline-none cursor-pointer"
                    >
                      <span className="p-unskew flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rotate-45 bg-give" />
                        <ArrowUpCircle className="w-4 h-4" />
                        Add to 'You Give'
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleAdd("get")}
                      className="p-skew p-hard-press p-hard-shadow-sm w-full flex items-center justify-center bg-foreground text-background border border-foreground text-[11.5px] font-black italic uppercase tracking-wider h-[42px] focus-visible:outline-none cursor-pointer"
                    >
                      <span className="p-unskew flex items-center gap-2">
                        <ArrowDownCircle className="w-4 h-4" />
                        Add to 'You Get'
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleSaveToInventory()}
                      disabled={isSaving}
                      className="p-skew p-hard-press w-full flex items-center justify-center disabled:opacity-50 bg-popover hover:bg-foreground hover:text-background text-foreground border border-border-strong hover:border-foreground text-[11.5px] font-black italic uppercase tracking-wider h-[42px] focus-visible:outline-none cursor-pointer"
                    >
                      <span className="p-unskew flex items-center gap-2">
                        {isSaving ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Package className="w-4 h-4" />
                        )}
                        {isSaving ? "Saving..." : "Save to My Vault"}
                      </span>
                    </button>

                    <div className="grid grid-cols-2 gap-2 mt-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          openModal(unit.id);
                        }}
                        className="p-skew p-hard-press w-full flex items-center justify-center bg-background hover:bg-popover text-muted-foreground hover:text-foreground border border-border hover:border-border-strong text-[10.5px] font-black italic uppercase tracking-wider h-[40px] focus-visible:outline-none cursor-pointer"
                      >
                        <span className="p-unskew flex items-center gap-1.5">
                          <History className="w-3.5 h-3.5" />
                          History
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          window.document.dispatchEvent(
                            new CustomEvent("navigate", {
                              detail: `trading-ads?q=${encodeURIComponent(unit.name)}`,
                            })
                          );
                        }}
                        className="p-skew p-hard-press w-full flex items-center justify-center bg-background hover:bg-popover text-muted-foreground hover:text-foreground border border-border hover:border-border-strong text-[10.5px] font-black italic uppercase tracking-wider h-[40px] focus-visible:outline-none cursor-pointer"
                      >
                        <span className="p-unskew flex items-center gap-1.5">
                          <Megaphone className="w-3.5 h-3.5" />
                          Find Ads
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
});
