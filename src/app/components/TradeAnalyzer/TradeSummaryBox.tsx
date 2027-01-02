import { useState, useMemo } from "react";
import {
  avgStat,
  evaluateTradeVerdict,
  getTradeForecastBreakdown,
  getLiquidityScore,
} from "./summaryUtils";
import { TradeCard, MasterUnit } from "../../../types";
import { GiUpgrade, GiHourglass, GiCalculator } from "react-icons/gi";
import { FiChevronUp } from "react-icons/fi";
import { RollingNumber } from "../shared/Formatters";
import {
  useTradeStore,
  DEFAULT_ANALYZER_SETTINGS,
} from "../../../store/useTradeStore";
import { triggerHaptic } from "../../../data/helpers";

interface TradeSummaryBoxProps {
  isAnalyzerTarget: boolean;
  giveTotal: number;
  getTotal: number;
  givePercent: number;
  getPercent: number;
  giveItems: TradeCard[];
  getItems: TradeCard[];
  ALL_UNITS: MasterUnit[];
  isCompact?: boolean;
}

export function TradeSummaryBox({
  isAnalyzerTarget,
  giveTotal,
  getTotal,
  givePercent,
  getPercent,
  giveItems,
  getItems,
  ALL_UNITS,
  isCompact = false,
}: TradeSummaryBoxProps) {
  const [showBreakdown, setShowBreakdown] = useState<boolean>(false);

  const rawSettings = useTradeStore((s) => s.analyzerSettings);
  const updateAnalyzerSettings = useTradeStore((s) => s.updateAnalyzerSettings);

  const settings = {
    ...DEFAULT_ANALYZER_SETTINGS,
    ...(rawSettings || {}),
  };

  const isMetricsVisible = settings.showSummaryMetrics;
  const visibleMetricCount = [
    settings.showStFlip,
    settings.showLtHold,
    settings.showRarity,
    settings.showLiquidity,
  ].filter(Boolean).length;

  const forecast = useMemo(
    () => getTradeForecastBreakdown(giveItems, getItems, ALL_UNITS),
    [giveItems, getItems, ALL_UNITS]
  );

  const tradeVerdict = useMemo(
    () => evaluateTradeVerdict(giveItems, getItems, ALL_UNITS),
    [giveItems, getItems, ALL_UNITS]
  );

  const isOcPresent = useMemo(() => {
    return [...giveItems, ...getItems].some((c) => {
      const master = ALL_UNITS.find((u) => u.id === c.id);
      return (
        master?.value === "owner" ||
        master?.valueDisplay === "Owner's Choice" ||
        master?.valueDisplay === "O/C"
      );
    });
  }, [giveItems, getItems, ALL_UNITS]);

  const getLiqLabel = (items: TradeCard[]) => {
    if (items.length === 0) return "-";
    const score = getLiquidityScore(items, ALL_UNITS);
    if (score >= 3.0) return "High";
    if (score <= 0.6) return "Low";
    return "Avg";
  };

  const handleToggleExpanded = () => {
    triggerHaptic("light");
    updateAnalyzerSettings({
      showSummaryMetrics: !isMetricsVisible,
    });
  };

  const handleOpenBreakdown = () => {
    if (!forecast.calculable) return;
    triggerHaptic("light");
    setShowBreakdown((prev) => !prev);
  };

  const valDiff = getTotal - giveTotal;

  if (isCompact) {
    return (
      <div className="flex-shrink-0 mx-3.5 mt-2.5 p-cut-sm px-3.5 py-2.5 bg-background border-2 border-foreground/25 flex items-center justify-between z-20 animate-fade-in min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="p-skew px-1.5 py-[1px] bg-foreground text-background text-[9px] font-mono font-black uppercase">
            <span className="p-unskew block">Give</span>
          </span>
          <span className="text-[12px] font-black font-mono text-foreground truncate tabular-nums">
            <RollingNumber value={giveTotal} />
          </span>
        </div>

        <div className="flex items-center gap-1 font-mono text-[11px] font-black shrink-0 tabular-nums">
          {isOcPresent ? (
            <span className="text-muted-foreground">O/C</span>
          ) : (
            <span
              className={
                valDiff > 0
                  ? "text-success"
                  : valDiff < 0
                  ? "text-destructive"
                  : "text-foreground"
              }
            >
              {valDiff > 0 ? "+" : ""}
              <RollingNumber value={valDiff} />
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 min-w-0">
          <span className="p-skew px-1.5 py-[1px] border border-foreground/50 text-foreground text-[9px] font-mono font-black uppercase">
            <span className="p-unskew block">Get</span>
          </span>
          <span className="text-[12px] font-black font-mono text-foreground truncate tabular-nums">
            <RollingNumber value={getTotal} />
          </span>
        </div>
      </div>
    );
  }

  const gridColsClass = visibleMetricCount === 1 ? "grid-cols-1" : "grid-cols-2";

  return (
    <div
      className={`flex-shrink-0 mx-3.5 mt-3 p-cut-sm p-3.5 relative bg-background border-2 transition-[border-color,box-shadow] duration-200 z-20 flex flex-col gap-3 min-w-0 self-stretch ${
        isAnalyzerTarget
          ? "border-foreground ring-2 ring-foreground/40 z-[100005]"
          : "border-foreground/25"
      }`}
    >
      {/* ── Totals Row (Give | Net Diff | Get) ── */}
      <div className="flex items-start justify-between w-full gap-2 min-w-0">
        <div className="flex-1 min-w-0 text-left">
          <span className="p-skew inline-flex items-center gap-1.5 px-2 py-[1px] bg-foreground text-background text-[9.5px] font-mono font-black uppercase tracking-wider mb-1">
            <span className="p-unskew flex items-center gap-1">
              <span className="w-1.5 h-1.5 bg-[#FAA61A] inline-block" />
              Give
            </span>
          </span>
          <p
            className="text-[18px] md:text-[20px] font-black italic text-foreground font-mono tabular-nums truncate leading-tight"
            title={giveTotal.toLocaleString()}
          >
            {isOcPresent && giveTotal === 0 ? (
              "O/C"
            ) : (
              <RollingNumber value={giveTotal} />
            )}
          </p>
        </div>

        <div className="flex flex-col items-center px-2 shrink-0 pt-0.5">
          {isOcPresent ? (
            <>
              <span className="p-skew px-2.5 py-0.5 bg-card border border-foreground/25 text-[12px] font-black font-mono tabular-nums text-muted-foreground">
                <span className="p-unskew block">O/C</span>
              </span>
              <span className="text-[9px] font-mono font-bold text-muted-foreground uppercase tracking-[0.14em] mt-1">
                Value Diff
              </span>
            </>
          ) : giveTotal > 0 && getTotal > 0 ? (
            <>
              <span
                className={`p-skew px-2.5 py-0.5 border text-[12.5px] font-black font-mono tabular-nums ${
                  getTotal > giveTotal
                    ? "bg-success/15 border-success/60 text-success"
                    : getTotal < giveTotal
                    ? "bg-destructive/15 border-destructive/60 text-destructive"
                    : "bg-card border-foreground/25 text-foreground"
                }`}
              >
                <span className="p-unskew flex items-center">
                  {getTotal > giveTotal ? "+" : ""}
                  <RollingNumber value={valDiff} />
                </span>
              </span>
              <span className="text-[9px] font-mono font-bold text-muted-foreground uppercase tracking-[0.14em] mt-1">
                Value Diff
              </span>
            </>
          ) : null}
        </div>

        <div className="flex-1 min-w-0 text-right">
          <span className="p-skew inline-flex items-center px-2 py-[1px] border border-foreground/55 bg-card text-foreground text-[9.5px] font-mono font-black uppercase tracking-wider mb-1">
            <span className="p-unskew">Get</span>
          </span>
          <p
            className="text-[18px] md:text-[20px] font-black italic text-foreground font-mono tabular-nums truncate leading-tight"
            title={getTotal.toLocaleString()}
          >
            {isOcPresent && getTotal === 0 ? (
              "O/C"
            ) : (
              <RollingNumber value={getTotal} />
            )}
          </p>
        </div>
      </div>

      {/* Comparison bar */}
      <div className="p-skew flex w-full h-[7px] gap-1 overflow-hidden bg-card border border-foreground/20">
        {isOcPresent ? (
          <div className="w-full h-full bg-muted transition-[width] duration-500" />
        ) : (
          <>
            {giveTotal > 0 && (
              <div
                className="bg-[#FAA61A] transition-[width] duration-500"
                style={{
                  width: `${Math.max(0, Math.min(100, givePercent))}%`,
                }}
              />
            )}
            {getTotal > 0 && (
              <div
                className="bg-foreground transition-[width] duration-500"
                style={{
                  width: `${Math.max(0, Math.min(100, getPercent))}%`,
                }}
              />
            )}
          </>
        )}
      </div>

      {/* ── Upgraded Multi-Factor Verdict + Specific Trade Notes ── */}
      {tradeVerdict && (
        <div
          className={`flex flex-col gap-2 px-3 py-2.5 border text-[11.5px] min-w-0 ${
            tradeVerdict.tone === "win"
              ? "bg-success/10 border-success/50 text-foreground"
              : tradeVerdict.tone === "loss"
              ? "bg-destructive/10 border-destructive/50 text-foreground"
              : "bg-card border-foreground/25 text-foreground"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`p-skew px-2 py-0.5 font-mono text-[10px] font-black uppercase tracking-wider shrink-0 ${
                tradeVerdict.tone === "win"
                  ? "bg-success text-black"
                  : tradeVerdict.tone === "loss"
                  ? "bg-destructive text-white"
                  : "bg-foreground text-background"
              }`}
            >
              <span className="p-unskew block">{tradeVerdict.label}</span>
            </span>
            <span className="font-mono text-[11px] font-bold text-foreground/90 tabular-nums">
              {tradeVerdict.rawValueLine}
            </span>
          </div>

          {tradeVerdict.notes.length > 0 && (
            <ul className="flex flex-col gap-1 pt-2 border-t border-foreground/15 text-[11px] leading-snug">
              {tradeVerdict.notes.map((note, idx) => (
                <li
                  key={`${note.text}-${idx}`}
                  className="flex items-start gap-2 min-w-0"
                >
                  <span
                    aria-hidden="true"
                    className={`font-mono font-black shrink-0 ${
                      note.tone === "positive"
                        ? "text-success"
                        : note.tone === "negative"
                        ? "text-destructive"
                        : "text-muted-foreground"
                    }`}
                  >
                    {note.tone === "positive"
                      ? "+"
                      : note.tone === "negative"
                      ? "-"
                      : "·"}
                  </span>
                  <span className="text-foreground/90">{note.text}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* ── Collapsible Trade Stats Row ── */}
      {visibleMetricCount > 0 && (
        <div className="border-t border-foreground/15 pt-2.5 flex flex-col gap-2">
          <button
            type="button"
            onClick={handleToggleExpanded}
            className="flex items-center justify-between w-full px-0.5 text-[10px] font-mono font-bold uppercase tracking-[0.14em] text-muted-foreground hover:text-foreground focus-visible:outline-none cursor-pointer transition-colors"
            aria-expanded={isMetricsVisible}
          >
            <span>{isMetricsVisible ? "Trade Stats" : "Show Trade Stats"}</span>
            <svg
              viewBox="0 0 16 16"
              fill="none"
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                isMetricsVisible ? "rotate-180" : ""
              }`}
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 6L8 10L12 6" />
            </svg>
          </button>

          {isMetricsVisible && (
            <div className={`grid ${gridColsClass} gap-2 w-full min-w-0`}>
              {settings.showStFlip && (
                <button
                  type="button"
                  onClick={handleOpenBreakdown}
                  data-tooltip="Short-Term Flip"
                  data-tooltip-sub="Positive favors your side. Click for breakdown."
                  data-tooltip-side="top"
                  className="flex flex-col items-center justify-center min-w-0 p-2 rounded-[2px] bg-card border border-foreground/20 hover:border-foreground transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-1 mb-1 max-w-full">
                    <GiUpgrade className="w-3 h-3 text-[#FAA61A] shrink-0" />
                    <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-muted-foreground truncate">
                      ST Flip
                    </span>
                  </div>
                  <span
                    className={`text-[12.5px] font-black font-mono tabular-nums leading-none truncate max-w-full ${
                      forecast.st > 0
                        ? "text-success"
                        : forecast.st < 0
                        ? "text-destructive"
                        : "text-foreground"
                    }`}
                  >
                    {forecast.calculable
                      ? `${forecast.st > 0 ? "+" : ""}${forecast.st.toFixed(1)}`
                      : "-"}
                  </span>
                </button>
              )}

              {settings.showLtHold && (
                <button
                  type="button"
                  onClick={handleOpenBreakdown}
                  data-tooltip="Long-Term Hold"
                  data-tooltip-sub="Positive favors your side. Click for breakdown."
                  data-tooltip-side="top"
                  className="flex flex-col items-center justify-center min-w-0 p-2 rounded-[2px] bg-card border border-foreground/20 hover:border-foreground transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-1 mb-1 max-w-full">
                    <GiHourglass className="w-3 h-3 text-foreground shrink-0" />
                    <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-muted-foreground truncate">
                      LT Hold
                    </span>
                  </div>
                  <span
                    className={`text-[12.5px] font-black font-mono tabular-nums leading-none truncate max-w-full ${
                      forecast.lt > 0
                        ? "text-success"
                        : forecast.lt < 0
                        ? "text-destructive"
                        : "text-foreground"
                    }`}
                  >
                    {forecast.calculable
                      ? `${forecast.lt > 0 ? "+" : ""}${forecast.lt.toFixed(1)}`
                      : "-"}
                  </span>
                </button>
              )}

              {settings.showRarity && (
                <div
                  data-tooltip="Average Rarity (Give → Get)"
                  data-tooltip-sub="Compares average rarity (0 to 20). Higher means rarer."
                  data-tooltip-side="top"
                  className="flex flex-col items-center justify-center min-w-0 p-2 rounded-[2px] bg-card border border-foreground/20 hover:border-foreground transition-colors cursor-help"
                >
                  <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-muted-foreground mb-1 truncate max-w-full">
                    Rarity
                  </span>
                  <span className="text-[11.5px] font-bold text-foreground font-mono tabular-nums leading-none flex items-center justify-center gap-1 max-w-full whitespace-nowrap">
                    <span>{avgStat(giveItems, "rarity", ALL_UNITS)}</span>
                    <span className="text-muted-foreground text-[9px]">→</span>
                    <span>{avgStat(getItems, "rarity", ALL_UNITS)}</span>
                  </span>
                </div>
              )}

              {settings.showLiquidity && (
                <div
                  data-tooltip="Liquidity (Give → Get)"
                  data-tooltip-sub="How easy each side is to trade away. High trades fast; Low takes patience."
                  data-tooltip-side="top"
                  className="flex flex-col items-center justify-center min-w-0 p-2 rounded-[2px] bg-card border border-foreground/20 hover:border-foreground transition-colors cursor-help"
                >
                  <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-muted-foreground mb-1 truncate max-w-full">
                    Liquidity
                  </span>
                  <span className="text-[11.5px] font-bold text-foreground font-mono tabular-nums leading-none flex items-center justify-center gap-1 max-w-full whitespace-nowrap">
                    <span>{getLiqLabel(giveItems)}</span>
                    <span className="text-muted-foreground text-[9px]">→</span>
                    <span>{getLiqLabel(getItems)}</span>
                  </span>
                </div>
              )}
            </div>
          )}

          {showBreakdown && (
            <div className="mt-1 p-3 bg-card border border-foreground/25 rounded-[2px] text-[11px] font-mono text-muted-foreground animate-fade-in flex flex-col gap-1.5 min-w-0 w-full">
              <div className="flex items-center justify-between border-b border-foreground/15 pb-1.5 mb-1 text-foreground font-bold font-sans text-[11.5px] uppercase tracking-wider">
                <span className="flex items-center gap-1.5">
                  <GiCalculator className="w-3.5 h-3.5" /> Score Breakdown
                </span>
                <button
                  type="button"
                  onClick={() => setShowBreakdown(false)}
                  aria-label="Close score breakdown"
                  className="text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <FiChevronUp className="w-4 h-4" />
                </button>
              </div>

              <div className="flex justify-between items-center">
                <span>Value Ratio</span>
                <span className="text-foreground font-bold tabular-nums">
                  {forecast.rawValueRatio.toFixed(2)}x
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span>Liquidity Factor</span>
                <span className="text-foreground font-bold tabular-nums">
                  {forecast.stLiquidityMult.toFixed(2)}x
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span>Rarity Factor</span>
                <span className="text-foreground font-bold tabular-nums">
                  {forecast.stRarityMult.toFixed(2)}x
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span>Short-Term Trend</span>
                <span
                  className={`font-bold tabular-nums ${
                    forecast.stMomentum > 1
                      ? "text-success"
                      : forecast.stMomentum < 1
                      ? "text-destructive"
                      : "text-foreground"
                  }`}
                >
                  {forecast.stMomentum > 1 ? "+" : ""}
                  {((forecast.stMomentum - 1) * 100).toFixed(1)}%
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
