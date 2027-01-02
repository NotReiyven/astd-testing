// ================================================
// FILE: src/app/components/MainCanvas/HistoryModal/MarketStatsPanel.tsx
// ================================================

import { MasterUnit } from "../../../../types";
import { getRarityTooltip, getLiquidityTooltip } from "../../../../data";
import { triggerHaptic } from "../../../../data/helpers";
import { TimelineEvent, formatShortDate } from "./formatters";

type Metric = "value" | "rarity" | "liquidity";

interface MarketStatsPanelProps {
  activeMetric: Metric;
  setActiveMetric: (m: Metric) => void;
  currentUnit: MasterUnit;
  currentValFormatted: string;
  currentRarityVal: number;
  currentLiqVal: string;
  rangeSummary: {
    valuePct: number | null;
    valueDelta: number | null;
    rarityDelta: number | null;
    maxVal: number;
    minVal: number;
  };
  latestChangeEvent: TimelineEvent | null;
}

export function MarketStatsPanel({
  activeMetric,
  setActiveMetric,
  currentUnit,
  currentValFormatted,
  currentRarityVal,
  currentLiqVal,
  rangeSummary,
  latestChangeEvent,
}: MarketStatsPanelProps) {
  const isOwnerChoice = currentValFormatted === "Owner's Choice";
  const hasValueShift =
    rangeSummary.valuePct !== null &&
    rangeSummary.valueDelta !== null &&
    rangeSummary.valueDelta !== 0;

  const hasUnitNotes = Boolean(
    currentUnit.notice ||
      (currentUnit.secondaryTags && currentUnit.secondaryTags.length > 0)
  );

  return (
    <aside
      aria-label="Unit stats"
      className="flex flex-col min-w-0 bg-background border-b-2 lg:border-b-0 lg:border-r-2 border-foreground/25 divide-y-2 divide-foreground/15"
    >
      {/* Metric Switcher: Value, Rarity, Liquidity */}
      <section className="p-4 sm:p-5 flex flex-col gap-2.5">
        <div
          role="tablist"
          aria-label="Switch chart metric"
          className="flex flex-col gap-2.5 px-1"
        >
          {/* Current Value */}
          <button
            type="button"
            role="tab"
            aria-selected={activeMetric === "value"}
            onClick={() => {
              triggerHaptic("light");
              setActiveMetric("value");
            }}
            className={`relative p-skew text-left w-full border-2 transition-colors cursor-pointer focus-visible:outline-none ${
              activeMetric === "value"
                ? "bg-foreground text-background border-foreground"
                : "bg-card text-foreground border-foreground/20 hover:border-foreground"
            }`}
          >
            <div className="p-unskew relative z-10 px-3.5 py-3 flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`font-mono text-[10px] font-bold uppercase tracking-[0.16em] ${
                    activeMetric === "value"
                      ? "text-background/70"
                      : "text-muted-foreground"
                  }`}
                >
                  Value
                </span>
                {hasValueShift && rangeSummary.valuePct !== null && (
                  <span
                    className={`font-mono text-[10.5px] font-black tabular-nums ${
                      activeMetric === "value"
                        ? "px-1.5 py-0.5 bg-background/15 text-background"
                        : rangeSummary.valuePct >= 0
                        ? "text-emerald-500"
                        : "text-red-400"
                    }`}
                  >
                    {rangeSummary.valuePct >= 0 ? "+" : "-"}
                    {Math.abs(rangeSummary.valuePct).toFixed(1)}%
                  </span>
                )}
              </div>

              <span className="text-[24px] sm:text-[28px] font-black italic font-mono tracking-tight truncate leading-none py-0.5 tabular-nums">
                {isOwnerChoice ? (
                  <span
                    className={
                      activeMetric === "value"
                        ? "bg-gradient-to-r from-[#7e22ce] via-[#be185d] to-[#b45309] bg-clip-text text-transparent"
                        : "bg-gradient-to-r from-[#c084fc] via-[#f472b6] to-[#fbbf24] bg-clip-text text-transparent"
                    }
                  >
                    Owner&apos;s Choice
                  </span>
                ) : (
                  currentValFormatted
                )}
              </span>
            </div>
          </button>

          {/* Rarity & Liquidity */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              role="tab"
              aria-selected={activeMetric === "rarity"}
              data-tooltip={getRarityTooltip(currentRarityVal)}
              data-tooltip-side="top"
              onClick={() => {
                triggerHaptic("light");
                setActiveMetric("rarity");
              }}
              className={`relative p-skew text-left border-2 transition-colors cursor-pointer focus-visible:outline-none ${
                activeMetric === "rarity"
                  ? "bg-foreground text-background border-foreground"
                  : "bg-card text-foreground border-foreground/20 hover:border-foreground"
              }`}
            >
              <div className="p-unskew relative z-10 px-3 py-2.5 flex flex-col gap-0.5">
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`font-mono text-[9.5px] font-bold uppercase tracking-wider ${
                      activeMetric === "rarity"
                        ? "text-background/70"
                        : "text-muted-foreground"
                    }`}
                  >
                    Rarity
                  </span>
                  {rangeSummary.rarityDelta !== null &&
                    rangeSummary.rarityDelta !== 0 && (
                      <span className="font-mono text-[9.5px] font-black tabular-nums">
                        {rangeSummary.rarityDelta > 0 ? "+" : "-"}
                        {Math.abs(rangeSummary.rarityDelta)}
                      </span>
                    )}
                </div>
                <div className="flex items-baseline gap-1 font-mono tabular-nums">
                  <span className="text-[20px] font-black italic leading-none">
                    {currentRarityVal}
                  </span>
                  <span
                    className={`text-[11px] font-bold ${
                      activeMetric === "rarity"
                        ? "text-background/60"
                        : "text-muted-foreground"
                    }`}
                  >
                    /20
                  </span>
                </div>
              </div>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeMetric === "liquidity"}
              data-tooltip={getLiquidityTooltip(currentLiqVal)}
              data-tooltip-side="top"
              onClick={() => {
                triggerHaptic("light");
                setActiveMetric("liquidity");
              }}
              className={`relative p-skew text-left border-2 transition-colors cursor-pointer focus-visible:outline-none ${
                activeMetric === "liquidity"
                  ? "bg-foreground text-background border-foreground"
                  : "bg-card text-foreground border-foreground/20 hover:border-foreground"
              }`}
            >
              <div className="p-unskew relative z-10 px-3 py-2.5 flex flex-col gap-0.5 min-w-0">
                <span
                  className={`font-mono text-[9.5px] font-bold uppercase tracking-wider ${
                    activeMetric === "liquidity"
                      ? "text-background/70"
                      : "text-muted-foreground"
                  }`}
                >
                  Liquidity
                </span>
                <span className="text-[16px] font-black italic uppercase font-mono truncate leading-tight">
                  {currentLiqVal}
                </span>
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* Clean Quick Overview */}
      <section className="p-4 sm:p-5 flex flex-col gap-2.5">
        <h3 className="font-mono text-[10px] font-black text-muted-foreground uppercase tracking-[0.18em]">
          Overview
        </h3>
        <dl className="flex flex-col divide-y divide-foreground/10 text-[12px]">
          {activeMetric !== "liquidity" && rangeSummary.maxVal > 0 && (
            <>
              <div className="py-2 flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">Range High</dt>
                <dd className="font-mono font-bold text-foreground tabular-nums">
                  {rangeSummary.maxVal.toLocaleString()}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">Range Low</dt>
                <dd className="font-mono font-bold text-foreground tabular-nums">
                  {rangeSummary.minVal.toLocaleString()}
                </dd>
              </div>
            </>
          )}

          {currentUnit.obtainability && (
            <div className="py-2 flex items-center justify-between gap-2">
              <dt className="text-muted-foreground">Obtainability</dt>
              <dd className="font-mono font-bold text-foreground">
                {currentUnit.obtainability === "UNOB"
                  ? "Unobtainable"
                  : "Obtainable"}
              </dd>
            </div>
          )}

          <div className="py-2 flex items-center justify-between gap-2">
            <dt className="text-muted-foreground">Last Changed</dt>
            <dd className="font-mono font-bold text-foreground text-right">
              {latestChangeEvent
                ? formatShortDate(latestChangeEvent.snap.recorded_at)
                : "No changes yet"}
            </dd>
          </div>
        </dl>
      </section>

      {/* Unit Note & Tags (Shown Once) */}
      {hasUnitNotes && (
        <section
          aria-label="Unit notes"
          className="p-4 sm:p-5 flex flex-col gap-2.5"
        >
          <h3 className="font-mono text-[10px] font-black text-muted-foreground uppercase tracking-[0.18em]">
            Unit Notes
          </h3>
          {currentUnit.notice && (
            <p className="text-[12.5px] text-foreground/90 leading-relaxed">
              {currentUnit.notice}
            </p>
          )}
          {currentUnit.secondaryTags &&
            currentUnit.secondaryTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {currentUnit.secondaryTags.map((tag) => (
                  <span
                    key={tag}
                    className="p-skew px-2.5 py-0.5 bg-card border border-foreground/25 text-[10px] font-black uppercase tracking-wider text-foreground"
                  >
                    <span className="p-unskew block leading-none">{tag}</span>
                  </span>
                ))}
              </div>
            )}
        </section>
      )}
    </aside>
  );
}
