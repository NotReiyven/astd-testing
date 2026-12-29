import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { MasterUnit } from "../../../types";
import { InventoryItem } from "../../../store/useInventoryStore";
import { getTier, TIER_CONFIG } from "../../../data";
import { getUnitConservativeValue } from "./inventoryUtils";
import { UnitAvatar } from "../shared/UnitAvatar";
import { BrandLogo } from "../shared/BrandLogo";
import { usePrefersReducedMotion, MOTION_SPRING } from "../../../lib/motionTokens";

const IconClose = ({ className }: { className?: string }) => (
  <svg
    className={className}
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2.8}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const IconCopy = ({ className }: { className?: string }) => (
  <svg
    className={className}
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect x="9" y="9" width="13" height="13" rx="1" ry="1" />
    <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v1" />
  </svg>
);

const IconCheck = ({ className }: { className?: string }) => (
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
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

interface ValueBreakdownModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: (InventoryItem & { master: MasterUnit })[];
  onSelectTier?: (tier: string) => void;
  onInspectItem?: (item: InventoryItem & { master: MasterUnit }) => void;
}

type BreakdownDimension = "tier" | "liquidity" | "obtainability";
type AssetTab = "value" | "stacks";

interface SliceDatum {
  key: string;
  name: string;
  value: number;
  count: number;
  color: string;
}

const WHEEL_TICKS = Array.from({ length: 12 }, (_, i) => i * 30);

const ROW_CHAOS = [
  "md:-rotate-[0.45deg]",
  "md:rotate-[0.4deg]",
  "md:-rotate-[0.25deg]",
  "md:rotate-[0.5deg]",
  "md:-rotate-[0.35deg]",
];

const ASSET_CHAOS = [
  "md:-rotate-[0.55deg]",
  "md:rotate-[0.45deg]",
  "md:-rotate-[0.3deg]",
  "md:rotate-[0.55deg]",
  "md:-rotate-[0.4deg]",
];

function ModalContent({
  onClose,
  items,
  onSelectTier,
  onInspectItem,
}: Omit<ValueBreakdownModalProps, "isOpen">) {
  const reducedMotion = usePrefersReducedMotion();
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const [dimension, setDimension] = useState<BreakdownDimension>("tier");
  const [assetTab, setAssetTab] = useState<AssetTab>("value");
  const [hoveredIndex, setHoveredIndex] = useState<number | undefined>(undefined);
  const [lockedIndex, setLockedIndex] = useState<number | undefined>(undefined);
  const [copied, setCopied] = useState(false);

  const activeIndex = hoveredIndex ?? lockedIndex;

  React.useEffect(() => {
    setHoveredIndex(undefined);
    setLockedIndex(undefined);
  }, [dimension]);

  React.useEffect(() => {
    document.body.style.overflow = "hidden";
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key === "Tab" && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey) {
          if (
            document.activeElement === first ||
            !dialogRef.current.contains(document.activeElement)
          ) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (
            document.activeElement === last ||
            !dialogRef.current.contains(document.activeElement)
          ) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "auto";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  const analytics = useMemo(() => {
    const tierMap = new Map<string, { value: number; count: number }>();
    const liqMap = new Map<string, { value: number; count: number }>();
    const unobMap = new Map<string, { value: number; count: number }>();

    let totalValue = 0;
    let totalUnits = 0;
    let risingUnits = 0;
    let droppingUnits = 0;
    let stableUnits = 0;
    const perUnitValues: number[] = [];

    for (const item of items) {
      const unitVal = getUnitConservativeValue(item.master);
      const stackVal = unitVal * item.quantity;
      totalValue += stackVal;
      totalUnits += item.quantity;

      if (unitVal > 0) {
        perUnitValues.push(unitVal);
      }

      if (item.master.status === "rising") risingUnits += item.quantity;
      else if (item.master.status === "dropping")
        droppingUnits += item.quantity;
      else stableUnits += item.quantity;

      if (stackVal > 0) {
        const tierKey = getTier(item.master);
        const tCur = tierMap.get(tierKey) || { value: 0, count: 0 };
        tierMap.set(tierKey, {
          value: tCur.value + stackVal,
          count: tCur.count + item.quantity,
        });

        const liqRaw = (item.master.liquidity || "Average").toLowerCase();
        const liqKey =
          liqRaw === "high"
            ? "High Liquidity"
            : liqRaw === "average"
            ? "Average Liquidity"
            : "Low Liquidity";
        const lCur = liqMap.get(liqKey) || { value: 0, count: 0 };
        liqMap.set(liqKey, {
          value: lCur.value + stackVal,
          count: lCur.count + item.quantity,
        });

        const isUnob =
          (item.master.notice || "").toLowerCase().includes("unobtainable") ||
          item.master.obtainability === "UNOB";
        const unobKey = isUnob ? "Unobtainable" : "Obtainable";
        const uCur = unobMap.get(unobKey) || { value: 0, count: 0 };
        unobMap.set(unobKey, {
          value: uCur.value + stackVal,
          count: uCur.count + item.quantity,
        });
      }
    }

    const tierData: SliceDatum[] = Array.from(tierMap.entries())
      .map(([tierKey, stats]) => ({
        key: tierKey,
        name: TIER_CONFIG[tierKey]?.label || tierKey,
        value: stats.value,
        count: stats.count,
        color: TIER_CONFIG[tierKey]?.badgeColor || "#a1a1aa",
      }))
      .sort((a, b) => b.value - a.value);

    const liqColors: Record<string, string> = {
      "High Liquidity": "#34d399",
      "Average Liquidity": "#d4d4d8",
      "Low Liquidity": "#f87171",
    };
    const liqData: SliceDatum[] = Array.from(liqMap.entries())
      .map(([key, stats]) => ({
        key,
        name: key,
        value: stats.value,
        count: stats.count,
        color: liqColors[key] || "#a1a1aa",
      }))
      .sort((a, b) => b.value - a.value);

    const unobColors: Record<string, string> = {
      Unobtainable: "#f87171",
      Obtainable: "#d4d4d8",
    };
    const unobData: SliceDatum[] = Array.from(unobMap.entries())
      .map(([key, stats]) => ({
        key,
        name: key,
        value: stats.value,
        count: stats.count,
        color: unobColors[key] || "#a1a1aa",
      }))
      .sort((a, b) => b.value - a.value);

    const topByValue = [...items]
      .sort(
        (a, b) =>
          getUnitConservativeValue(b.master) * b.quantity -
          getUnitConservativeValue(a.master) * a.quantity
      )
      .slice(0, 5);

    const topByStack = [...items]
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);

    const top3Value = topByValue
      .slice(0, 3)
      .reduce(
        (sum, it) => sum + getUnitConservativeValue(it.master) * it.quantity,
        0
      );
    const top3Concentration =
      totalValue > 0 ? (top3Value / totalValue) * 100 : 0;

    perUnitValues.sort((a, b) => a - b);
    const mid = Math.floor(perUnitValues.length / 2);
    const medianUnitValue =
      perUnitValues.length === 0
        ? 0
        : perUnitValues.length % 2 !== 0
        ? perUnitValues[mid]
        : Math.round((perUnitValues[mid - 1] + perUnitValues[mid]) / 2);

    return {
      tierData,
      liqData,
      unobData,
      totalValue,
      totalUnits,
      risingUnits,
      droppingUnits,
      stableUnits,
      topByValue,
      topByStack,
      top3Concentration,
      medianUnitValue,
    };
  }, [items]);

  const data =
    dimension === "tier"
      ? analytics.tierData
      : dimension === "liquidity"
      ? analytics.liqData
      : analytics.unobData;

  const activeSlice =
    activeIndex !== undefined && data[activeIndex] ? data[activeIndex] : null;
  const displayedAssets =
    assetTab === "value" ? analytics.topByValue : analytics.topByStack;

  const topAssetBasis = useMemo(() => {
    if (displayedAssets.length === 0) return 1;
    if (assetTab === "value") {
      return Math.max(
        ...displayedAssets.map(
          (it) => getUnitConservativeValue(it.master) * it.quantity
        ),
        1
      );
    }
    return Math.max(...displayedAssets.map((it) => it.quantity), 1);
  }, [displayedAssets, assetTab]);

  const topSlicePct =
    data.length > 0 && analytics.totalValue > 0
      ? Math.round(
          ((activeSlice ? activeSlice.value : data[0].value) /
            analytics.totalValue) *
            100
        )
      : 0;

  const avgValue =
    analytics.totalUnits > 0
      ? Math.floor(analytics.totalValue / analytics.totalUnits)
      : 0;

  const handleCopyReport = () => {
    const tierLines = analytics.tierData
      .map(
        (t) =>
          `- ${t.name}: ${t.value.toLocaleString()} (${(
            (t.value / (analytics.totalValue || 1)) *
            100
          ).toFixed(1)}%, ${t.count} units)`
      )
      .join("\n");
    const topLines = analytics.topByValue
      .slice(0, 3)
      .map(
        (it, idx) =>
          `#${idx + 1} ${it.master.name} x${it.quantity}: ${(
            getUnitConservativeValue(it.master) * it.quantity
          ).toLocaleString()}`
      )
      .join("\n");
    const report = `ASTD Vault Breakdown\nTotal Net Worth: ${analytics.totalValue.toLocaleString()} (${analytics.totalUnits} units)\nTop-3 Concentration: ${analytics.top3Concentration.toFixed(
      1
    )}%\n\nBy Tier:\n${tierLines}\n\nTop Assets:\n${topLines}`;
    void navigator.clipboard.writeText(report);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const size = 236;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const gapPx = data.length > 1 ? 4 : 0;
  const total = analytics.totalValue || 1;

  return (
    <motion.div
      key="vault-breakdown-overlay"
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="wealth-modal-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, pointerEvents: "auto" }}
      exit={{ opacity: 0, pointerEvents: "none" }}
      transition={{ duration: reducedMotion ? 0.01 : 0.12 }}
      className="fixed inset-0 z-[100000] flex items-center justify-center p-3 sm:p-6 bg-black/80 select-none font-sans"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Ambient BrandLogo in backdrop */}
      <BrandLogo className="hidden md:block pointer-events-none absolute -bottom-24 -left-16 w-[380px] h-[380px] text-white/[0.04] -rotate-[16deg]" />

      <motion.div
        initial={
          reducedMotion
            ? { opacity: 0 }
            : { opacity: 0, y: 10 }
        }
        animate={
          reducedMotion
            ? { opacity: 1 }
            : { opacity: 1, y: 0 }
        }
        exit={
          reducedMotion
            ? { opacity: 0 }
            : { opacity: 0, y: 8 }
        }
        transition={
          reducedMotion
            ? { duration: 0.01 }
            : { duration: 0.15, ease: [0.16, 1, 0.3, 1] }
        }
        style={{ willChange: "transform, opacity" }}
        className="relative w-full max-w-[1040px] max-h-[92dvh] flex flex-col"
      >
        {/* Hard cutout offset backing frame */}
        <div
          aria-hidden="true"
          className="hidden sm:block pointer-events-none absolute inset-0 translate-x-[8px] translate-y-[8px] bg-foreground/15 border border-foreground/30 p-panel"
        />

        {/* Main Clipped Dossier Slab */}
        <div className="relative p-cut-sm sm:p-panel bg-card border border-border-strong shadow-[0_32px_90px_-24px_rgba(0,0,0,0.92)] w-full flex flex-col overflow-hidden max-h-[92dvh]">
          <div
            aria-hidden="true"
            className="h-[2px] w-full bg-foreground shrink-0"
          />

          {/* Halftone Editorial Header Bar */}
          <div className="relative px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-4 shrink-0 bg-background p-halftone border-b border-border-strong">
            <div
              aria-hidden="true"
              className="absolute inset-0 overflow-hidden pointer-events-none"
            >
              <BrandLogo className="absolute right-12 -top-10 w-[180px] h-[180px] text-foreground/[0.045] -rotate-[12deg]" />
              <span className="hidden md:block absolute right-40 -bottom-6 text-[76px] font-black italic leading-none p-ghost-num opacity-45">
                {String(topSlicePct).padStart(2, "0")}%
              </span>
            </div>

            <div className="relative z-10 flex items-center gap-3 min-w-0">
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-foreground text-[9.5px] leading-none">
                    ◆
                  </span>
                  <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-muted-foreground truncate">
                    Vault Value
                  </span>
                </div>
                <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
                  <h2
                    id="wealth-modal-title"
                    className="text-lg sm:text-[23px] font-black italic uppercase tracking-tight text-foreground leading-none truncate"
                  >
                    Breakdown
                  </h2>
                  <span className="hidden sm:inline-flex p-skew md:-rotate-[1deg] px-2.5 py-0.5 bg-foreground text-background text-[9.5px] font-mono font-black uppercase tracking-wider shrink-0 tabular-nums">
                    <span className="p-unskew block leading-none">
                      {analytics.totalUnits} / {items.length} unique
                    </span>
                  </span>
                </div>
              </div>
            </div>

            <div className="relative z-10 flex items-center gap-4 shrink-0 pr-1">
              <button
                type="button"
                onClick={handleCopyReport}
                className="p-skew p-hard-press px-3 py-1.5 bg-card hover:bg-foreground hover:text-background border border-border-strong hover:border-foreground text-foreground text-[10px] font-black italic uppercase tracking-wider cursor-pointer"
                title="Copy breakdown report to clipboard"
              >
                <span className="p-unskew flex items-center gap-1.5 leading-none">
                  {copied ? (
                    <>
                      <IconCheck className="w-3 h-3 text-success" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <IconCopy className="w-3 h-3" />
                      <span className="hidden sm:inline">Copy Report</span>
                    </>
                  )}
                </span>
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="game-diamond w-8 h-8 ml-1 bg-[#b91c1c] hover:bg-[#dc2626] text-white border border-[#f87171]/60 flex items-center justify-center drop-shadow-[0_2px_5px_rgba(0,0,0,0.45)] cursor-pointer transition-[transform,background-color] active:scale-95 shrink-0"
              >
                <IconClose className="w-4 h-4 game-undiamond" />
              </button>
            </div>
          </div>

          {/* Main 2-Column Asymmetric Body */}
          <div className="grid grid-cols-1 lg:grid-cols-[53%_47%] divide-y lg:divide-y-0 lg:divide-x divide-border-strong overflow-y-auto overflow-x-hidden custom-scrollbar flex-1 min-h-0">
            {/* LEFT STAGE: Allocation Wheel + Coordinated-Chaos Ledger */}
            <div className="relative p-4 sm:p-6 flex flex-col gap-4 bg-background bg-canvas-dots overflow-hidden">
              <div
                aria-hidden="true"
                className="absolute inset-0 overflow-hidden pointer-events-none"
              >
                <BrandLogo className="absolute -bottom-14 -left-12 w-[260px] h-[260px] text-foreground/[0.03] rotate-[10deg]" />
              </div>

              {/* Section Header + Slanted Command Tabs */}
              <div className="relative z-10 flex items-center justify-between gap-2 flex-wrap px-0.5">
                <div className="flex items-center gap-2">
                  <span className="p-ghost-num text-[24px] font-black italic leading-none -mb-0.5">
                    01
                  </span>
                  <div className="flex items-center gap-1 max-w-full overflow-x-auto hide-scrollbar px-1 py-0.5">
                    {(
                      [
                        { id: "tier", label: "By Tier", tilt: "md:-rotate-[0.9deg]" },
                        { id: "liquidity", label: "Liquidity", tilt: "md:rotate-[0.8deg]" },
                        { id: "obtainability", label: "Status", tilt: "md:-rotate-[0.6deg]" },
                      ] as const
                    ).map((tab) => {
                      const isActive = dimension === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setDimension(tab.id)}
                          className={`relative p-skew overflow-hidden px-3 py-1.5 text-[10px] font-black italic uppercase tracking-wider cursor-pointer transition-[transform,color,border-color,box-shadow] whitespace-nowrap border ${tab.tilt} ${
                            isActive
                              ? "text-background border-foreground p-hard-shadow-sm"
                              : "bg-card text-muted-foreground border-border-strong hover:text-foreground hover:border-foreground hover:-translate-y-[1px]"
                          }`}
                        >
                          {isActive && (
                            <motion.span
                              layoutId="vault-breakdown-dim-plate"
                              transition={MOTION_SPRING.tabIndicator}
                              className="absolute inset-0 bg-foreground z-0"
                            />
                          )}
                          <span className="p-unskew relative z-10 block leading-none">
                            {tab.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {lockedIndex !== undefined && (
                  <button
                    type="button"
                    onClick={() => setLockedIndex(undefined)}
                    className="p-skew p-hard-press px-2.5 py-1 bg-card border border-border-strong text-[9.5px] font-mono font-black uppercase tracking-wider text-foreground hover:bg-foreground hover:text-background cursor-pointer"
                  >
                    <span className="p-unskew block leading-none">Reset</span>
                  </button>
                )}
              </div>

              {/* Tactical Reticle Donut Stage */}
              <div className="relative z-10 h-[242px] sm:h-[256px] w-full flex items-center justify-center flex-shrink-0 bg-card p-halftone border border-border-strong p-cut-sm overflow-hidden md:-rotate-[0.35deg] p-zine-hover">
                {/* Diagonal slash overlay corner */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-12 -top-12 w-48 h-48 p-slash-bg rotate-12 opacity-60"
                />

                {/* Corner registration ticks */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-2 left-2 w-3 h-3 border-t border-l border-foreground/50"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-2 right-2 w-3 h-3 border-b border-r border-foreground/50"
                />

                {/* Slanted micro readout stamps */}
                <span
                  aria-hidden="true"
                  className="p-skew pointer-events-none absolute top-2.5 right-3 bg-background border border-border-strong px-2 py-0.5 font-mono text-[9px] font-black uppercase tracking-widest text-foreground"
                >
                  <span className="p-unskew block leading-none">
                    {activeIndex !== undefined
                      ? `SEG ${String(activeIndex + 1).padStart(2, "0")}`
                      : `${data.length} SEG`}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-2.5 left-3 font-mono text-[9px] font-bold uppercase tracking-widest text-muted-foreground"
                >
                  {dimension === "tier"
                    ? "TIER DIST."
                    : dimension === "liquidity"
                    ? "LIQ. SPREAD"
                    : "OBT. SPLIT"}
                </span>

                {/* Subtle BrandLogo behind wheel */}
                <BrandLogo className="pointer-events-none absolute w-[150px] h-[150px] text-foreground/[0.045] -rotate-[14deg]" />

                {/* Giant ghost index behind wheel */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -left-2 -bottom-6 text-[104px] font-black italic leading-none p-ghost-num opacity-45"
                >
                  {activeIndex !== undefined
                    ? String(activeIndex + 1).padStart(2, "0")
                    : "00"}
                </span>

                {/* Center Slanted Readout */}
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-10 px-12 text-center">
                  <span className="font-mono text-[9px] font-black uppercase tracking-[0.18em] text-muted-foreground mb-1 truncate max-w-[136px]">
                    {activeSlice ? activeSlice.name : "Net Worth"}
                  </span>
                  <span className="text-[24px] sm:text-[28px] font-black italic font-mono tracking-tight text-foreground leading-none tabular-nums">
                    {(activeSlice
                      ? activeSlice.value
                      : analytics.totalValue
                    ).toLocaleString()}
                  </span>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <span className="p-skew px-1.5 py-0.5 bg-foreground text-background text-[9px] font-mono font-black uppercase tabular-nums">
                      <span className="p-unskew block leading-none">
                        {activeSlice
                          ? `${(
                              (activeSlice.value / (analytics.totalValue || 1)) *
                              100
                            ).toFixed(1)}%`
                          : "100%"}
                      </span>
                    </span>
                    <span className="font-mono text-[9.5px] font-bold text-muted-foreground tabular-nums">
                      {activeSlice ? activeSlice.count : analytics.totalUnits} u
                    </span>
                  </div>
                </div>

                {/* SVG Wheel with Calibration Reticle */}
                <svg
                  viewBox={`0 0 ${size} ${size}`}
                  className="relative z-0 w-[224px] h-[224px] sm:w-[236px] sm:h-[236px] select-none"
                  role="img"
                  aria-label="Wealth distribution donut chart"
                >
                  <line
                    x1={cx}
                    y1={8}
                    x2={cx}
                    y2={size - 8}
                    stroke="var(--border-strong)"
                    strokeWidth={0.75}
                    opacity={0.4}
                    strokeDasharray="2 5"
                  />
                  <line
                    x1={8}
                    y1={cy}
                    x2={size - 8}
                    y2={cy}
                    stroke="var(--border-strong)"
                    strokeWidth={0.75}
                    opacity={0.4}
                    strokeDasharray="2 5"
                  />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={radius + 18}
                    fill="none"
                    stroke="var(--border-strong)"
                    strokeWidth={1}
                    strokeDasharray="3 5"
                    opacity={0.65}
                  />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={radius - 17}
                    fill="none"
                    stroke="var(--border-strong)"
                    strokeWidth={1}
                    opacity={0.55}
                  />
                  {WHEEL_TICKS.map((deg) => {
                    const rad = (deg * Math.PI) / 180;
                    const r1 = radius + 14;
                    const r2 = radius + (deg % 90 === 0 ? 23 : 19);
                    return (
                      <line
                        key={deg}
                        x1={cx + Math.cos(rad) * r1}
                        y1={cy + Math.sin(rad) * r1}
                        x2={cx + Math.cos(rad) * r2}
                        y2={cy + Math.sin(rad) * r2}
                        stroke="var(--foreground)"
                        strokeWidth={deg % 90 === 0 ? 1.5 : 0.9}
                        opacity={deg % 90 === 0 ? 0.55 : 0.25}
                      />
                    );
                  })}

                  <g transform={`rotate(-90 ${cx} ${cy})`}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={radius}
                      fill="none"
                      stroke="var(--muted)"
                      strokeWidth={16}
                      opacity={0.35}
                    />
                    {(() => {
                      let cumulativeOffset = 0;
                      return data.map((entry, idx) => {
                        const rawLen = (entry.value / total) * circumference;
                        const dashLen = Math.max(rawLen - gapPx, 2);
                        const dashOffset = -cumulativeOffset;
                        cumulativeOffset += rawLen;
                        const isSelected = activeIndex === idx;
                        const isDimmed =
                          activeIndex !== undefined && activeIndex !== idx;

                        return (
                          <circle
                            key={`${entry.key}-${idx}`}
                            cx={cx}
                            cy={cy}
                            r={radius}
                            fill="none"
                            stroke={entry.color}
                            strokeWidth={isSelected ? 22 : 16}
                            strokeDasharray={`${dashLen} ${circumference}`}
                            strokeDashoffset={dashOffset}
                            strokeLinecap="butt"
                            opacity={isDimmed ? 0.22 : 1}
                            className="cursor-pointer transition-[stroke-width,opacity] duration-150 ease-out"
                            onMouseEnter={() => setHoveredIndex(idx)}
                            onMouseLeave={() => setHoveredIndex(undefined)}
                            onClick={() =>
                              setLockedIndex((prev) =>
                                prev === idx ? undefined : idx
                              )
                            }
                          />
                        );
                      });
                    })()}
                  </g>
                </svg>
              </div>

              {/* Coordinated-Chaos Breakdown Ledger */}
              <div key={dimension} className="relative z-10 flex flex-col gap-2">
                {data.map((entry, idx) => {
                  const pct =
                    analytics.totalValue > 0
                      ? (entry.value / analytics.totalValue) * 100
                      : 0;
                  const isActive = activeIndex === idx;
                  const isDimmed = activeIndex !== undefined && !isActive;

                  return (
                    <div
                      key={entry.key}
                      onMouseEnter={() => setHoveredIndex(idx)}
                      onMouseLeave={() => setHoveredIndex(undefined)}
                      onClick={() => {
                        if (dimension === "tier" && onSelectTier) {
                          onSelectTier(entry.key);
                          onClose();
                        } else {
                          setLockedIndex((prev) =>
                            prev === idx ? undefined : idx
                          );
                        }
                      }}
                      style={{ animationDelay: `${idx * 35}ms` }}
                      className={`game-stagger-in relative p-cut-sm border overflow-hidden cursor-pointer p-zine-hover ${
                        ROW_CHAOS[idx % ROW_CHAOS.length]
                      } ${
                        isActive
                          ? "border-foreground bg-popover rotate-0 p-hard-shadow-sm opacity-100"
                          : isDimmed
                          ? "border-border bg-card/60 opacity-50"
                          : "border-border-strong bg-card"
                      }`}
                      title={
                        dimension === "tier" && onSelectTier
                          ? `Filter vault to ${entry.name}`
                          : "Lock segment highlight"
                      }
                    >
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-0 transition-[width,opacity] duration-300 ease-out"
                        style={{
                          width: `${Math.max(pct, 1.5)}%`,
                          backgroundColor: entry.color,
                          opacity: isActive ? 0.24 : 0.12,
                        }}
                      />

                      <div className="relative z-10 flex items-center justify-between gap-2.5 px-3 py-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`p-skew w-6 h-5 flex items-center justify-center font-mono text-[9.5px] font-black shrink-0 ${
                              isActive || idx === 0
                                ? "bg-foreground text-background"
                                : "bg-background text-muted-foreground border border-border-strong"
                            }`}
                          >
                            <span className="p-unskew block leading-none">
                              {String(idx + 1).padStart(2, "0")}
                            </span>
                          </span>

                          <span
                            aria-hidden="true"
                            className="w-2 h-2 rotate-45 shrink-0 border border-black/25"
                            style={{ backgroundColor: entry.color }}
                          />

                          <span className="text-[12px] font-black italic uppercase tracking-wide text-foreground truncate">
                            {entry.name}
                          </span>

                          <span className="text-[10px] font-mono font-bold text-muted-foreground shrink-0 tabular-nums">
                            {entry.count}
                          </span>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0 font-mono tabular-nums">
                          <span className="text-[10.5px] font-bold text-muted-foreground">
                            {pct.toFixed(1)}%
                          </span>
                          <span className="text-[12.5px] font-black text-foreground w-[4.8rem] text-right">
                            {entry.value.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {data.length === 0 && (
                  <div className="text-center py-6 text-xs text-muted-foreground border border-border-strong p-cut-sm bg-card">
                    No valued units in vault yet.
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT STAGE: Ranked Unit Dossier + Telemetry Grid */}
            <div className="relative p-4 sm:p-6 bg-card flex flex-col justify-between gap-5 overflow-hidden">
              <div
                aria-hidden="true"
                className="absolute inset-0 overflow-hidden pointer-events-none"
              >
                <BrandLogo className="absolute -bottom-12 -right-10 w-[230px] h-[230px] text-foreground/[0.035] -rotate-[12deg]" />
              </div>

              <div className="relative z-10 flex flex-col gap-3">
                {/* Leaderboard Header + Slanted Toggle */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border-strong pb-2">
                  <div className="flex items-center gap-2">
                    <span className="p-ghost-num text-[24px] font-black italic leading-none -mb-0.5">
                      02
                    </span>
                    <h3 className="text-[11.5px] font-black italic uppercase tracking-[0.16em] text-foreground">
                      {assetTab === "value"
                        ? "Top Vault Stacks"
                        : "Largest Stacks"}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1 mx-0.5">
                    {(
                      [
                        { id: "value", label: "Top Value", tilt: "md:-rotate-[0.8deg]" },
                        { id: "stacks", label: "Most Qty", tilt: "md:rotate-[0.8deg]" },
                      ] as const
                    ).map((tab) => {
                      const active = assetTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setAssetTab(tab.id)}
                          className={`relative p-skew overflow-hidden px-2.5 py-1 text-[9.5px] font-black italic uppercase tracking-wider cursor-pointer transition-[transform,color,border-color,box-shadow] whitespace-nowrap border ${tab.tilt} ${
                            active
                              ? "text-background border-foreground p-hard-shadow-sm"
                              : "bg-background text-muted-foreground border-border-strong hover:text-foreground hover:border-foreground hover:-translate-y-[1px]"
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="vault-breakdown-asset-plate"
                              transition={MOTION_SPRING.tabIndicator}
                              className="absolute inset-0 bg-foreground z-0"
                            />
                          )}
                          <span className="p-unskew relative z-10 block leading-none">
                            {tab.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Ranked Asset Dossier Rows */}
                <div key={assetTab} className="flex flex-col gap-2">
                  {displayedAssets.map((item, idx) => {
                    const unitVal = getUnitConservativeValue(item.master);
                    const stackVal = unitVal * item.quantity;
                    const share =
                      analytics.totalValue > 0
                        ? (stackVal / analytics.totalValue) * 100
                        : 0;
                    const relWidth =
                      assetTab === "value"
                        ? (stackVal / topAssetBasis) * 100
                        : (item.quantity / topAssetBasis) * 100;
                    const tier = getTier(item.master);
                    const tierColor =
                      TIER_CONFIG[tier]?.badgeColor || "#a1a1aa";

                    return (
                      <button
                        key={item.id || idx}
                        type="button"
                        onClick={() => {
                          if (onInspectItem) {
                            onInspectItem(item);
                            onClose();
                          }
                        }}
                        style={{ animationDelay: `${idx * 40}ms` }}
                        className={`game-stagger-in w-full text-left flex flex-col p-cut-sm border border-border-strong bg-background p-zine-hover group relative overflow-hidden ${
                          ASSET_CHAOS[idx % ASSET_CHAOS.length]
                        } ${onInspectItem ? "cursor-pointer" : "cursor-default"}`}
                      >
                        <div className="flex items-center gap-3 px-3 py-2.5">
                          <span
                            className={`font-mono text-[16px] font-black italic w-6 shrink-0 tabular-nums leading-none ${
                              idx === 0
                                ? "text-foreground"
                                : "text-muted-foreground/70 group-hover:text-foreground"
                            }`}
                          >
                            {String(idx + 1).padStart(2, "0")}
                          </span>

                          <div className="relative w-9 h-9 shrink-0">
                            <span
                              aria-hidden="true"
                              className="absolute inset-0 translate-x-[2px] translate-y-[2px] bg-foreground/20 border border-foreground/30 rounded-[2px] pointer-events-none"
                            />
                            <div className="relative z-10 w-9 h-9 rounded-[2px] overflow-hidden bg-popover border border-border-strong">
                              <UnitAvatar
                                unitId={item.master.id}
                                unitName={item.master.name}
                                imageUrl={item.master.imageUrl}
                              />
                            </div>
                          </div>

                          <div className="flex flex-col flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-black italic uppercase text-[12.5px] text-foreground truncate leading-tight">
                                {item.master.name}
                              </span>
                              {item.quantity > 1 && (
                                <span className="p-skew px-1.5 py-0.5 bg-foreground text-background text-[8.5px] font-mono font-black shrink-0 tabular-nums">
                                  <span className="p-unskew block leading-none">
                                    ×{item.quantity}
                                  </span>
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 mt-1 text-[9.5px] font-mono text-muted-foreground">
                              <span className="inline-flex items-center gap-1 font-bold text-foreground/85">
                                <span
                                  aria-hidden="true"
                                  className="w-1.5 h-1.5 rotate-45 inline-block"
                                  style={{ backgroundColor: tierColor }}
                                />
                                {tier}
                              </span>
                              <span>/</span>
                              <span className="tabular-nums">
                                {share.toFixed(1)}%
                              </span>
                              {item.quantity > 1 && (
                                <>
                                  <span>/</span>
                                  <span className="tabular-nums truncate">
                                    {unitVal.toLocaleString()} ea
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          <span className="font-mono font-black italic text-[13.5px] text-foreground shrink-0 tabular-nums">
                            {assetTab === "value"
                              ? stackVal.toLocaleString()
                              : `×${item.quantity}`}
                          </span>
                        </div>

                        <div className="h-[2px] w-full bg-border/50">
                          <div
                            className="h-full bg-foreground/80 transition-[width] duration-300"
                            style={{ width: `${Math.max(relWidth, 2)}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                  {displayedAssets.length === 0 && (
                    <div className="text-xs text-muted-foreground text-center py-8 border border-border-strong p-cut-sm bg-background">
                      No assets found.
                    </div>
                  )}
                </div>
              </div>

              {/* Crisp 2×2 Telemetry Grid */}
              <div className="relative z-10 grid grid-cols-2 gap-px bg-border-strong border border-border-strong p-cut-sm overflow-hidden md:rotate-[0.35deg]">
                <div className="relative bg-background p-halftone p-3 flex flex-col">
                  <span className="font-mono text-[9px] uppercase font-bold text-muted-foreground tracking-[0.16em]">
                    Total Units
                  </span>
                  <span className="font-mono font-black italic text-[18px] text-foreground mt-0.5 tabular-nums leading-tight">
                    {analytics.totalUnits.toLocaleString()}
                  </span>
                </div>

                <div className="relative bg-background p-halftone p-3 flex flex-col">
                  <span className="font-mono text-[9px] uppercase font-bold text-muted-foreground tracking-[0.16em]">
                    Avg / Median
                  </span>
                  <span className="font-mono font-black italic text-[17px] text-foreground mt-0.5 tabular-nums leading-tight truncate">
                    {avgValue.toLocaleString()}
                    <span className="text-[10px] font-bold not-italic text-muted-foreground">
                      {" "}
                      / {analytics.medianUnitValue.toLocaleString()}
                    </span>
                  </span>
                </div>

                <div className="relative bg-background p-halftone p-3 flex flex-col">
                  <span className="font-mono text-[9px] uppercase font-bold text-muted-foreground tracking-[0.16em]">
                    Top-3 Share
                  </span>
                  <span className="font-mono font-black italic text-[18px] text-foreground mt-0.5 tabular-nums leading-tight">
                    {analytics.top3Concentration.toFixed(1)}%
                  </span>
                </div>

                <div className="relative bg-background p-halftone p-3 flex flex-col">
                  <span className="font-mono text-[9px] uppercase font-bold text-muted-foreground tracking-[0.16em]">
                    Market Trend
                  </span>
                  <div className="flex items-center gap-2.5 font-mono font-black text-[12px] mt-1 tabular-nums">
                    <span className="text-success">
                      ▲{analytics.risingUnits}
                    </span>
                    <span className="text-muted-foreground">
                      ◆{analytics.stableUnits}
                    </span>
                    <span className="text-destructive">
                      ▼{analytics.droppingUnits}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Minimal Atlus-Style Keycap Footer */}
          <div className="hidden sm:flex items-center justify-between gap-4 px-5 py-2 bg-background border-t border-border-strong font-mono text-[9.5px] uppercase tracking-widest text-muted-foreground shrink-0">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5">
                <kbd className="px-1.5 py-0.5 bg-card border border-border-strong text-foreground font-black">
                  ESC
                </kbd>
                Close
              </span>
              <span className="flex items-center gap-1.5">
                <kbd className="px-1.5 py-0.5 bg-card border border-border-strong text-foreground font-black">
                  CLICK
                </kbd>
                {dimension === "tier" && onSelectTier
                  ? "Filter Tier"
                  : "Pin Slice"}
              </span>
              <span className="flex items-center gap-1.5">
                <kbd className="px-1.5 py-0.5 bg-card border border-border-strong text-foreground font-black">
                  HOVER
                </kbd>
                Inspect Segment
              </span>
            </div>
            <span className="font-bold text-foreground/75 tabular-nums">
              {items.length} unique entries
            </span>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

export function ValueBreakdownModal({
  isOpen,
  onClose,
  items,
  onSelectTier,
  onInspectItem,
}: ValueBreakdownModalProps) {
  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <ModalContent
          key="vault-breakdown-modal"
          onClose={onClose}
          items={items}
          onSelectTier={onSelectTier}
          onInspectItem={onInspectItem}
        />
      )}
    </AnimatePresence>,
    document.body
  );
}
