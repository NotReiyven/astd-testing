// ================================================
// FILE: src/app/components/MainCanvas/HistoryModal/MarketStatsPanel.tsx
// ================================================

import { useMemo, useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { FiClock, FiBell, FiTrendingUp, FiTrendingDown } from "react-icons/fi";
import { HistorySnapshot } from "../../../../hooks/useUnitHistory";
import { MasterUnit } from "../../../../types";
import { getRarityTooltip, getLiquidityTooltip } from "../../../../data";
import { triggerHaptic } from "../../../../data/helpers";
import { SnapshotDiffList } from "./SnapshotDiffList";
import { Sparkline } from "../../InventoryChannel/Sparkline";
import { BrandLogo } from "../../shared/BrandLogo";
import {
  ChangedField,
  TimelineEvent,
  formatShortDate,
  formatSnapValue,
  formatLiquidityLabel,
} from "./formatters";
import { useAlertStore } from "../../../../lib/alertEngine";
import { useUnitSentimentStore } from "../../../../store/useUnitSentimentStore";
import { useAuthStore } from "../../../../store/useAuthStore";

type Metric = "value" | "rarity" | "liquidity";

interface LastVisitDiff {
  value: { old: unknown; new: unknown } | null;
  status: { old: string; new: string } | null;
  rarity: { old: number; new: number } | null;
  timestamp?: number | null;
}

interface MarketStatsPanelProps {
  activeMetric: Metric;
  setActiveMetric: (m: Metric) => void;

  currentUnit: MasterUnit;
  latestSnap: HistorySnapshot | undefined;
  currentValFormatted: string;
  currentRarityVal: number;
  currentLiqVal: string;

  rangeSummary: {
    valuePct: number | null;
    valueDelta: number | null;
    baselineDate: string | null;
    rarityDelta: number | null;
  };
  rangeFilter: string;

  diffSinceLastVisit: LastVisitDiff | null;

  profile: { id: string } | null;
  currentUnitId: string;
  alertValue: string;
  setAlertValue: (v: string) => void;

  activeShiftEvent: TimelineEvent | null;
  selectedPoint: {
    fullDate: string;
    relativeTime: string;
    displayLabel: string;
  } | null;
  displayHistoryLength: number;

  isCompareOpen: boolean;
  setIsCompareOpen: (v: boolean) => void;
  compareMode: "previous" | "baseline";
  setCompareMode: (m: "previous" | "baseline") => void;
  compareTargetCurr: HistorySnapshot | null;
  compareTargetPrev: HistorySnapshot | null;
  onResetSelection: () => void;

  hasUnitContext: boolean;

  sparklineValues: number[];
  sparklineBaseline: number | null;
  sparklineBand: [number, number] | null;
}

function formatSinceLastVisit(timestamp?: number | null): string | null {
  if (!timestamp || timestamp <= 0) return null;
  const diffMs = Math.max(0, Date.now() - timestamp);
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return "yesterday";
  if (diffDay < 30) return `${diffDay}d ago`;
  const diffMo = Math.floor(diffDay / 30);
  if (diffMo < 12) return `${diffMo}mo ago`;
  const diffYr = Math.floor(diffDay / 365);
  return `${diffYr}y ago`;
}

function InfoTooltip({
  children,
  title,
  tip,
}: {
  children: React.ReactNode;
  title: string;
  tip: string;
}) {
  const [tipPos, setTipPos] = useState<{ x: number; y: number } | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (hoverTimer.current) clearTimeout(hoverTimer.current);
      setTipPos(null);
    };
  }, []);

  const openTip = () => {
    const r = wrapperRef.current?.getBoundingClientRect();
    if (r) {
      const tipWidth = 220;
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
    }
  };

  const toggleTip = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse") return;
    if (tipPos) setTipPos(null);
    else openTip();
  };

  return (
    <div
      ref={wrapperRef}
      className="relative inline-flex"
      onPointerEnter={(e) => {
        if (e.pointerType !== "mouse") return;
        hoverTimer.current = setTimeout(openTip, 200);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType !== "mouse") return;
        if (hoverTimer.current) clearTimeout(hoverTimer.current);
        setTipPos(null);
      }}
      onPointerDown={toggleTip}
    >
      {children}
      {tipPos &&
        createPortal(
          <>
            <div
              className="md:hidden fixed inset-0 z-[99998] pointer-events-none"
              onPointerDown={(e) => {
                e.stopPropagation();
                setTipPos(null);
              }}
            />
            <div
              className="px-3 py-2 p-cut-sm pointer-events-none fixed z-[99999] -translate-x-1/2 -translate-y-full animate-fade-in p-hard-shadow-sm w-[220px] bg-popover border border-border-strong"
              style={{
                top: tipPos.y,
                left: tipPos.x,
              }}
            >
              <p className="text-[11px] font-black uppercase tracking-wider text-foreground mb-0.5">
                {title}
              </p>
              <p className="text-[11px] font-medium leading-snug text-muted-foreground">
                {tip}
              </p>
            </div>
          </>,
          document.body
        )}
    </div>
  );
}

export function MarketStatsPanel({
  activeMetric,
  setActiveMetric,
  currentUnit,
  currentValFormatted,
  currentRarityVal,
  currentLiqVal,
  rangeSummary,
  rangeFilter,
  diffSinceLastVisit,
  profile,
  currentUnitId,
  alertValue,
  setAlertValue,
  activeShiftEvent,
  selectedPoint,
  displayHistoryLength,
  isCompareOpen,
  setIsCompareOpen,
  compareMode,
  setCompareMode,
  compareTargetCurr,
  compareTargetPrev,
  onResetSelection,
  hasUnitContext,
  sparklineValues,
  sparklineBaseline,
  sparklineBand,
}: MarketStatsPanelProps) {
  const addAlert = useAlertStore((s) => s.addAlert);
  const removeAlert = useAlertStore((s) => s.removeAlert);
  const userAlerts = useAlertStore((s) =>
    profile ? s.alerts[profile.id] : undefined
  );

  const sentiment = useUnitSentimentStore(
    (s) => s.aggregates[currentUnitId]
  );
  const myVote = useUnitSentimentStore(
    (s) =>
      (profile ? s.userVotes[profile.id]?.[currentUnitId] : undefined) ?? 0
  );
  const voteUnit = useUnitSentimentStore((s) => s.vote);
  const fetchAggregates = useUnitSentimentStore((s) => s.fetchAggregates);
  const fetchUserVotes = useUnitSentimentStore((s) => s.fetchUserVotes);
  const loginWithDiscord = useAuthStore((s) => s.loginWithDiscord);

  const profileId = profile?.id ?? null;

  useEffect(() => {
    void fetchAggregates([currentUnitId]);
    if (profileId) {
      void fetchUserVotes(profileId);
    }
  }, [currentUnitId, profileId, fetchAggregates, fetchUserVotes]);

  const currentUnitAlerts = (userAlerts || []).filter(
    (a) => a.unitId === currentUnitId
  );

  const totalVotes = (sentiment?.upvotes ?? 0) + (sentiment?.downvotes ?? 0);
  const bullishPct = useMemo(() => {
    if (!sentiment || totalVotes === 0) return null;
    return Math.round((sentiment.upvotes / totalVotes) * 100);
  }, [sentiment, totalVotes]);

  const handleSetAlert = (condition: "above" | "below") => {
    if (!profile) return;
    const val = parseFloat(alertValue);
    if (isNaN(val) || val <= 0) return;
    triggerHaptic("success");
    addAlert(profile.id, { unitId: currentUnitId, condition, value: val });
    setAlertValue("");
  };

  const handleVote = (value: 1 | -1) => {
    if (!profile) {
      triggerHaptic("medium");
      void loginWithDiscord();
      return;
    }
    triggerHaptic("medium");
    void voteUnit(currentUnitId, profile.id, value);
  };

  const sinceLabel = formatSinceLastVisit(diffSinceLastVisit?.timestamp);
  const isOwnerChoice = currentValFormatted === "Owner's Choice";

  return (
    <aside
      aria-label="Unit stats and actions"
      className="relative flex flex-col gap-5 min-w-0 bg-background/70 p-halftone p-4 sm:p-5 lg:border-r border-border-strong overflow-hidden"
    >
      {/* Subtle ASTD Star watermark anchoring lower rail */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute -left-14 bottom-4 opacity-[0.04] rotate-6 text-foreground"
      >
        <BrandLogo className="w-56 h-56" />
      </div>

      {/* Persona Slanted Command Menu: Switch Chart Metric */}
      <section className="relative z-10 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rotate-45 bg-foreground shrink-0" />
            <h3 className="font-mono text-[10px] font-black text-foreground uppercase tracking-[0.2em]">
              Select Metric
            </h3>
          </div>
          <span className="font-mono text-[9.5px] text-muted-foreground uppercase tracking-wider">
            Chart View
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Select historical metric to chart"
          className="flex flex-col gap-2 px-2"
        >
          {/* 01 VALUE */}
          <button
            type="button"
            role="tab"
            aria-selected={activeMetric === "value"}
            onClick={() => {
              triggerHaptic("light");
              setActiveMetric("value");
            }}
            className={`relative p-skew text-left w-full border transition-[transform,color,border-color,box-shadow] cursor-pointer focus-visible:outline-none md:-rotate-[0.5deg] hover:rotate-0 ${
              activeMetric === "value"
                ? "text-background border-foreground p-hard-shadow-sm"
                : "bg-card/90 text-foreground border-border-strong hover:border-foreground"
            }`}
          >
            {activeMetric === "value" && (
              <>
                <motion.span
                  layoutId="history-metric-plate"
                  transition={{ type: "spring", stiffness: 520, damping: 38 }}
                  className="absolute inset-0 bg-foreground"
                />
                {/* Persona right-pointing chevron leading eye into chart stage */}
                <span
                  aria-hidden="true"
                  className="hidden lg:block absolute -right-2.5 top-1/2 -translate-y-1/2 w-0 h-0 border-y-[7px] border-y-transparent border-l-[9px] border-l-foreground z-20"
                />
              </>
            )}
            <div className="p-unskew relative z-10 px-3.5 pt-2.5 pb-2 flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`font-mono text-[10px] font-black ${
                      activeMetric === "value"
                        ? "text-background/65"
                        : "text-muted-foreground"
                    }`}
                  >
                    01
                  </span>
                  <span className="text-[10.5px] font-black uppercase tracking-[0.16em]">
                    Current Value
                  </span>
                </div>
                {rangeSummary.valuePct !== null && (
                  <span
                    className={`font-mono text-[10px] font-black tabular-nums ${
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

              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[22px] sm:text-[26px] font-black italic font-mono tracking-tight truncate leading-none py-0.5 tabular-nums">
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
                {rangeSummary.valueDelta !== null &&
                  rangeSummary.valueDelta !== 0 && (
                    <span
                      className={`font-mono text-[10px] font-bold shrink-0 tabular-nums ${
                        activeMetric === "value"
                          ? "text-background/70"
                          : "text-muted-foreground"
                      }`}
                    >
                      {rangeSummary.valueDelta > 0 ? "+" : "-"}
                      {Math.abs(rangeSummary.valueDelta).toLocaleString()}
                    </span>
                  )}
              </div>

              {sparklineValues.length > 1 && (
                <div className="mt-0.5 opacity-85">
                  <Sparkline
                    data={sparklineValues}
                    baseline={sparklineBaseline ?? undefined}
                    band={sparklineBand ?? undefined}
                    color={
                      activeMetric === "value"
                        ? "var(--background)"
                        : "var(--foreground)"
                    }
                    height={22}
                    ariaLabel={`${currentUnit.name} value trend`}
                  />
                </div>
              )}
            </div>
          </button>

          {/* 02 RARITY & 03 LIQUIDITY */}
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
              className={`relative p-skew text-left border transition-[transform,color,border-color,box-shadow] cursor-pointer focus-visible:outline-none md:rotate-[0.65deg] hover:rotate-0 ${
                activeMetric === "rarity"
                  ? "text-background border-foreground p-hard-shadow-sm"
                  : "bg-card/90 text-foreground border-border-strong hover:border-foreground"
              }`}
            >
              {activeMetric === "rarity" && (
                <motion.span
                  layoutId="history-metric-plate"
                  transition={{ type: "spring", stiffness: 520, damping: 38 }}
                  className="absolute inset-0 bg-foreground"
                />
              )}
              <div className="p-unskew relative z-10 px-3 py-2.5 flex flex-col gap-0.5">
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`font-mono text-[9.5px] font-black uppercase tracking-wider ${
                      activeMetric === "rarity"
                        ? "text-background/70"
                        : "text-muted-foreground"
                    }`}
                  >
                    02 Rarity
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
              className={`relative p-skew text-left border transition-[transform,color,border-color,box-shadow] cursor-pointer focus-visible:outline-none md:-rotate-[0.5deg] hover:rotate-0 ${
                activeMetric === "liquidity"
                  ? "text-background border-foreground p-hard-shadow-sm"
                  : "bg-card/90 text-foreground border-border-strong hover:border-foreground"
              }`}
            >
              {activeMetric === "liquidity" && (
                <motion.span
                  layoutId="history-metric-plate"
                  transition={{ type: "spring", stiffness: 520, damping: 38 }}
                  className="absolute inset-0 bg-foreground"
                />
              )}
              <div className="p-unskew relative z-10 px-3 py-2.5 flex flex-col gap-0.5 min-w-0">
                <span
                  className={`font-mono text-[9.5px] font-black uppercase tracking-wider ${
                    activeMetric === "liquidity"
                      ? "text-background/70"
                      : "text-muted-foreground"
                  }`}
                >
                  03 Liquidity
                </span>
                <span className="text-[16px] font-black italic uppercase font-mono truncate leading-tight">
                  {currentLiqVal}
                </span>
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* Since Last Visit Strip */}
      {diffSinceLastVisit &&
        (diffSinceLastVisit.value ||
          diffSinceLastVisit.status ||
          diffSinceLastVisit.rarity) && (
          <div className="relative z-10 border-t border-border-strong pt-4 flex flex-col gap-2">
            <span className="font-mono text-[10px] font-black uppercase tracking-[0.18em] text-foreground flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rotate-45 bg-emerald-500" />
              <FiClock className="w-3 h-3 text-muted-foreground" />
              Since Last Visit
              {sinceLabel && (
                <span className="text-muted-foreground font-normal normal-case tracking-normal">
                  ({sinceLabel})
                </span>
              )}
            </span>
            <div className="flex flex-col gap-1 text-[11.5px] font-mono bg-card border border-border-strong p-cut-sm p-2.5 md:-rotate-[0.35deg] p-zine-hover">
              {diffSinceLastVisit.value && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Value</span>
                  <span className="text-foreground tabular-nums">
                    {typeof diffSinceLastVisit.value.old === "number"
                      ? diffSinceLastVisit.value.old.toLocaleString()
                      : String(diffSinceLastVisit.value.old)}{" "}
                    →{" "}
                    <strong>
                      {typeof diffSinceLastVisit.value.new === "number"
                        ? diffSinceLastVisit.value.new.toLocaleString()
                        : String(diffSinceLastVisit.value.new)}
                    </strong>
                  </span>
                </div>
              )}
              {diffSinceLastVisit.status && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Status</span>
                  <span className="text-foreground capitalize">
                    {diffSinceLastVisit.status.old} →{" "}
                    <strong>{diffSinceLastVisit.status.new}</strong>
                  </span>
                </div>
              )}
              {diffSinceLastVisit.rarity && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Rarity</span>
                  <span className="text-foreground tabular-nums">
                    {diffSinceLastVisit.rarity.old} →{" "}
                    <strong>{diffSinceLastVisit.rarity.new}</strong>
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

      {/* Community Sentiment — Clean Hairline Block */}
      <section className="relative z-10 border-t border-border-strong pt-4 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-col min-w-0">
            <span className="font-mono text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">
              Sentiment
            </span>
            <span className="text-[12px] font-bold text-foreground mt-0.5 tabular-nums">
              {bullishPct !== null ? (
                <>
                  {bullishPct}% bullish{" "}
                  <span className="text-muted-foreground font-mono text-[10.5px]">
                    ({totalVotes})
                  </span>
                </>
              ) : (
                <span className="text-muted-foreground font-medium">
                  No votes yet
                </span>
              )}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 px-0.5">
            <InfoTooltip
              title="Vote Higher"
              tip="Predict this unit will rise in value next week."
            >
              <button
                type="button"
                onClick={() => handleVote(1)}
                aria-pressed={myVote === 1}
                aria-label="Vote higher next week"
                className={`p-skew p-hard-press px-2.5 py-1.5 border text-[10px] font-black uppercase tracking-wider cursor-pointer ${
                  myVote === 1
                    ? "bg-emerald-600 text-white border-emerald-400"
                    : "bg-card border-border-strong text-muted-foreground hover:text-foreground hover:border-foreground"
                }`}
              >
                <span className="p-unskew flex items-center gap-1 leading-none">
                  <FiTrendingUp className="w-3 h-3" /> Up
                </span>
              </button>
            </InfoTooltip>
            <InfoTooltip
              title="Vote Lower"
              tip="Predict this unit will drop in value next week."
            >
              <button
                type="button"
                onClick={() => handleVote(-1)}
                aria-pressed={myVote === -1}
                aria-label="Vote lower next week"
                className={`p-skew p-hard-press px-2.5 py-1.5 border text-[10px] font-black uppercase tracking-wider cursor-pointer ${
                  myVote === -1
                    ? "bg-[#b91c1c] text-white border-[#f87171]/60"
                    : "bg-card border-border-strong text-muted-foreground hover:text-foreground hover:border-foreground"
                }`}
              >
                <span className="p-unskew flex items-center gap-1 leading-none">
                  <FiTrendingDown className="w-3 h-3" /> Dn
                </span>
              </button>
            </InfoTooltip>
          </div>
        </div>

        {/* Crisp Sentiment Ratio Bar */}
        <div className="h-1.5 w-full bg-card border border-border-strong overflow-hidden">
          {bullishPct !== null && (
            <div
              className="h-full bg-foreground transition-[width] duration-300"
              style={{ width: `${bullishPct}%` }}
            />
          )}
        </div>
      </section>

      {/* Price Alerts */}
      <section className="relative z-10 border-t border-border-strong pt-4 flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <h3 className="font-mono text-[10px] font-black text-foreground uppercase tracking-[0.2em]">
            Price Alerts
          </h3>
          <FiBell className="w-3.5 h-3.5 text-muted-foreground" />
        </div>

        {!profile ? (
          <span className="text-[11.5px] text-muted-foreground">
            Sign in with Discord to set price alerts.
          </span>
        ) : (
          <>
            <div className="flex items-center gap-1.5 w-full pr-1">
              <input
                type="number"
                placeholder="Target value..."
                value={alertValue}
                onChange={(e) => setAlertValue(e.target.value)}
                className="flex-1 min-w-0 bg-card border border-border-strong rounded-[2px] px-2.5 py-1.5 text-[12px] font-mono text-foreground focus:outline-none focus:border-foreground placeholder:text-muted-foreground"
              />
              <button
                type="button"
                onClick={() => handleSetAlert("above")}
                className="p-skew p-hard-press shrink-0 px-2.5 py-1.5 bg-card hover:bg-foreground hover:text-background border border-border-strong hover:border-foreground text-foreground text-[10px] font-black uppercase tracking-wider cursor-pointer"
              >
                <span className="p-unskew block leading-none">Above</span>
              </button>
              <button
                type="button"
                onClick={() => handleSetAlert("below")}
                className="p-skew p-hard-press shrink-0 px-2.5 py-1.5 bg-card hover:bg-[#b91c1c] hover:text-white border border-border-strong hover:border-[#f87171]/60 text-foreground text-[10px] font-black uppercase tracking-wider cursor-pointer"
              >
                <span className="p-unskew block leading-none">Below</span>
              </button>
            </div>

            {currentUnitAlerts.map((alert, i) => (
              <div
                key={i}
                className="flex items-center justify-between bg-card px-2.5 py-2 rounded-[2px] border border-border-strong text-[11px] font-mono gap-2"
              >
                <span className="text-muted-foreground truncate">
                  <strong className="text-foreground uppercase">
                    {alert.condition}
                  </strong>{" "}
                  {alert.value?.toLocaleString()}
                  {alert.weeklyDigest && (
                    <span className="ml-1 text-[9.5px] opacity-75">
                      (weekly)
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    removeAlert(profile.id, currentUnitId, alert.condition)
                  }
                  className="text-red-400 hover:underline text-[10px] font-black uppercase cursor-pointer shrink-0"
                >
                  Del
                </button>
              </div>
            ))}
            {currentUnitAlerts.length === 0 && (
              <span className="text-[11px] text-muted-foreground font-mono">
                No active alerts.
              </span>
            )}
          </>
        )}
      </section>

      {/* Latest Shift / Snapshot Compare */}
      <section
        aria-label="Latest market shift and comparison"
        className="relative z-10 border-t border-border-strong pt-4 flex flex-col gap-2.5"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-0.5 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-mono text-[10px] font-black text-foreground uppercase tracking-[0.2em]">
                {selectedPoint ? "Selected Snap" : "Latest Shift"}
              </h3>
              {selectedPoint && (
                <button
                  type="button"
                  onClick={onResetSelection}
                  className="font-mono text-[10px] font-bold text-foreground underline underline-offset-2 cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
            {activeShiftEvent ? (
              <span className="text-[10.5px] font-mono text-muted-foreground truncate">
                {activeShiftEvent.dateFormatted} ·{" "}
                {activeShiftEvent.relativeTime}
              </span>
            ) : selectedPoint ? (
              <span className="text-[10.5px] font-mono text-muted-foreground truncate">
                {selectedPoint.fullDate} · {selectedPoint.relativeTime}
              </span>
            ) : null}
          </div>

          {displayHistoryLength > 1 && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic("light");
                setIsCompareOpen(!isCompareOpen);
              }}
              aria-expanded={isCompareOpen}
              className={`p-skew p-hard-press px-2.5 py-1 text-[9.5px] font-black uppercase tracking-wider border cursor-pointer shrink-0 mr-0.5 ${
                isCompareOpen
                  ? "bg-foreground text-background border-foreground"
                  : "bg-card border-border-strong text-muted-foreground hover:text-foreground hover:border-foreground"
              }`}
            >
              <span className="p-unskew block leading-none">
                {isCompareOpen ? "Close" : "Compare"}
              </span>
            </button>
          )}
        </div>

        {activeShiftEvent ? (
          <div className="bg-card border border-border-strong p-cut-sm p-3 md:rotate-[0.3deg] p-zine-hover">
            <SnapshotDiffList
              curr={activeShiftEvent.snap}
              prev={activeShiftEvent.prev}
              changed={activeShiftEvent.changed as ChangedField[]}
              compact
            />
          </div>
        ) : selectedPoint ? (
          <p className="text-[11.5px] text-muted-foreground bg-card border border-border-strong p-cut-sm p-3 leading-relaxed">
            First recorded price (
            <span className="font-mono text-foreground font-bold">
              {selectedPoint.displayLabel}
            </span>
            ). No earlier entry to compare yet.
          </p>
        ) : (
          <p className="text-[11.5px] text-muted-foreground font-mono">
            No field changes in {rangeFilter}.
          </p>
        )}

        {isCompareOpen && compareTargetCurr && compareTargetPrev && (
          <div className="bg-card border border-border-strong p-cut-sm p-3 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div
                className="p-skew bg-background border border-border-strong p-0.5 inline-flex items-center gap-0.5"
                role="group"
                aria-label="Comparison baseline"
              >
                {(
                  [
                    { id: "previous", label: "Prev" },
                    { id: "baseline", label: "Start" },
                  ] as const
                ).map((mode) => {
                  const active = compareMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setCompareMode(mode.id)}
                      className={`px-2.5 py-1 text-[9.5px] font-black uppercase tracking-wider cursor-pointer transition-colors ${
                        active
                          ? "bg-foreground text-background"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <span className="p-unskew block leading-none">
                        {mode.label}
                      </span>
                    </button>
                  );
                })}
              </div>
              <span className="text-[10px] font-mono text-muted-foreground">
                {formatShortDate(compareTargetPrev.recorded_at)} →{" "}
                <strong className="text-foreground">
                  {compareTargetCurr.id === "live-now"
                    ? "Now"
                    : formatShortDate(compareTargetCurr.recorded_at)}
                </strong>
              </span>
            </div>

            <div className="divide-y divide-border text-[11.5px] font-mono">
              {(
                [
                  {
                    label: "Value",
                    before: formatSnapValue(compareTargetPrev),
                    after: formatSnapValue(compareTargetCurr),
                  },
                  {
                    label: "Status",
                    before: compareTargetPrev.status || "stable",
                    after: compareTargetCurr.status || "stable",
                  },
                  {
                    label: "Rarity",
                    before: `${compareTargetPrev.rarity ?? 0}/20`,
                    after: `${compareTargetCurr.rarity ?? 0}/20`,
                  },
                  {
                    label: "Liq",
                    before: formatLiquidityLabel(compareTargetPrev.liquidity),
                    after: formatLiquidityLabel(compareTargetCurr.liquidity),
                  },
                ] as const
              ).map((row) => {
                const isSame =
                  row.before.toLowerCase() === row.after.toLowerCase();
                return (
                  <div
                    key={row.label}
                    className="py-1.5 flex items-center justify-between gap-2"
                  >
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      {row.label}
                    </span>
                    {isSame ? (
                      <span className="text-muted-foreground capitalize">
                        {row.after}
                      </span>
                    ) : (
                      <span className="font-bold text-foreground capitalize tabular-nums">
                        <span className="text-muted-foreground font-normal line-through opacity-60">
                          {row.before}
                        </span>{" "}
                        → {row.after}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Unit Notes */}
      {hasUnitContext && (
        <section
          aria-label="Unit notice and market tags"
          className="relative z-10 border-t border-border-strong pt-4 flex flex-col gap-2"
        >
          <h3 className="font-mono text-[10px] font-black text-foreground uppercase tracking-[0.2em]">
            Unit Notes
          </h3>
          {currentUnit.notice && (
            <p className="text-[12.5px] text-foreground/90 leading-relaxed font-medium">
              {currentUnit.notice}
            </p>
          )}
          {currentUnit.secondaryTags &&
            currentUnit.secondaryTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1 px-0.5">
                {currentUnit.secondaryTags.map((tag) => (
                  <span
                    key={tag}
                    className="p-skew px-2.5 py-0.5 bg-card border border-border-strong text-[10px] font-black uppercase tracking-wider text-foreground"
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
