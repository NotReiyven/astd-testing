// ================================================
// FILE: src/app/components/MainCanvas/HistoryModal/HistoricalChart.tsx
// ================================================

import { motion } from "framer-motion";
import { HistorySnapshot } from "../../../../hooks/useUnitHistory";
import { GRID_STATUS_CFG } from "../../../../data";
import { triggerHaptic } from "../../../../data/helpers";
import { BrandLogo } from "../../shared/BrandLogo";
import {
  ChartPoint,
  formatLiquidityLabel,
  formatSnapValue,
} from "./formatters";

type Metric = "value" | "rarity" | "liquidity";
type RangeKey = "7D" | "30D" | "90D" | "ALL";

interface HistoricalChartProps {
  activeMetric: Metric;
  setActiveMetric: (m: Metric) => void;

  currentConfig: {
    label: string;
    color: string;
    gradientId: string;
    unitLabel: string;
  };

  filteredHistory: HistorySnapshot[];
  chartData: ChartPoint[];
  plottableChartData: ChartPoint[];
  rangeSummary: { maxVal: number; minVal: number };
  ocSnapshotCount: number;

  rangeFilter: RangeKey;
  setRangeFilter: (r: RangeKey) => void;
  displayHistoryLength: number;
  rangeCounts: Record<RangeKey, number>;

  selectedSnapId: string | null;
  setSelectedSnapId: (id: string | null) => void;
  selectedPoint: ChartPoint | null;
  handleSelectSnapshot: (id: string, scrollIntoTimeline?: boolean) => void;

  RechartsLib: typeof import("recharts") | null;
  showChartSkeleton: boolean;
  error: string | null;

  handleChartKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => void;
  handleStepSnapshot: (dir: -1 | 1) => void;

  baseline7dValue: number | null;
  mean30d: number | null;
  std30d: number | null;
}

const METRIC_INDEX: Record<Metric, string> = {
  value: "01",
  rarity: "02",
  liquidity: "03",
};

function computeNiceYAxis(
  activeMetric: Metric,
  minVal: number,
  maxVal: number
): { domain: [number | string, number | string]; ticks?: number[] } {
  if (activeMetric === "liquidity") {
    return { domain: [0.5, 3.5], ticks: [1, 2, 3] };
  }
  if (activeMetric === "rarity") {
    if (minVal === maxVal) {
      const lo = Math.max(0, minVal - 2);
      const hi = Math.min(20, maxVal + 2);
      return {
        domain: [lo, hi],
        ticks: Array.from(new Set([lo, minVal, hi])).sort((a, b) => a - b),
      };
    }
    return { domain: ["auto", "auto"] };
  }
  // Value metric: prevent duplicate or cluttered quarter-step ticks (e.g. 650k x5 or 5.8k/6.3k)
  if (maxVal > 0 && minVal === maxVal) {
    const pad = Math.max(Math.round(maxVal * 0.1), 100);
    const lo = Math.max(0, maxVal - pad);
    const hi = maxVal + pad;
    return {
      domain: [lo, hi],
      ticks: Array.from(new Set([lo, maxVal, hi])),
    };
  }
  if (maxVal > minVal) {
    const mid = Math.round((minVal + maxVal) / 2);
    return {
      domain: [minVal, maxVal],
      ticks: Array.from(new Set([minVal, mid, maxVal])),
    };
  }
  return { domain: ["auto", "auto"] };
}

export function HistoricalChart({
  activeMetric,
  setActiveMetric,
  currentConfig,
  filteredHistory,
  chartData,
  plottableChartData,
  rangeSummary,
  ocSnapshotCount,
  rangeFilter,
  setRangeFilter,
  displayHistoryLength,
  rangeCounts,
  selectedSnapId,
  setSelectedSnapId,
  selectedPoint,
  handleSelectSnapshot,
  RechartsLib,
  showChartSkeleton,
  error,
  handleChartKeyDown,
  handleStepSnapshot,
  baseline7dValue,
  mean30d,
  std30d,
}: HistoricalChartProps) {
  const displayLen = filteredHistory.length;
  const latestSnap = filteredHistory[filteredHistory.length - 1];

  const currentValFormatted = latestSnap ? formatSnapValue(latestSnap) : "N/A";
  const currentRarityVal = latestSnap?.rarity ?? 0;
  const currentLiqVal = formatLiquidityLabel(latestSnap?.liquidity);

  const CustomizedDot = (props: {
    cx?: number;
    cy?: number;
    payload?: ChartPoint;
  }) => {
    const { cx, cy, payload } = props;
    if (cx === undefined || cy === undefined || !payload) return null;

    const isSelected = payload.snapId === selectedSnapId;
    const isMax =
      activeMetric !== "liquidity" &&
      payload.value === rangeSummary.maxVal &&
      plottableChartData.length > 1 &&
      rangeSummary.maxVal !== rangeSummary.minVal;
    const isMin =
      activeMetric !== "liquidity" &&
      payload.value === rangeSummary.minVal &&
      plottableChartData.length > 1 &&
      rangeSummary.minVal !== rangeSummary.maxVal;

    const handleDotClick = (e: React.MouseEvent) => {
      e.stopPropagation();
      handleSelectSnapshot(payload.snapId, true);
    };

    if (isSelected) {
      return (
        <g onClick={handleDotClick} className="cursor-pointer">
          <rect
            x={cx - 7}
            y={cy - 7}
            width={14}
            height={14}
            transform={`rotate(45 ${cx} ${cy})`}
            fill="none"
            stroke="var(--foreground)"
            strokeWidth={1.5}
          />
          <rect
            x={cx - 4}
            y={cy - 4}
            width={8}
            height={8}
            transform={`rotate(45 ${cx} ${cy})`}
            fill="var(--foreground)"
            stroke="var(--background)"
            strokeWidth={1.5}
          />
        </g>
      );
    }

    if (isMax) {
      return (
        <g onClick={handleDotClick} className="cursor-pointer">
          <rect
            x={cx - 4}
            y={cy - 4}
            width={8}
            height={8}
            transform={`rotate(45 ${cx} ${cy})`}
            fill="#10b981"
            stroke="var(--background)"
            strokeWidth={1.5}
          />
        </g>
      );
    }

    if (isMin) {
      return (
        <g onClick={handleDotClick} className="cursor-pointer">
          <rect
            x={cx - 4}
            y={cy - 4}
            width={8}
            height={8}
            transform={`rotate(45 ${cx} ${cy})`}
            fill="#dc2626"
            stroke="var(--background)"
            strokeWidth={1.5}
          />
        </g>
      );
    }

    return (
      <rect
        x={cx - 3}
        y={cy - 3}
        width={6}
        height={6}
        transform={`rotate(45 ${cx} ${cy})`}
        onClick={handleDotClick}
        className="cursor-pointer"
        fill="var(--background)"
        stroke={currentConfig.color}
        strokeWidth={1.75}
      />
    );
  };

  const CustomChartTooltip = ({
    active,
    payload,
  }: {
    active?: boolean;
    payload?: Array<{ payload?: ChartPoint }>;
  }) => {
    if (!active || !payload || payload.length === 0) return null;
    const point = payload[0]?.payload;
    if (!point) return null;

    const snapStatusCfg =
      GRID_STATUS_CFG[point.fullSnap.status as keyof typeof GRID_STATUS_CFG];

    return (
      <div className="bg-popover border border-border-strong p-cut-sm p-3 p-hard-shadow-sm min-w-[205px] max-w-[260px] flex flex-col gap-1.5 pointer-events-none tabular-nums">
        <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono text-muted-foreground">
          <span>{point.fullDate}</span>
          {snapStatusCfg && (
            <span
              className="game-skew text-[9px] font-mono font-bold uppercase tracking-wider px-2 py-[1px] rounded-[2px] shrink-0 border"
              style={{
                backgroundColor: snapStatusCfg.bg,
                color: "#ffffff",
                borderColor: snapStatusCfg.border,
              }}
            >
              <span className="game-unskew block game-text-outline">
                {snapStatusCfg.label}
              </span>
            </span>
          )}
        </div>

        <div className="flex items-baseline justify-between gap-3 pt-0.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            {currentConfig.unitLabel}
            {point.isRange && activeMetric === "value" ? " (Range)" : ""}
          </span>
          <span className="text-[16px] font-black italic font-mono text-foreground">
            {point.displayLabel}
          </span>
        </div>

        {point.prevDisplayLabel !== null &&
          point.deltaFromPrev !== null &&
          point.deltaFromPrev !== 0 && (
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono pt-1.5 border-t border-border">
              <span className="text-muted-foreground font-sans text-[10.5px]">
                vs Prev
              </span>
              <span
                className={`font-black ${
                  point.deltaFromPrev > 0 ? "text-emerald-500" : "text-red-400"
                }`}
              >
                {activeMetric === "liquidity"
                  ? `${point.prevDisplayLabel} → ${point.displayLabel}`
                  : `${point.deltaFromPrev > 0 ? "+" : "-"}${Math.abs(
                      point.deltaFromPrev
                    ).toLocaleString()}${
                      point.pctFromPrev !== null
                        ? ` (${point.pctFromPrev >= 0 ? "+" : "-"}${Math.abs(
                            point.pctFromPrev
                          ).toFixed(1)}%)`
                        : ""
                    }`}
              </span>
            </div>
          )}
      </div>
    );
  };

  const hasBand =
    activeMetric === "value" && mean30d !== null && std30d !== null && std30d > 0;
  const yAxisCfg = computeNiceYAxis(
    activeMetric,
    rangeSummary.minVal,
    rangeSummary.maxVal
  );

  return (
    <section
      aria-label="Historical chart"
      className="flex flex-col gap-3.5 min-w-0 w-full"
    >
      {/* Editorial Chart Header + Ghost Numeral + Sliding Range Bar */}
      <div className="relative flex flex-col sm:flex-row sm:items-end justify-between gap-3.5 pb-3 border-b border-border-strong overflow-hidden">
        <span
          aria-hidden="true"
          className="hidden md:block absolute right-52 -bottom-5 text-[84px] font-black italic leading-none p-ghost-num opacity-30"
        >
          {METRIC_INDEX[activeMetric]}
        </span>

        <div className="relative z-10 flex flex-col gap-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rotate-45 bg-foreground shrink-0" />
            <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
              Chart · {METRIC_INDEX[activeMetric]}
            </span>
          </div>
          <h3 className="text-foreground text-[20px] sm:text-[24px] font-black italic uppercase tracking-tight leading-none flex items-center gap-2">
            <span
              aria-hidden="true"
              className="w-0 h-0 border-y-[5px] border-y-transparent border-l-[7px] border-l-foreground shrink-0"
            />
            <span>{currentConfig.label}</span>
          </h3>
          <div className="flex items-center gap-2 text-[11px] font-mono text-muted-foreground flex-wrap mt-0.5 tabular-nums">
            <span>
              {filteredHistory.length} record
              {filteredHistory.length === 1 ? "" : "s"}
            </span>
            {activeMetric !== "liquidity" && plottableChartData.length > 1 && (
              <>
                <span className="opacity-45">/</span>
                <span>
                  HI{" "}
                  <strong className="text-foreground font-black">
                    {rangeSummary.maxVal.toLocaleString()}
                  </strong>
                </span>
                <span className="opacity-45">/</span>
                <span>
                  LO{" "}
                  <strong className="text-foreground font-black">
                    {rangeSummary.minVal.toLocaleString()}
                  </strong>
                </span>
              </>
            )}
            {activeMetric === "value" && ocSnapshotCount > 0 && (
              <span className="p-skew px-2 py-0.5 bg-card border border-border-strong text-[9.5px] font-black uppercase text-foreground ml-0.5">
                <span className="p-unskew block leading-none">
                  {ocSnapshotCount} O/C
                </span>
              </span>
            )}
            {hasBand && (
              <span
                data-tooltip="Normal 30-day price swing around the average."
                data-tooltip-side="top"
                className="cursor-help"
              >
                / 30D Swing ±
                {std30d!.toLocaleString(undefined, {
                  maximumFractionDigits: 0,
                })}
              </span>
            )}
            {baseline7dValue !== null && activeMetric === "value" && (
              <span>
                / 7D{" "}
                <strong className="text-foreground">
                  {baseline7dValue.toLocaleString(undefined, {
                    maximumFractionDigits: 0,
                  })}
                </strong>
              </span>
            )}
          </div>
        </div>

        {/* Slanted Sliding Range Switcher */}
        <div
          className="relative z-10 p-skew bg-background border border-border-strong p-0.5 inline-flex items-center gap-0.5 font-mono self-start sm:self-end mx-1 shrink-0 md:-rotate-[0.65deg]"
          role="group"
          aria-label="Filter chart by time range"
        >
          {(["7D", "30D", "90D", "ALL"] as const).map((rk) => {
            const active = rangeFilter === rk;
            const disabled = rk !== "ALL" && displayHistoryLength <= 1;
            return (
              <button
                key={rk}
                type="button"
                disabled={disabled}
                onClick={() => {
                  triggerHaptic("light");
                  setRangeFilter(rk);
                }}
                className={`relative px-2.5 py-1 text-[10px] font-black uppercase tracking-wider transition-colors focus-visible:outline-none ${
                  disabled
                    ? "opacity-35 cursor-not-allowed text-muted-foreground"
                    : active
                    ? "text-background cursor-pointer"
                    : "text-muted-foreground hover:text-foreground cursor-pointer"
                }`}
                title={
                  rk === "ALL"
                    ? `Show all ${rangeCounts.ALL} snapshots`
                    : `Filter to last ${rk} (${rangeCounts[rk]} snapshots)`
                }
              >
                {active && !disabled && (
                  <motion.span
                    layoutId="history-range-plate"
                    transition={{ type: "spring", stiffness: 520, damping: 38 }}
                    className="absolute inset-0 bg-foreground"
                  />
                )}
                <span className="p-unskew relative z-10 block leading-none">
                  {rk}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Plain-English Quick Read Bar */}
      {(() => {
        const latestStatusCfg = latestSnap?.status
          ? GRID_STATUS_CFG[latestSnap.status as keyof typeof GRID_STATUS_CFG]
          : null;
        let quickRead = "";
        if (activeMetric === "value") {
          if (plottableChartData.length >= 2) {
            const firstPt = plottableChartData[0];
            const lastPt = plottableChartData[plottableChartData.length - 1];
            const firstVal = firstPt.value ?? 0;
            const lastVal = lastPt.value ?? 0;
            const diff = lastVal - firstVal;
            const pct = firstVal > 0 ? (diff / firstVal) * 100 : 0;
            const movePart =
              diff === 0
                ? `Holding steady at ${lastPt.displayLabel} across this ${rangeFilter} window.`
                : diff > 0
                ? `Up +${diff.toLocaleString()} (+${pct.toFixed(1)}%) across this ${rangeFilter} window.`
                : `Down ${diff.toLocaleString()} (${pct.toFixed(1)}%) across this ${rangeFilter} window.`;
            const liqLow = currentLiqVal.toLowerCase();
            const liqPart = liqLow.includes("high")
              ? "High liquidity means active buyers are easy to find."
              : liqLow.includes("low")
              ? "Low liquidity means finding fair offers can take patience."
              : "Average liquidity means it trades at a normal pace.";
            const tagPart = latestStatusCfg
              ? ` Tagged ${latestStatusCfg.label}.`
              : "";
            quickRead = `${movePart} ${liqPart}${tagPart}`;
          } else if (ocSnapshotCount > 0) {
            quickRead =
              "Priced as Owner's Choice. Value is negotiated directly with holders.";
          }
        } else if (activeMetric === "rarity") {
          quickRead = `Rarity sits at ${currentRarityVal}/20. Higher numbers mean fewer copies exist in ASTD.`;
        } else {
          quickRead = `Liquidity is currently ${currentLiqVal}. High trades quickly; Low takes more time to move.`;
        }

        if (!quickRead) return null;

        return (
          <div className="px-3.5 py-2 bg-card border border-border-strong p-cut-sm flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span className="p-skew px-1.5 py-[1px] bg-foreground text-background font-mono text-[9px] font-black uppercase shrink-0">
                <span className="p-unskew block">Quick Read</span>
              </span>
              <span className="text-foreground/90 leading-snug">
                {quickRead}
              </span>
            </div>
            {activeMetric !== "liquidity" && plottableChartData.length > 1 && (
              <div className="flex items-center gap-3 font-mono text-[10px] text-muted-foreground shrink-0">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rotate-45 bg-[#10b981] inline-block" />
                  Peak
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rotate-45 bg-[#dc2626] inline-block" />
                  Low
                </span>
              </div>
            )}
          </div>
        );
      })()}

      {/* Main Chart Viewport Frame */}
      <div className="relative md:rotate-[0.2deg]">
        <div
          aria-hidden="true"
          className="hidden sm:block absolute inset-0 translate-x-[5px] translate-y-[5px] bg-foreground/12 border border-foreground/25 p-cut-sm pointer-events-none"
        />
        <div className="relative z-10 p-cut-sm border border-border-strong bg-background/95 overflow-hidden flex flex-col w-full min-w-0">
          {/* Diagonal slash corner accent */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-10 -left-10 w-40 h-40 p-slash-bg rotate-12 opacity-45 z-10"
          />
          {/* Corner Registration Marks */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-2 left-2 w-2.5 h-2.5 border-t border-l border-foreground/45 z-20"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-12 right-2 w-2.5 h-2.5 border-b border-r border-foreground/45 z-20"
        />

        {showChartSkeleton ? (
          <div className="h-[310px] sm:h-[340px] p-6 flex flex-col justify-evenly w-full p-halftone">
            <div className="border-t border-border-strong/50" />
            <div className="border-t border-border-strong/50" />
            <div className="border-t border-border-strong/50" />
            <div className="border-t border-border-strong/50" />
          </div>
        ) : error ? (
          <div className="h-[310px] sm:h-[340px] flex flex-col items-center justify-center text-center p-6 gap-2 w-full">
            <span className="text-[14px] font-black uppercase tracking-wider text-red-400">
              Unable to Load Unit History
            </span>
            <p className="text-[12.5px] text-muted-foreground max-w-sm">
              {error}
            </p>
          </div>
        ) : displayLen <= 1 ? (
          <div className="flex flex-col items-center justify-center h-[310px] sm:h-[340px] text-center p-6 gap-2.5 w-full p-halftone">
            <span className="w-2.5 h-2.5 rotate-45 bg-foreground" />
            <p className="text-foreground font-black italic uppercase tracking-wide text-[16px]">
              First Price Logged
            </p>
            <p className="text-muted-foreground text-[13px] max-w-md leading-relaxed">
              1 record saved ({currentValFormatted}, Rarity{" "}
              {currentRarityVal}/20, {currentLiqVal} liquidity). Trend lines
              show up once another update is logged.
            </p>
          </div>
        ) : activeMetric === "value" && plottableChartData.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-[310px] sm:h-[340px] text-center p-6 gap-4 w-full p-halftone">
            <div className="flex flex-col gap-1.5">
              <p className="text-foreground font-black italic uppercase text-[16px]">
                Owner&apos;s Choice (Non-Numeric)
              </p>
              <p className="text-muted-foreground text-[12.5px] max-w-md leading-relaxed">
                This unit is listed as Owner&apos;s Choice in this range and
                cannot be plotted on a numeric scale.
              </p>
            </div>
            <div className="flex items-center gap-2.5 px-1">
              <button
                type="button"
                onClick={() => setActiveMetric("rarity")}
                className="p-skew p-hard-press px-4 py-2 bg-card hover:bg-foreground hover:text-background border border-border-strong text-foreground text-[11px] font-black uppercase tracking-wider cursor-pointer"
              >
                <span className="p-unskew block">View Rarity</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveMetric("liquidity")}
                className="p-skew p-hard-press px-4 py-2 bg-card hover:bg-foreground hover:text-background border border-border-strong text-foreground text-[11px] font-black uppercase tracking-wider cursor-pointer"
              >
                <span className="p-unskew block">View Liquidity</span>
              </button>
            </div>
          </div>
        ) : plottableChartData.length === 1 ? (
          <div className="flex flex-col items-center justify-center h-[310px] sm:h-[340px] text-center p-6 gap-4 w-full p-halftone">
            <div className="flex flex-col gap-1.5">
              <p className="text-foreground font-black italic uppercase text-[16px]">
                1 Record in {rangeFilter}
              </p>
              <p className="text-muted-foreground text-[12.5px] max-w-md leading-relaxed">
                Only 1 price record (
                <span className="text-foreground font-mono font-bold">
                  {plottableChartData[0].displayLabel}
                </span>{" "}
                on {plottableChartData[0].fullDate}) is in this time range.
              </p>
            </div>
            {rangeFilter !== "ALL" && (
              <div className="px-1">
                <button
                  type="button"
                  onClick={() => setRangeFilter("ALL")}
                  className="p-skew p-hard-press px-4 py-2 bg-foreground text-background border border-foreground text-[11px] font-black uppercase tracking-wider cursor-pointer p-hard-shadow-sm"
                >
                  <span className="p-unskew block">
                    Show ALL ({displayHistoryLength})
                  </span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-label={`${currentConfig.label} interactive chart. Use Left and Right arrow keys to step through snapshots.`}
            onKeyDown={handleChartKeyDown}
            className="h-[300px] sm:h-[330px] w-full p-3.5 sm:p-4 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-foreground flex items-center justify-center relative bg-card/55 p-halftone overflow-hidden min-w-0 max-w-full"
          >
            {/* Subtle ASTD Star watermark behind rising trend line */}
            <div
              aria-hidden="true"
              className="pointer-events-none select-none absolute -right-10 -bottom-14 opacity-[0.045] -rotate-12 text-foreground z-0"
            >
              <BrandLogo className="w-64 h-64 sm:w-80 sm:h-80" />
            </div>

            {RechartsLib ? (
              (() => {
                const {
                  AreaChart,
                  Area,
                  XAxis,
                  YAxis,
                  Tooltip,
                  ResponsiveContainer,
                  CartesianGrid,
                  ReferenceLine,
                  ReferenceArea,
                } = RechartsLib;
                const dataForChart =
                  activeMetric === "value" ? plottableChartData : chartData;
                return (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={dataForChart}
                      onClick={(state) => {
                        const payload = (
                          state as
                            | {
                                activePayload?: Array<{ payload?: ChartPoint }>;
                              }
                            | undefined
                        )?.activePayload?.[0]?.payload;
                        if (payload?.snapId) {
                          handleSelectSnapshot(payload.snapId, false);
                        }
                      }}
                      margin={{ top: 14, right: 16, left: 4, bottom: 4 }}
                    >
                      <defs>
                        <linearGradient
                          id={currentConfig.gradientId}
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor={currentConfig.color}
                            stopOpacity={0.22}
                          />
                          <stop
                            offset="100%"
                            stopColor={currentConfig.color}
                            stopOpacity={0.0}
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="2 5"
                        stroke="var(--border-strong)"
                        strokeOpacity={0.45}
                        vertical={false}
                      />
                      <XAxis
                        dataKey="snapId"
                        stroke="var(--muted-foreground)"
                        fontSize={10.5}
                        fontFamily="monospace"
                        tickLine={false}
                        axisLine={{ stroke: "var(--border-strong)" }}
                        tickMargin={8}
                        tickFormatter={(snapId: string) => {
                          const pt = dataForChart.find(
                            (d: ChartPoint) => d.snapId === snapId
                          );
                          return pt ? pt.axisLabel : "";
                        }}
                      />
                      <YAxis
                        stroke="var(--muted-foreground)"
                        fontSize={10.5}
                        fontFamily="monospace"
                        tickLine={false}
                        axisLine={false}
                        width={52}
                        ticks={yAxisCfg.ticks}
                        tickFormatter={(v: number): string =>
                          activeMetric === "liquidity"
                            ? v === 3
                              ? "HIGH"
                              : v === 2
                              ? "AVG"
                              : v === 1
                              ? "LOW"
                              : ""
                            : activeMetric === "value" && v >= 1000
                            ? `${(v / 1000).toFixed(1)}k`
                            : String(v)
                        }
                        domain={yAxisCfg.domain}
                      />
                      <Tooltip
                        cursor={{
                          stroke: "var(--foreground)",
                          strokeWidth: 1,
                          strokeOpacity: 0.35,
                          strokeDasharray: "3 3",
                        }}
                        content={<CustomChartTooltip />}
                      />

                      {activeMetric === "value" &&
                        mean30d !== null &&
                        std30d !== null &&
                        std30d > 0 && (
                          <ReferenceArea
                            y1={mean30d - std30d}
                            y2={mean30d + std30d}
                            fill={currentConfig.color}
                            fillOpacity={0.07}
                            stroke="none"
                            ifOverflow="hidden"
                          />
                        )}

                      {activeMetric === "value" && baseline7dValue !== null && (
                        <ReferenceLine
                          y={baseline7dValue}
                          stroke="var(--muted-foreground)"
                          strokeDasharray="4 4"
                          strokeOpacity={0.55}
                          label={{
                            value: "7D BASE",
                            position: "insideTopRight",
                            fill: "var(--muted-foreground)",
                            fontSize: 9,
                            fontFamily: "monospace",
                          }}
                        />
                      )}

                      {selectedSnapId && (
                        <ReferenceLine
                          x={selectedSnapId}
                          stroke="var(--foreground)"
                          strokeOpacity={0.55}
                          strokeDasharray="2 2"
                        />
                      )}
                      <Area
                        type={
                          activeMetric === "liquidity" ? "stepAfter" : "monotone"
                        }
                        isAnimationActive={false}
                        dataKey="value"
                        stroke={currentConfig.color}
                        strokeWidth={2.5}
                        fillOpacity={1}
                        fill={`url(#${currentConfig.gradientId})`}
                        dot={<CustomizedDot />}
                        activeDot={{
                          r: 5,
                          fill: "var(--foreground)",
                          stroke: "var(--background)",
                          strokeWidth: 2,
                        }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                );
              })()
            ) : (
              <span className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                Loading chart…
              </span>
            )}
          </div>
        )}

        {chartData.length > 1 && (
          <div className="px-3.5 sm:px-4 py-2.5 bg-card border-t border-border-strong flex flex-wrap items-center justify-between gap-2.5 text-[11px] w-full min-w-0">
            <div className="flex items-center gap-1.5 shrink-0 px-0.5">
              <button
                type="button"
                onClick={() => handleStepSnapshot(-1)}
                className="p-skew p-hard-press px-2.5 py-1 border border-border-strong bg-background hover:bg-foreground hover:text-background text-foreground font-mono font-black uppercase text-[10px] cursor-pointer"
                title="Inspect previous snapshot (Left Arrow)"
              >
                <span className="p-unskew block leading-none">‹ Prev</span>
              </button>
              <button
                type="button"
                onClick={() => handleStepSnapshot(1)}
                className="p-skew p-hard-press px-2.5 py-1 border border-border-strong bg-background hover:bg-foreground hover:text-background text-foreground font-mono font-black uppercase text-[10px] cursor-pointer"
                title="Inspect next snapshot (Right Arrow)"
              >
                <span className="p-unskew block leading-none">Next ›</span>
              </button>
            </div>

            {selectedPoint ? (
              <div className="flex items-center gap-2 min-w-0 flex-wrap">
                <span className="font-mono text-muted-foreground font-bold truncate tabular-nums">
                  <strong className="text-foreground">
                    {String(selectedPoint.index + 1).padStart(2, "0")}/
                    {String(chartData.length).padStart(2, "0")}
                  </strong>{" "}
                  · {selectedPoint.fullDate} ·{" "}
                  <strong className="text-foreground font-black">
                    {selectedPoint.displayLabel}
                  </strong>
                  {selectedPoint.pctFromPrev !== null &&
                    selectedPoint.pctFromPrev !== 0 && (
                      <span
                        className={`ml-1.5 font-black ${
                          selectedPoint.pctFromPrev > 0
                            ? "text-emerald-500"
                            : "text-red-400"
                        }`}
                      >
                        ({selectedPoint.pctFromPrev > 0 ? "+" : "-"}
                        {Math.abs(selectedPoint.pctFromPrev).toFixed(1)}%)
                      </span>
                    )}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedSnapId(null)}
                  className="p-skew px-2 py-0.5 bg-foreground text-background font-mono font-black uppercase text-[9.5px] cursor-pointer"
                >
                  <span className="p-unskew block leading-none">Clear</span>
                </button>
              </div>
            ) : (
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground truncate">
                Select a point or row to inspect
              </span>
            )}
          </div>
        )}
        </div>
      </div>
    </section>
  );
}
