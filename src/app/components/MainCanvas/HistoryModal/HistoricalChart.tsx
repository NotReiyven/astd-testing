// ================================================
// FILE: src/app/components/MainCanvas/HistoryModal/HistoricalChart.tsx
// ================================================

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
}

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
}: HistoricalChartProps) {
  const displayLen = filteredHistory.length;
  const latestSnap = filteredHistory[filteredHistory.length - 1];
  const currentValFormatted = latestSnap ? formatSnapValue(latestSnap) : "N/A";
  const currentRarityVal = latestSnap?.rarity ?? 0;
  const currentLiqVal = formatLiquidityLabel(latestSnap?.liquidity);
  const hasRangeSpread =
    activeMetric !== "liquidity" &&
    plottableChartData.length > 1 &&
    rangeSummary.maxVal !== rangeSummary.minVal;

  const CustomizedDot = (props: {
    cx?: number;
    cy?: number;
    payload?: ChartPoint;
  }) => {
    const { cx, cy, payload } = props;
    if (cx === undefined || cy === undefined || !payload) return null;

    const isSelected = payload.snapId === selectedSnapId;
    const isMax = hasRangeSpread && payload.value === rangeSummary.maxVal;
    const isMin = hasRangeSpread && payload.value === rangeSummary.minVal;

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
        <rect
          x={cx - 4}
          y={cy - 4}
          width={8}
          height={8}
          transform={`rotate(45 ${cx} ${cy})`}
          onClick={handleDotClick}
          className="cursor-pointer"
          fill="#10b981"
          stroke="var(--background)"
          strokeWidth={1.5}
        />
      );
    }

    if (isMin) {
      return (
        <rect
          x={cx - 4}
          y={cy - 4}
          width={8}
          height={8}
          transform={`rotate(45 ${cx} ${cy})`}
          onClick={handleDotClick}
          className="cursor-pointer"
          fill="#dc2626"
          stroke="var(--background)"
          strokeWidth={1.5}
        />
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
      <div className="bg-popover border-2 border-foreground/30 p-cut-sm p-3 min-w-[200px] max-w-[250px] flex flex-col gap-1.5 pointer-events-none tabular-nums shadow-lg">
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
          </span>
          <span className="text-[16px] font-black italic font-mono text-foreground">
            {point.displayLabel}
          </span>
        </div>

        {point.prevDisplayLabel !== null &&
          point.deltaFromPrev !== null &&
          point.deltaFromPrev !== 0 && (
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono pt-1.5 border-t border-foreground/15">
              <span className="text-muted-foreground font-sans text-[10.5px]">
                Change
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

  const yAxisCfg = computeNiceYAxis(
    activeMetric,
    rangeSummary.minVal,
    rangeSummary.maxVal
  );

  return (
    <section
      aria-label={currentConfig.label}
      className="flex flex-col gap-3.5 min-w-0 w-full"
    >
      {/* Chart Header + Range Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5 min-w-0">
          <h3 className="text-foreground text-[18px] sm:text-[21px] font-black italic uppercase tracking-tight leading-none">
            {currentConfig.label}
          </h3>
          {activeMetric === "value" && ocSnapshotCount > 0 && (
            <span className="font-mono text-[11px] text-muted-foreground">
              {ocSnapshotCount} Owner&apos;s Choice{" "}
              {ocSnapshotCount === 1 ? "entry" : "entries"}
            </span>
          )}
        </div>

        <div
          className="p-skew bg-background border border-foreground/25 p-0.5 inline-flex flex-nowrap items-center gap-0.5 font-mono self-start sm:self-auto shrink-0"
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
                className={`relative shrink-0 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider transition-colors focus-visible:outline-none ${
                  disabled
                    ? "opacity-35 cursor-not-allowed text-muted-foreground"
                    : active
                    ? "bg-foreground text-background cursor-pointer"
                    : "text-muted-foreground hover:text-foreground cursor-pointer"
                }`}
                title={
                  rk === "ALL"
                    ? `Show all ${rangeCounts.ALL} entries`
                    : `Show last ${rk}`
                }
              >
                <span className="p-unskew relative z-10 block leading-none whitespace-nowrap">
                  {rk}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Chart Frame */}
      <div className="relative border border-foreground/20 bg-background overflow-hidden flex flex-col w-full min-w-0">
        {showChartSkeleton ? (
          <div className="h-[260px] sm:h-[290px] p-6 flex flex-col justify-evenly w-full">
            <div className="border-t border-foreground/15" />
            <div className="border-t border-foreground/15" />
            <div className="border-t border-foreground/15" />
            <div className="border-t border-foreground/15" />
          </div>
        ) : error ? (
          <div className="h-[260px] sm:h-[290px] flex flex-col items-center justify-center text-center p-6 gap-2 w-full">
            <span className="text-[14px] font-black uppercase tracking-wider text-red-400">
              Could Not Load History
            </span>
            <p className="text-[12.5px] text-muted-foreground max-w-sm">
              {error}
            </p>
          </div>
        ) : displayLen <= 1 ? (
          <div className="flex flex-col items-center justify-center h-[240px] sm:h-[260px] text-center p-6 gap-2 w-full">
            <p className="text-foreground font-black italic uppercase tracking-wide text-[15px]">
              No Price History Yet
            </p>
            <p className="text-muted-foreground text-[12.5px] max-w-md leading-relaxed">
              Currently logged at {currentValFormatted} (Rarity{" "}
              {currentRarityVal}/20, {currentLiqVal} liquidity). A chart will
              appear after the next update.
            </p>
          </div>
        ) : activeMetric === "value" && plottableChartData.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-[240px] sm:h-[260px] text-center p-6 gap-4 w-full">
            <div className="flex flex-col gap-1">
              <p className="text-foreground font-black italic uppercase text-[15px]">
                Owner&apos;s Choice
              </p>
              <p className="text-muted-foreground text-[12.5px] max-w-md leading-relaxed">
                This unit doesn&apos;t have a fixed numeric value in this time
                range.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveMetric("rarity")}
                className="p-skew px-3.5 py-1.5 bg-card hover:bg-foreground hover:text-background border border-foreground/25 text-foreground text-[10.5px] font-black uppercase tracking-wider cursor-pointer"
              >
                <span className="p-unskew block">Rarity</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveMetric("liquidity")}
                className="p-skew px-3.5 py-1.5 bg-card hover:bg-foreground hover:text-background border border-foreground/25 text-foreground text-[10.5px] font-black uppercase tracking-wider cursor-pointer"
              >
                <span className="p-unskew block">Liquidity</span>
              </button>
            </div>
          </div>
        ) : plottableChartData.length === 1 ? (
          <div className="flex flex-col items-center justify-center h-[240px] sm:h-[260px] text-center p-6 gap-3.5 w-full">
            <p className="text-muted-foreground text-[12.5px] max-w-md leading-relaxed">
              Only 1 entry (
              <span className="text-foreground font-mono font-bold">
                {plottableChartData[0].displayLabel}
              </span>{" "}
              on {plottableChartData[0].fullDate}) falls inside {rangeFilter}.
            </p>
            {rangeFilter !== "ALL" && (
              <button
                type="button"
                onClick={() => setRangeFilter("ALL")}
                className="p-skew px-4 py-1.5 bg-foreground text-background border border-foreground text-[10.5px] font-black uppercase tracking-wider cursor-pointer"
              >
                <span className="p-unskew block">Show All</span>
              </button>
            )}
          </div>
        ) : (
          <div className="w-full p-3.5 sm:p-4 relative overflow-hidden min-w-0">
            <div
              aria-hidden="true"
              className="pointer-events-none select-none absolute -right-10 -bottom-14 opacity-[0.035] -rotate-12 text-foreground z-0"
            >
              <BrandLogo className="w-56 h-56 sm:w-64 sm:h-64" />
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
                } = RechartsLib;
                const dataForChart =
                  activeMetric === "value" ? plottableChartData : chartData;
                return (
                  <div className="relative z-10 w-full h-[232px] sm:h-[260px]">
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
                          handleSelectSnapshot(payload.snapId, true);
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
                            stopOpacity={0.2}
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
                        strokeOpacity={0.5}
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
                          activeMetric === "liquidity"
                            ? "stepAfter"
                            : "monotone"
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
                  </div>
                );
              })()
            ) : (
              <div className="h-[232px] sm:h-[260px] flex items-center justify-center">
                <span className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                  Loading chart...
                </span>
              </div>
            )}
          </div>
        )}

        {/* Only show a compact bar when a point is explicitly selected */}
        {selectedPoint && (
          <div className="px-3.5 py-2 bg-card border-t border-foreground/20 flex items-center justify-between gap-2 text-[11.5px]">
            <span className="font-mono text-muted-foreground truncate tabular-nums">
              {selectedPoint.fullDate} ·{" "}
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
              className="font-mono text-[10px] font-black uppercase text-foreground hover:underline cursor-pointer shrink-0"
            >
              Clear
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
