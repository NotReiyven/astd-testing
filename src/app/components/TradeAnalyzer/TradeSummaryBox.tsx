import { useState, useMemo } from "react";
import {
  avgStat,
  getTradeForecastBreakdown,
  getLiquidityScore,
  getShareText,
} from "./summaryUtils";
import { TradeCard, MasterUnit } from "../../../types";
import {
  GiUpgrade,
  GiHourglass,
  GiCalculator,
  GiScrollUnfurled,
} from "react-icons/gi";
import { FiCopy, FiChevronUp } from "react-icons/fi";
import { RollingNumber } from "../shared/Formatters";
import {
  useTradeStore,
  DEFAULT_ANALYZER_SETTINGS,
} from "../../../store/useTradeStore";
import { triggerHaptic, copyTextWithFallback } from "../../../data/helpers";
import { useToastStore } from "../../../store/useToastStore";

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
  const logTrade = useTradeStore((s) => s.logTrade);
  const addToast = useToastStore((s) => s.addToast);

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

  const handleCopyTrade = async () => {
    if (giveItems.length === 0 && getItems.length === 0) return;

    const text = getShareText(
      giveItems,
      getItems,
      giveTotal,
      getTotal,
      ALL_UNITS
    );

    triggerHaptic("medium");
    const ok = await copyTextWithFallback(text);
    if (ok) {
      addToast("Trade copied to clipboard for Discord!", "success");
    } else {
      addToast("Could not copy trade automatically.", "error");
    }
  };

  const handleLogTrade = () => {
    if (giveItems.length === 0 && getItems.length === 0) return;

    triggerHaptic("success");
    logTrade(valDiff);
    
    addToast("Trade logged. Add notes in your Journal.", "success", {
      action: {
        label: "Open Journal",
        onClick: () => {
          // Navigate to profile, which defaults to the Trade Journal tab
          window.document.dispatchEvent(
            new CustomEvent("navigate", { detail: "profile" })
          );
        },
      },
    });
  };

  const handleOpenBreakdown = () => {
    if (!forecast.calculable) return;
    triggerHaptic("light");
    setShowBreakdown((prev) => !prev);
  };

  const valDiff = getTotal - giveTotal;
  const pctDiff =
    giveTotal > 0 ? ((getTotal - giveTotal) / giveTotal) * 100 : 0;

  const tradeVerdict = useMemo(() => {
    if (giveItems.length === 0 || getItems.length === 0) return null;
    if (isOcPresent) {
      return {
        label: "Owner's Choice",
        detail: "Includes an O/C unit. Price depends on the owner.",
        tone: "neutral" as const,
      };
    }
    if (giveTotal <= 0 && getTotal <= 0) return null;
    const absPct = Math.abs(pctDiff);
    const formattedPct = `${pctDiff > 0 ? "+" : ""}${pctDiff.toFixed(1)}%`;
    if (absPct <= 4) {
      return {
        label: "Fair Trade",
        detail:
          valDiff === 0
            ? "Even value on both sides"
            : `Within ${absPct.toFixed(1)}% (${valDiff > 0 ? "+" : ""}${valDiff.toLocaleString()})`,
        tone: "neutral" as const,
      };
    }
    if (valDiff > 0) {
      return {
        label: absPct >= 15 ? "Big Win" : "Win for You",
        detail: `You gain +${valDiff.toLocaleString()} (${formattedPct})`,
        tone: "win" as const,
      };
    }
    return {
      label: absPct >= 15 ? "Heavy Overpay" : "You Overpay",
      detail: `Paying ${Math.abs(valDiff).toLocaleString()} extra (${formattedPct})`,
      tone: "loss" as const,
    };
  }, [giveItems.length, getItems.length, isOcPresent, giveTotal, getTotal, pctDiff, valDiff]);

  if (isCompact) {
    return (
      <div className="flex-shrink-0 mx-[var(--panel-p)] mt-[var(--gap-sm)] p-cut-sm px-3.5 py-2.5 bg-background border border-border-strong flex items-center justify-between p-hard-shadow-sm z-20 animate-fade-in min-w-0">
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
      className={`flex-shrink-0 mx-[var(--panel-p)] mt-[var(--gap-md)] p-cut-sm p-[var(--panel-p)] relative bg-background p-halftone border transition-[border-color,box-shadow] duration-200 z-20 p-hard-shadow-sm flex flex-col gap-3 min-w-0 self-stretch ${
        isAnalyzerTarget
          ? "border-foreground ring-2 ring-foreground/40 z-[100005]"
          : "border-border-strong"
      }`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1.5 right-1.5 w-2 h-2 border-t border-r border-foreground/25"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-1.5 left-1.5 w-2 h-2 border-b border-l border-foreground/25"
      />

      <div className="flex flex-wrap items-start justify-between w-full gap-x-2 gap-y-2 min-w-0">
        <div className="flex-1 min-w-0 text-left">
          <span className="p-skew inline-flex items-center gap-1.5 px-2 py-[1px] bg-foreground text-background text-[9.5px] font-mono font-black uppercase tracking-wider mb-1.5">
            <span className="p-unskew flex items-center gap-1">
              <span className="w-1.5 h-1.5 bg-[#FAA61A] inline-block" />
              Give
            </span>
          </span>
          <p
            className="text-[17px] md:text-[19px] font-black italic text-foreground font-mono tabular-nums truncate leading-tight"
            title={giveTotal.toLocaleString()}
          >
            {isOcPresent && giveTotal === 0 ? (
              "O/C"
            ) : (
              <RollingNumber value={giveTotal} />
            )}
          </p>
        </div>

        <div className="flex flex-col items-center px-1.5 md:px-2 shrink-0 pt-0.5">
          {isOcPresent ? (
            <>
              <span className="p-skew px-2 py-0.5 bg-card border border-border-strong text-[12px] font-black font-mono tabular-nums text-muted-foreground">
                <span className="p-unskew block">N/A</span>
              </span>
              <span className="text-[9px] font-mono font-bold text-muted-foreground uppercase tracking-[0.14em] mt-1">
                O/C
              </span>
            </>
          ) : giveTotal > 0 && getTotal > 0 ? (
            <>
              <span
                className={`p-skew px-2 py-0.5 border text-[12px] md:text-[13px] font-black font-mono tabular-nums ${
                  getTotal > giveTotal
                    ? "bg-success/12 border-success/50 text-success"
                    : getTotal < giveTotal
                    ? "bg-destructive/12 border-destructive/50 text-destructive"
                    : "bg-card border-border-strong text-foreground"
                }`}
              >
                <span className="p-unskew flex items-center">
                  {getTotal > giveTotal ? "+" : ""}
                  <RollingNumber value={valDiff} />
                </span>
              </span>
              <span className="text-[9px] font-mono font-bold text-muted-foreground uppercase tracking-[0.14em] mt-1">
                Net Diff
              </span>
            </>
          ) : null}
        </div>

        <div className="flex-1 min-w-0 text-right">
          <span className="p-skew inline-flex items-center px-2 py-[1px] border border-foreground/55 bg-card text-foreground text-[9.5px] font-mono font-black uppercase tracking-wider mb-1.5">
            <span className="p-unskew">Get</span>
          </span>
          <p
            className="text-[17px] md:text-[19px] font-black italic text-foreground font-mono tabular-nums truncate leading-tight"
            title={getTotal.toLocaleString()}
          >
            {isOcPresent && getTotal === 0 ? (
              "O/C"
            ) : (
              <RollingNumber value={getTotal} />
            )}
          </p>
        </div>

        <div className="flex items-center gap-1.5 ml-1 shrink-0 pt-0.5">
          <button
            type="button"
            onClick={handleLogTrade}
            disabled={giveItems.length === 0 && getItems.length === 0}
            title="Log this trade to your Journal"
            aria-label="Log trade to journal"
            className="p-skew p-hard-press w-8 h-8 bg-card hover:bg-foreground text-foreground hover:text-background border border-border-strong hover:border-foreground transition-colors shrink-0 disabled:opacity-40 cursor-pointer flex items-center justify-center"
          >
            <GiScrollUnfurled className="w-3.5 h-3.5 p-unskew" />
          </button>
          
          <button
            type="button"
            onClick={handleCopyTrade}
            disabled={giveItems.length === 0 && getItems.length === 0}
            title="Copy formatted trade to clipboard"
            aria-label="Copy trade to clipboard"
            className="p-skew p-hard-press w-8 h-8 bg-card hover:bg-foreground text-foreground hover:text-background border border-border-strong hover:border-foreground transition-colors shrink-0 disabled:opacity-40 cursor-pointer flex items-center justify-center"
          >
            <FiCopy className="w-3.5 h-3.5 p-unskew" />
          </button>
        </div>
      </div>

      {/* Skewed high-contrast comparison bar */}
      <div className="p-skew flex w-full h-[7px] gap-1 overflow-hidden bg-card border border-border">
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

      {tradeVerdict && (
        <div
          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 border text-[11px] min-w-0 ${
            tradeVerdict.tone === "win"
              ? "bg-success/10 border-success/45 text-foreground"
              : tradeVerdict.tone === "loss"
              ? "bg-destructive/10 border-destructive/45 text-foreground"
              : "bg-card border-border-strong text-foreground"
          }`}
        >
          <span
            className={`p-skew px-1.5 py-[1px] font-mono text-[9.5px] font-black uppercase tracking-wider shrink-0 ${
              tradeVerdict.tone === "win"
                ? "bg-success text-black"
                : tradeVerdict.tone === "loss"
                ? "bg-destructive text-white"
                : "bg-foreground text-background"
            }`}
          >
            <span className="p-unskew block">{tradeVerdict.label}</span>
          </span>
          <span className="font-mono text-[10.5px] font-bold text-muted-foreground truncate text-right">
            {tradeVerdict.detail}
          </span>
        </div>
      )}

      {visibleMetricCount > 0 && (
        <>
          <button
            type="button"
            onClick={handleToggleExpanded}
            className="flex items-center justify-between w-full -my-0.5 px-0.5 py-1 text-[9.5px] font-mono font-bold uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground focus-visible:outline-none cursor-pointer transition-colors"
            aria-expanded={isMetricsVisible}
            aria-label={
              isMetricsVisible
                ? "Collapse trade metrics"
                : "Expand trade metrics"
            }
          >
            <span className="flex items-center gap-2">
              <span className="w-1 h-1 rotate-45 bg-foreground/60" />
              {isMetricsVisible
                ? "Trade Stats"
                : "Show Trade Stats"}
            </span>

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
            <div className={`grid ${gridColsClass} gap-1.5 w-full min-w-0`}>
              {settings.showStFlip && (
                <button
                  type="button"
                  onClick={handleOpenBreakdown}
                  data-tooltip="Short-Term Flip"
                  data-tooltip-sub="Positive favors your side. Click for breakdown."
                  data-tooltip-side="top"
                  className="flex flex-col items-center justify-center min-w-0 p-2 rounded-[2px] bg-card border border-border-strong hover:border-foreground hover:-translate-y-0.5 transition-[transform,border-color] cursor-pointer"
                >
                  <div className="flex items-center gap-1 mb-1 max-w-full">
                    <GiUpgrade className="w-3 h-3 text-[#FAA61A] shrink-0" />
                    <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-muted-foreground truncate">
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
                  className="flex flex-col items-center justify-center min-w-0 p-2 rounded-[2px] bg-card border border-border-strong hover:border-foreground hover:-translate-y-0.5 transition-[transform,border-color] cursor-pointer"
                >
                  <div className="flex items-center gap-1 mb-1 max-w-full">
                    <GiHourglass className="w-3 h-3 text-foreground shrink-0" />

                    <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-muted-foreground truncate">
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
                  data-tooltip="Average Rarity (Give -> Get)"
                  data-tooltip-sub="Compares average rarity (0 to 20) from what you give to what you receive. Higher means rarer."
                  data-tooltip-side="top"
                  className="flex flex-col items-center justify-center min-w-0 p-2 rounded-[2px] bg-card border border-border-strong hover:border-foreground hover:-translate-y-0.5 transition-[transform,border-color] cursor-help"
                >
                  <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-muted-foreground mb-1 truncate max-w-full">
                    Rarity
                  </span>

                  <span className="text-[11px] font-bold text-foreground font-mono tabular-nums leading-none flex items-center justify-center gap-0.5 max-w-full whitespace-nowrap overflow-hidden">
                    <span className="truncate">
                      {avgStat(giveItems, "rarity", ALL_UNITS)}
                    </span>
                    <span className="text-muted-foreground text-[8px] shrink-0">
                      →
                    </span>
                    <span className="truncate">
                      {avgStat(getItems, "rarity", ALL_UNITS)}
                    </span>
                  </span>
                </div>
              )}

              {settings.showLiquidity && (
                <div
                  data-tooltip="Trade Speed / Liquidity (Give -> Get)"
                  data-tooltip-sub="Compares how easy each side is to trade away. High trades fast; Low takes patience."
                  data-tooltip-side="top"
                  className="flex flex-col items-center justify-center min-w-0 p-2 rounded-[2px] bg-card border border-border-strong hover:border-foreground hover:-translate-y-0.5 transition-[transform,border-color] cursor-help"
                >
                  <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-muted-foreground mb-1 truncate max-w-full">
                    Liquidity
                  </span>

                  <span className="text-[11px] font-bold text-foreground font-mono tabular-nums leading-none flex items-center justify-center gap-0.5 max-w-full whitespace-nowrap overflow-hidden">
                    <span className="truncate">{getLiqLabel(giveItems)}</span>
                    <span className="text-muted-foreground text-[8px] shrink-0">
                      →
                    </span>
                    <span className="truncate">{getLiqLabel(getItems)}</span>
                  </span>
                </div>
              )}
            </div>
          )}

          {showBreakdown && (
            <div className="mt-1 p-3 bg-card border border-border-strong rounded-[2px] text-[11px] font-mono text-muted-foreground animate-fade-in flex flex-col gap-1.5 min-w-0 w-full">
              <div className="flex items-center justify-between border-b border-border-strong pb-1.5 mb-1 text-foreground font-bold font-sans text-[11.5px] uppercase tracking-wider">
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
                <span className="text-foreground font-bold tabular-nums">{forecast.rawValueRatio.toFixed(2)}x</span>
              </div>
              <div className="flex justify-between items-center">
                <span>Liquidity Factor</span>
                <span className="text-foreground font-bold tabular-nums">{forecast.stLiquidityMult.toFixed(2)}x</span>
              </div>
              <div className="flex justify-between items-center">
                <span>Rarity Factor</span>
                <span className="text-foreground font-bold tabular-nums">{forecast.stRarityMult.toFixed(2)}x</span>
              </div>
              <div className="flex justify-between items-center">
                <span>Short-Term Trend</span>
                <span className={`font-bold tabular-nums ${forecast.stMomentum > 1 ? "text-success" : forecast.stMomentum < 1 ? "text-destructive" : "text-foreground"}`}>
                  {forecast.stMomentum > 1 ? "+" : ""}{((forecast.stMomentum - 1) * 100).toFixed(1)}%
                </span>
              </div>
              <div className="flex justify-between items-center border-t border-border pt-1.5 mt-1 gap-2">
                <span className="font-mono font-bold text-foreground uppercase text-[10px] shrink-0">Formula</span>
                <span className="text-muted-foreground text-[10px] text-right">(0.8 × val) + (0.6 × liq) + (0.1 × rar)</span>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}