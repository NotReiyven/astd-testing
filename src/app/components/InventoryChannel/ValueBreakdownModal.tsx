import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { GiCrown } from "react-icons/gi";
import { MasterUnit } from "../../../types";
import { InventoryItem } from "../../../store/useInventoryStore";
import { getTier, TIER_CONFIG } from "../../../data";
import { getUnitConservativeValue } from "./inventoryUtils";
import { UnitAvatar } from "../shared/UnitAvatar";

const IconClose = ({ className }: { className?: string }) => (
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
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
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

function ModalContent({
  onClose,
  items,
  onSelectTier,
  onInspectItem,
}: Omit<ValueBreakdownModalProps, "isOpen">) {
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const [dimension, setDimension] = useState<BreakdownDimension>("tier");
  const [assetTab, setAssetTab] = useState<AssetTab>("value");
  const [hoveredIndex, setHoveredIndex] = useState<number | undefined>(
    undefined
  );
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
        color: TIER_CONFIG[tierKey]?.badgeColor || "#5865F2",
      }))
      .sort((a, b) => b.value - a.value);

    const liqColors: Record<string, string> = {
      "High Liquidity": "#4DB6AC",
      "Average Liquidity": "#FACC15",
      "Low Liquidity": "#EF4444",
    };
    const liqData: SliceDatum[] = Array.from(liqMap.entries())
      .map(([key, stats]) => ({
        key,
        name: key,
        value: stats.value,
        count: stats.count,
        color: liqColors[key] || "#5865F2",
      }))
      .sort((a, b) => b.value - a.value);

    const unobColors: Record<string, string> = {
      Unobtainable: "#A855F7",
      Obtainable: "#3B82F6",
    };
    const unobData: SliceDatum[] = Array.from(unobMap.entries())
      .map(([key, stats]) => ({
        key,
        name: key,
        value: stats.value,
        count: stats.count,
        color: unobColors[key] || "#5865F2",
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

  const handleCopyReport = () => {
    const tierLines = analytics.tierData
      .map(
        (t) =>
          `• ${t.name}: ${t.value.toLocaleString()} (${(
            (t.value / (analytics.totalValue || 1)) *
            100
          ).toFixed(1)}%, ${t.count} units)`
      )
      .join("\n");
    const topLines = analytics.topByValue
      .slice(0, 3)
      .map(
        (it, idx) =>
          `#${idx + 1} ${it.master.name} x${it.quantity} — ${(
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

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="wealth-modal-title"
      className="fixed inset-0 z-[100000] flex items-center justify-center p-3 sm:p-4"
    >
      <div
        className="absolute inset-0 bg-background/90 animate-in fade-in duration-150"
        onClick={onClose}
      />

      <div className="game-chamfer bg-card border-2 border-border shadow-2xl w-full max-w-5xl relative z-10 flex flex-col overflow-hidden max-h-[92vh] animate-in fade-in zoom-in-95 duration-200 ease-out">
        {/* Game Header Bar */}
        <div className="game-header-bar relative px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 shrink-0 border-b-2 border-border overflow-hidden">
          <div className="game-halftone pointer-events-none absolute inset-0 z-0" />
          <div className="relative z-10 flex items-center gap-2.5 min-w-0">
            <span className="game-skew px-2 py-1 rounded-[3px] bg-black/30 border border-white/20 text-white text-[10px] font-black italic uppercase shrink-0">
              <span className="game-unskew block leading-none">VAULT</span>
            </span>
            <h2
              id="wealth-modal-title"
              className="text-base sm:text-xl font-black italic uppercase tracking-wider text-white game-text-outline truncate"
            >
              Wealth Distribution
            </h2>
            <span className="hidden sm:inline-flex px-2 py-0.5 rounded-[3px] bg-black/30 border border-white/15 text-[10px] font-mono font-bold text-white/90 shrink-0">
              {analytics.totalUnits} units • {items.length} unique
            </span>
          </div>

          <div className="relative z-10 flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleCopyReport}
              className="game-skew px-3 py-1.5 rounded-[3px] bg-input hover:bg-muted border border-border text-foreground text-[10px] font-black italic uppercase tracking-wider transition-colors cursor-pointer shadow-xs"
              title="Copy breakdown report to clipboard"
            >
              <span className="game-unskew flex items-center gap-1.5 leading-none">
                {copied ? (
                  <>
                    <IconCheck className="w-3 h-3 text-emerald-400" />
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
              className="game-diamond w-8 h-8 bg-[#EF4444] hover:bg-[#DC2626] text-white border-2 border-white/90 flex items-center justify-center shadow-md cursor-pointer transition-transform active:scale-95"
            >
              <IconClose className="w-4 h-4 game-undiamond" />
            </button>
          </div>
        </div>

        {/* Main 2-Column Body */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.08fr_1fr] divide-y-2 lg:divide-y-0 lg:divide-x-2 divide-border overflow-y-auto custom-scrollbar">
          {/* Left Column: Dimension Switcher + Interactive Donut + Breakdown Bars */}
          <div className="p-4 sm:p-6 flex flex-col gap-4">
            {/* Dimension Tabs */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: "tier", label: "By Tier" },
                    { id: "liquidity", label: "Liquidity" },
                    { id: "obtainability", label: "Obtainability" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDimension(tab.id)}
                    className={`game-skew px-3 py-1.5 rounded-[3px] text-[10px] font-black italic uppercase tracking-wider transition-colors cursor-pointer border ${
                      dimension === tab.id
                        ? "bg-primary text-primary-foreground border-primary shadow-sm"
                        : "bg-input text-muted-foreground border-border hover:text-foreground"
                    }`}
                  >
                    <span className="game-unskew block leading-none">
                      {tab.label}
                    </span>
                  </button>
                ))}
              </div>
              {lockedIndex !== undefined && (
                <button
                  type="button"
                  onClick={() => setLockedIndex(undefined)}
                  className="text-[10px] font-mono font-bold text-primary hover:underline cursor-pointer"
                >
                  Reset Selection
                </button>
              )}
            </div>

            {/* Hardware-Accelerated SVG Donut Chart */}
            <div className="h-[220px] sm:h-[240px] w-full relative flex items-center justify-center flex-shrink-0">
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-10 px-10 text-center">
                <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1 truncate max-w-[140px]">
                  {activeSlice ? activeSlice.name : "Total Net Worth"}
                </span>
                <span className="text-2xl sm:text-3xl font-black italic font-mono tracking-tight text-foreground">
                  {(activeSlice
                    ? activeSlice.value
                    : analytics.totalValue
                  ).toLocaleString()}
                </span>
                {activeSlice && (
                  <span className="text-[11px] font-mono font-bold text-primary mt-0.5">
                    {(
                      (activeSlice.value / (analytics.totalValue || 1)) *
                      100
                    ).toFixed(1)}
                    % • {activeSlice.count} units
                  </span>
                )}
              </div>

              {(() => {
                const size = 216;
                const cx = size / 2;
                const cy = size / 2;
                const radius = 82;
                const circumference = 2 * Math.PI * radius;
                const gapPx = data.length > 1 ? 5 : 0;
                const total = analytics.totalValue || 1;
                let cumulativeOffset = 0;

                return (
                  <svg
                    viewBox={`0 0 ${size} ${size}`}
                    className="w-[216px] h-[216px] -rotate-90 select-none"
                    role="img"
                    aria-label="Wealth distribution donut chart"
                  >
                    <circle
                      cx={cx}
                      cy={cy}
                      r={radius + 16}
                      fill="none"
                      stroke="var(--border)"
                      strokeWidth={1}
                      strokeDasharray="4 6"
                      opacity={0.75}
                    />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={radius}
                      fill="none"
                      stroke="var(--muted)"
                      strokeWidth={18}
                      opacity={0.4}
                    />
                    {data.map((entry, idx) => {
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
                          strokeWidth={isSelected ? 24 : 18}
                          strokeDasharray={`${dashLen} ${circumference}`}
                          strokeDashoffset={dashOffset}
                          strokeLinecap="butt"
                          opacity={isDimmed ? 0.3 : 1}
                          style={
                            isSelected
                              ? { filter: `drop-shadow(0 0 8px ${entry.color})` }
                              : undefined
                          }
                          className="cursor-pointer transition-[stroke-width,opacity,filter] duration-200 ease-out"
                          onMouseEnter={() => setHoveredIndex(idx)}
                          onMouseLeave={() => setHoveredIndex(undefined)}
                          onClick={() =>
                            setLockedIndex((prev) =>
                              prev === idx ? undefined : idx
                            )
                          }
                        />
                      );
                    })}
                  </svg>
                );
              })()}
            </div>

            {/* Kinetic Breakdown Ledger */}
            <div
              key={dimension}
              className="game-chamfer-sm border-2 border-border/70 p-1.5 flex flex-col gap-1 overflow-hidden bg-popover/25"
            >
              {data.map((entry, idx) => {
                const pct =
                  analytics.totalValue > 0
                    ? (entry.value / analytics.totalValue) * 100
                    : 0;
                const isActive = activeIndex === idx;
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
                        setLockedIndex((prev) => (prev === idx ? undefined : idx));
                      }
                    }}
                    style={{ animationDelay: `${idx * 40}ms` }}
                    className={`game-stagger-in game-sheen flex items-center justify-between gap-3 px-3.5 py-2.5 transition-all duration-200 cursor-pointer group ${
                      isActive ? "bg-muted/75" : "hover:bg-muted/45"
                    }`}
                    title={
                      dimension === "tier" && onSelectTier
                        ? `Filter vault to ${entry.name}`
                        : "Highlight slice"
                    }
                  >
                    <div className="flex items-center gap-2.5 min-w-0 transition-transform duration-200 group-hover:translate-x-1">
                      <span
                        className="w-1.5 h-5 -skew-x-12 shrink-0"
                        style={{ backgroundColor: entry.color }}
                      />
                      <span className="text-[12.5px] font-black italic uppercase tracking-wide text-foreground truncate">
                        {entry.name}
                      </span>
                      {idx === 0 && (
                        <GiCrown className="w-3.5 h-3.5 text-yellow-500 fill-current shrink-0" />
                      )}
                      <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                        {entry.count}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 font-mono">
                      <span className="text-[11px] text-muted-foreground">
                        {pct.toFixed(1)}%
                      </span>
                      <span className="text-[13px] font-black text-foreground tabular-nums w-20 text-right">
                        {entry.value.toLocaleString()}
                      </span>
                    </div>
                  </div>
                );
              })}
              {data.length === 0 && (
                <div className="text-center py-6 text-xs text-muted-foreground">
                  No valued units in vault yet.
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Asset Roster + Telemetry Strip */}
          <div className="p-4 sm:p-6 bg-popover/20 flex flex-col justify-between gap-5">
            <div className="flex flex-col gap-3">
              {/* Leaderboard Header + Mode Switcher */}
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[11px] font-black italic text-muted-foreground uppercase tracking-widest">
                  {assetTab === "value"
                    ? "Top Vault Stacks"
                    : "Largest Duplicate Stacks"}
                </h3>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setAssetTab("value")}
                    className={`game-skew px-2.5 py-1 rounded-[3px] text-[10px] font-black italic uppercase tracking-wider cursor-pointer border ${
                      assetTab === "value"
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-input text-muted-foreground border-border hover:text-foreground"
                    }`}
                  >
                    <span className="game-unskew block leading-none">
                      Top Value
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAssetTab("stacks")}
                    className={`game-skew px-2.5 py-1 rounded-[3px] text-[10px] font-black italic uppercase tracking-wider cursor-pointer border ${
                      assetTab === "stacks"
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-input text-muted-foreground border-border hover:text-foreground"
                    }`}
                  >
                    <span className="game-unskew block leading-none">
                      Most Qty
                    </span>
                  </button>
                </div>
              </div>

              {/* Kinetic Asset Roster */}
              <div
                key={assetTab}
                className="game-chamfer-sm border-2 border-border/70 p-1.5 flex flex-col gap-1 overflow-hidden bg-card"
              >
                {displayedAssets.map((item, idx) => {
                  const unitVal = getUnitConservativeValue(item.master);
                  const stackVal = unitVal * item.quantity;
                  const share =
                    analytics.totalValue > 0
                      ? (stackVal / analytics.totalValue) * 100
                      : 0;
                  const tier = getTier(item.master);
                  const tierColor = TIER_CONFIG[tier]?.badgeColor || "#5865F2";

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
                      style={{ animationDelay: `${idx * 45}ms` }}
                      className={`game-stagger-in game-sheen w-full text-left flex items-center gap-3 px-3.5 py-2.5 hover:bg-muted/45 transition-all duration-200 group relative ${
                        onInspectItem ? "cursor-pointer" : "cursor-default"
                      }`}
                    >
                      <span
                        className="absolute left-0 top-1.5 bottom-1.5 w-[3px] opacity-60 group-hover:opacity-100 transition-opacity"
                        style={{ backgroundColor: tierColor }}
                      />
                      <div className="game-chamfer-sm w-9 h-9 flex-shrink-0 relative overflow-hidden bg-popover border border-border">
                        <UnitAvatar
                          unitId={item.master.id}
                          unitName={item.master.name}
                          imageUrl={item.master.imageUrl}
                        />
                      </div>

                      <div className="flex flex-col flex-1 min-w-0 transition-transform duration-200 group-hover:translate-x-0.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-black italic uppercase text-[13px] text-foreground truncate leading-tight">
                            {item.master.name}
                          </span>
                          {item.quantity > 1 && (
                            <span className="text-[10px] font-mono font-black text-primary shrink-0">
                              ×{item.quantity}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5 text-[10px] font-mono text-muted-foreground">
                          <span className="font-bold" style={{ color: tierColor }}>
                            {tier}
                          </span>
                          <span>·</span>
                          <span>{share.toFixed(1)}%</span>
                          {item.quantity > 1 && (
                            <>
                              <span>·</span>
                              <span>{unitVal.toLocaleString()} ea</span>
                            </>
                          )}
                        </div>
                      </div>

                      <span className="font-mono font-black text-[13.5px] text-foreground shrink-0 tabular-nums">
                        {stackVal.toLocaleString()}
                      </span>
                    </button>
                  );
                })}
                {displayedAssets.length === 0 && (
                  <div className="text-sm text-muted-foreground text-center py-8">
                    No assets found.
                  </div>
                )}
              </div>
            </div>

            {/* Clean Horizontal Telemetry Strip */}
            <div className="border-2 border-border/70 rounded-[6px] bg-card grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-1 overflow-hidden">
              <div className="p-3 flex flex-col">
                <span className="text-[9px] uppercase font-bold text-muted-foreground tracking-wider">
                  Total Units
                </span>
                <span className="font-mono font-black text-[15px] text-foreground mt-0.5">
                  {analytics.totalUnits.toLocaleString()}
                </span>
              </div>
              <div className="p-3 flex flex-col">
                <span className="text-[9px] uppercase font-bold text-muted-foreground tracking-wider">
                  Avg / Median
                </span>
                <span className="font-mono font-black text-[15px] text-foreground mt-0.5">
                  {analytics.totalUnits > 0
                    ? Math.floor(
                        analytics.totalValue / analytics.totalUnits
                      ).toLocaleString()
                    : 0}
                  <span className="text-[11px] font-normal text-muted-foreground">
                    {" "}
                    / {analytics.medianUnitValue.toLocaleString()}
                  </span>
                </span>
              </div>
              <div className="p-3 flex flex-col">
                <span className="text-[9px] uppercase font-bold text-muted-foreground tracking-wider">
                  Top-3 Share
                </span>
                <span className="font-mono font-black text-[15px] text-foreground mt-0.5">
                  {analytics.top3Concentration.toFixed(1)}%
                </span>
              </div>
              <div className="p-3 flex flex-col">
                <span className="text-[9px] uppercase font-bold text-muted-foreground tracking-wider">
                  Market Trend
                </span>
                <div className="flex items-center gap-2 font-mono font-bold text-[11px] mt-1">
                  <span className="text-[#34a853]">▲{analytics.risingUnits}</span>
                  <span className="text-muted-foreground">
                    ●{analytics.stableUnits}
                  </span>
                  <span className="text-destructive">
                    ▼{analytics.droppingUnits}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ValueBreakdownModal({
  isOpen,
  onClose,
  items,
  onSelectTier,
  onInspectItem,
}: ValueBreakdownModalProps) {
  if (!isOpen) return null;
  return createPortal(
    <ModalContent
      onClose={onClose}
      items={items}
      onSelectTier={onSelectTier}
      onInspectItem={onInspectItem}
    />,
    document.body
  );
}