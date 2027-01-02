// ================================================
// FILE: src/app/components/MainCanvas/HistoryModal/index.tsx
// ================================================

import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { usePrefersReducedMotion } from "../../../../lib/motionTokens";
import { useHistoryModalStore } from "../../../../store/useHistoryModalStore";
import {
  useUnitHistory,
  HistorySnapshot,
} from "../../../../hooks/useUnitHistory";
import { useUnits } from "../../../../context/UnitContext";
import { useAuthStore } from "../../../../store/useAuthStore";
import { useInventoryStore } from "../../../../store/useInventoryStore";
import { useToastStore } from "../../../../store/useToastStore";
import { useShowDelay } from "../../../../hooks/useShowDelay";
import { UnitImageLightbox } from "../../shared/UnitImageLightbox";
import { BrandLogo } from "../../shared/BrandLogo";
import { logger } from "../../../../lib/logger";
import {
  TIER_CONFIG,
  GRID_STATUS_CFG,
  getProxyImage,
  getTier,
  handleImageError,
} from "../../../../data";
import { getAvatarStyle, getInitials } from "../../TradeAnalyzer/summaryUtils";
import { triggerHaptic } from "../../../../data/helpers";
import { AsyncButton } from "../../ui/AsyncButton";

import {
  RangeKey,
  Metric,
  ChangedField,
  TimelineEvent,
  ChartPoint,
  RANGE_DAYS,
  isOwnerChoiceSnap,
  getChangedFields,
  formatRelativeTime,
  formatFullTimestamp,
  formatShortDate,
  formatSnapValue,
  formatLiquidityLabel,
  getSnapNumericValue,
  liquidityToPlotValue,
} from "./formatters";
import { MarketStatsPanel } from "./MarketStatsPanel";
import { HistoricalChart } from "./HistoricalChart";
import { AuditTimeline } from "./AuditTimeline";

type TimelineFilter = "All" | ChangedField;

const METRIC_CONFIGS: Record<
  Metric,
  { label: string; color: string; gradientId: string; unitLabel: string }
> = {
  value: {
    label: "Value History",
    color: "var(--foreground)",
    gradientId: "valueGrad",
    unitLabel: "Value",
  },
  rarity: {
    label: "Rarity History",
    color: "#94a3b8",
    gradientId: "rarityGrad",
    unitLabel: "Rarity",
  },
  liquidity: {
    label: "Liquidity History",
    color: "#34d399",
    gradientId: "liqGrad",
    unitLabel: "Liquidity",
  },
};

export function HistoryModal() {
  const reducedMotion = usePrefersReducedMotion();
  const isOpen = useHistoryModalStore((s) => s.isOpen);
  const unitId = useHistoryModalStore((s) => s.unitId);
  const closeModal = useHistoryModalStore((s) => s.closeModal);
  const activeMetric = useHistoryModalStore((s) => s.activeMetric);
  const setActiveMetric = useHistoryModalStore((s) => s.setActiveMetric);

  const profile = useAuthStore((s) => s.profile);
  const loginWithDiscord = useAuthStore((s) => s.loginWithDiscord);
  const addOrUpdateUnit = useInventoryStore((s) => s.addOrUpdateUnit);
  const toggleWishlist = useInventoryStore((s) => s.toggleWishlist);
  const vaultQty = useInventoryStore((s) =>
    unitId ? s.items.find((i) => i.unit_id === unitId)?.quantity ?? 0 : 0
  );
  const isWishlisted = useInventoryStore((s) =>
    unitId ? s.wishlistItems.some((i) => i.unit_id === unitId) : false
  );
  const addToast = useToastStore((s) => s.addToast);

  const { history, loading, error } = useUnitHistory(unitId);
  const showChartSkeleton = useShowDelay(loading);
  const { units } = useUnits();

  const [RechartsLib, setRechartsLib] = useState<
    typeof import("recharts") | null
  >(null);
  const [chartReady, setChartReady] = useState(false);
  const [rangeFilter, setRangeFilter] = useState<RangeKey>("ALL");
  const [timelineFilter, setTimelineFilter] = useState<TimelineFilter>("All");
  const [selectedSnapId, setSelectedSnapId] = useState<string | null>(null);
  const [isVaultPending, setIsVaultPending] = useState(false);
  const [isWishlistPending, setIsWishlistPending] = useState(false);
  const [isImageLightboxOpen, setIsImageLightboxOpen] = useState(false);

  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const timelineRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const currentUnit = useMemo(
    () => (unitId ? units.find((u) => u.id === unitId) ?? null : null),
    [unitId, units]
  );

  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setRangeFilter("ALL");
    setTimelineFilter("All");
    setSelectedSnapId(null);
    setIsImageLightboxOpen(false);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;

    const timer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 30);

    setChartReady(false);
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => setChartReady(true));
    });

    return () => {
      window.clearTimeout(timer);
      window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
      previousFocusRef.current?.focus();
    };
  }, [isOpen, unitId]);

  useEffect(() => {
    if (isOpen && !RechartsLib) {
      import("recharts")
        .then((mod) => setRechartsLib(mod))
        .catch((err) =>
          logger.error("ASTD-UI-012", "Failed to load recharts", { err })
        );
    }
  }, [isOpen, RechartsLib]);

  const handleModalClose = useCallback(() => {
    triggerHaptic("light");
    closeModal();
    if (window.location.pathname.startsWith("/unit/")) {
      window.history.pushState(null, "", "/value-list");
    }
  }, [closeModal]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isImageLightboxOpen) {
          e.stopPropagation();
          setIsImageLightboxOpen(false);
          return;
        }
        if (selectedSnapId) {
          e.stopPropagation();
          setSelectedSnapId(null);
          return;
        }
        handleModalClose();
        return;
      }
      if (e.key === "Tab" && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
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
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "auto";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, handleModalClose, selectedSnapId, isImageLightboxOpen]);

  const currentUnitId = currentUnit?.id;
  useEffect(() => {
    if (!isOpen || !currentUnitId) return;
    const targetPath = `/unit/${currentUnitId}`;
    if (window.location.pathname !== targetPath) {
      window.history.pushState(null, "", targetPath);
    }
  }, [isOpen, currentUnitId]);

  useEffect(() => {
    const handlePopState = () => {
      if (
        !window.location.pathname.startsWith("/unit/") &&
        useHistoryModalStore.getState().isOpen
      ) {
        useHistoryModalStore.getState().closeModal();
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const displayHistory = useMemo<HistorySnapshot[]>(() => {
    if (!currentUnit) return [];
    const list = [...history];
    if (!loading && !error) {
      const latestDbSnap = list[list.length - 1];
      const liveSnap: HistorySnapshot = {
        id: "live-now",
        unit_id: currentUnit.id,
        recorded_at: new Date().toISOString(),
        value: typeof currentUnit.value === "number" ? currentUnit.value : null,
        value_type:
          typeof currentUnit.value === "number"
            ? "number"
            : String(currentUnit.value),
        value_display:
          currentUnit.value === "owner"
            ? "Owner's Choice"
            : currentUnit.valueDisplay || null,
        value_min: currentUnit.valueMin ?? null,
        status: currentUnit.status || "stable",
        rarity: currentUnit.rarity ?? 0,
        liquidity: currentUnit.liquidity || "Average",
        notice: currentUnit.notice || null,
      };
      if (!latestDbSnap) {
        list.push(liveSnap);
      } else if (getChangedFields(liveSnap, latestDbSnap).length > 0) {
        list.push(liveSnap);
      }
    }
    return list;
  }, [history, loading, error, currentUnit]);

  const predecessorMap = useMemo(() => {
    const map = new Map<string, HistorySnapshot | null>();
    for (let i = 0; i < displayHistory.length; i++) {
      map.set(displayHistory[i].id, i > 0 ? displayHistory[i - 1] : null);
    }
    return map;
  }, [displayHistory]);

  const rangeCounts = useMemo(() => {
    const now = Date.now();
    const getForDays = (days: number) => {
      const cutoff = now - days * 86_400_000;
      return displayHistory.filter(
        (s) => new Date(s.recorded_at).getTime() >= cutoff
      ).length;
    };
    return {
      "7D": getForDays(7),
      "30D": getForDays(30),
      "90D": getForDays(90),
      ALL: displayHistory.length,
    } as Record<RangeKey, number>;
  }, [displayHistory]);

  const filteredHistory = useMemo<HistorySnapshot[]>(() => {
    if (rangeFilter === "ALL" || displayHistory.length <= 1) {
      return displayHistory;
    }
    const cutoff = Date.now() - RANGE_DAYS[rangeFilter] * 86_400_000;
    const firstIdx = displayHistory.findIndex(
      (s) => new Date(s.recorded_at).getTime() >= cutoff
    );
    if (firstIdx === -1) return displayHistory.slice(-1);
    if (firstIdx > 0 && displayHistory.length - firstIdx === 1) {
      return displayHistory.slice(firstIdx - 1);
    }
    return displayHistory.slice(firstIdx);
  }, [displayHistory, rangeFilter]);

  const timeline = useMemo<TimelineEvent[]>(() => {
    const events: TimelineEvent[] = [];
    for (let i = filteredHistory.length - 1; i >= 0; i--) {
      const curr = filteredHistory[i];
      const prev = predecessorMap.get(curr.id) ?? null;
      if (!prev) continue;
      const changed = getChangedFields(curr, prev);
      if (changed.length > 0) {
        events.push({
          id: curr.id,
          snap: curr,
          prev,
          dateFormatted: formatFullTimestamp(curr.recorded_at),
          relativeTime: formatRelativeTime(curr.recorded_at),
          changed,
        });
      }
    }
    return events;
  }, [filteredHistory, predecessorMap]);

  const fieldFilterCounts = useMemo(() => {
    const counts: Record<TimelineFilter, number> = {
      All: timeline.length,
      Value: 0,
      Status: 0,
      Rarity: 0,
      Liquidity: 0,
      Notice: 0,
    };
    for (const ev of timeline) {
      for (const f of ev.changed) {
        counts[f] = (counts[f] || 0) + 1;
      }
    }
    return counts;
  }, [timeline]);

  const filteredTimeline = useMemo(() => {
    if (timelineFilter === "All") return timeline;
    return timeline.filter((t) => t.changed.includes(timelineFilter));
  }, [timeline, timelineFilter]);

  const chartData = useMemo<ChartPoint[]>(() => {
    return filteredHistory.map((snap, idx) => {
      const prev = predecessorMap.get(snap.id) ?? null;
      const changedFields = prev ? getChangedFields(snap, prev) : [];
      const isOC = isOwnerChoiceSnap(snap);
      const isRange = snap.value_type === "range";
      const dateObj = new Date(snap.recorded_at);
      const isToday = new Date().toDateString() === dateObj.toDateString();
      const axisLabel = isToday
        ? dateObj.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        : formatShortDate(snap.recorded_at);

      let plotVal: number | null = null;
      let displayLabel = "N/A";
      let prevDisplayLabel: string | null = null;
      let deltaFromPrev: number | null = null;
      let pctFromPrev: number | null = null;

      if (activeMetric === "value") {
        plotVal = getSnapNumericValue(snap);
        displayLabel = formatSnapValue(snap);
        if (prev) {
          prevDisplayLabel = formatSnapValue(prev);
          const prevNum = getSnapNumericValue(prev);
          if (plotVal !== null && prevNum !== null && prevNum > 0) {
            deltaFromPrev = plotVal - prevNum;
            pctFromPrev = ((plotVal - prevNum) / prevNum) * 100;
          }
        }
      } else if (activeMetric === "rarity") {
        plotVal = snap.rarity ?? 0;
        displayLabel = String(plotVal);
        if (prev) {
          const prevRarity = prev.rarity ?? 0;
          prevDisplayLabel = String(prevRarity);
          deltaFromPrev = plotVal - prevRarity;
          pctFromPrev =
            prevRarity > 0
              ? ((plotVal - prevRarity) / prevRarity) * 100
              : null;
        }
      } else {
        plotVal = liquidityToPlotValue(snap.liquidity);
        displayLabel = formatLiquidityLabel(snap.liquidity);
        if (prev) {
          prevDisplayLabel = formatLiquidityLabel(prev.liquidity);
          deltaFromPrev = plotVal - liquidityToPlotValue(prev.liquidity);
        }
      }

      return {
        snapId: snap.id,
        index: idx,
        axisLabel,
        fullDate: formatFullTimestamp(snap.recorded_at),
        relativeTime: formatRelativeTime(snap.recorded_at),
        value: plotVal,
        displayLabel,
        isRange,
        isOC,
        deltaFromPrev,
        pctFromPrev,
        prevDisplayLabel,
        changedFields,
        fullSnap: snap,
        prevSnap: prev,
      };
    });
  }, [filteredHistory, predecessorMap, activeMetric]);

  const plottableChartData = useMemo(
    () => chartData.filter((d) => d.value !== null && d.value > 0),
    [chartData]
  );

  const rangeSummary = useMemo(() => {
    const latestSnap = filteredHistory[filteredHistory.length - 1];
    const firstSnap = filteredHistory[0];
    const firstNumericSnap = filteredHistory.find(
      (s) => getSnapNumericValue(s) !== null
    );
    const latestNumVal = getSnapNumericValue(latestSnap);
    const baseNumVal = getSnapNumericValue(firstNumericSnap);

    const canCalc =
      latestNumVal !== null &&
      baseNumVal !== null &&
      baseNumVal > 0 &&
      firstNumericSnap?.id !== latestSnap?.id;
    const valueDelta = canCalc
      ? (latestNumVal as number) - (baseNumVal as number)
      : null;
    const valuePct = canCalc
      ? ((valueDelta as number) / (baseNumVal as number)) * 100
      : null;

    const rarityStart = firstSnap?.rarity ?? currentUnit?.rarity ?? 0;
    const rarityEnd = latestSnap?.rarity ?? currentUnit?.rarity ?? 0;

    const numericVals = plottableChartData.map((d) => d.value as number);
    return {
      latestSnap,
      firstSnap,
      valueDelta,
      valuePct,
      rarityDelta:
        filteredHistory.length > 1 ? rarityEnd - rarityStart : null,
      maxVal: numericVals.length > 0 ? Math.max(...numericVals) : 0,
      minVal: numericVals.length > 0 ? Math.min(...numericVals) : 0,
    };
  }, [filteredHistory, plottableChartData, currentUnit]);

  const selectedPoint = useMemo(
    () =>
      selectedSnapId
        ? chartData.find((d) => d.snapId === selectedSnapId) ?? null
        : null,
    [chartData, selectedSnapId]
  );

  const handleSelectSnapshot = useCallback(
    (snapId: string, scrollIntoTimeline = false) => {
      triggerHaptic("light");
      setSelectedSnapId((prev) => (prev === snapId ? null : snapId));
      if (scrollIntoTimeline) {
        setTimeout(() => {
          const el = timelineRefs.current[snapId];
          if (el) el.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }, 40);
      }
    },
    []
  );

  if (!isOpen || !unitId || !currentUnit) return null;

  const tierKey = getTier(currentUnit);
  const tierCfg = TIER_CONFIG[tierKey] || {
    badgeColor: "#71717a",
    label: tierKey,
  };
  const proxyUrl = getProxyImage(currentUnit.id, currentUnit.imageUrl);
  const latestSnap = rangeSummary.latestSnap;
  const statusCfg =
    GRID_STATUS_CFG[latestSnap?.status as keyof typeof GRID_STATUS_CFG] ||
    GRID_STATUS_CFG[currentUnit.status as keyof typeof GRID_STATUS_CFG] ||
    GRID_STATUS_CFG.stable;

  const currentConfig = METRIC_CONFIGS[activeMetric];
  const currentValFormatted =
    currentUnit.value === "owner" ||
    currentUnit.valueDisplay === "Owner's Choice" ||
    currentUnit.valueDisplay === "O/C"
      ? "Owner's Choice"
      : currentUnit.valueDisplay ||
        (typeof currentUnit.value === "number"
          ? currentUnit.value.toLocaleString()
          : "N/A");
  const currentRarityVal = latestSnap?.rarity ?? currentUnit.rarity ?? 0;
  const currentLiqVal = formatLiquidityLabel(
    latestSnap?.liquidity ?? currentUnit.liquidity
  );
  const ocSnapshotCount = filteredHistory.filter((s) =>
    isOwnerChoiceSnap(s)
  ).length;

  const latestChangeEvent = timeline[0] ?? null;

  const handleAddToVault = async () => {
    triggerHaptic("medium");
    if (!profile) {
      addToast("Sign in with Discord to save units to your Vault.", "warning", {
        action: { label: "Login", onClick: () => void loginWithDiscord() },
      });
      return;
    }
    if (isVaultPending) return;
    setIsVaultPending(true);
    try {
      await addOrUpdateUnit(profile.id, currentUnit.id, 1);
      addToast(`Added 1x ${currentUnit.name} to your Vault.`, "success", {
        dedupeKey: `history-vault-${currentUnit.id}`,
      });
    } catch (err) {
      logger.error(
        "ASTD-INV-012",
        `Failed to add ${currentUnit.name} to vault`,
        {
          scope: "HistoryModal",
          action: "handleAddToVault",
          error: err,
        }
      );
      addToast(`Could not save ${currentUnit.name} to your Vault.`, "error", {
        action: { label: "Retry", onClick: () => void handleAddToVault() },
      });
    } finally {
      setIsVaultPending(false);
    }
  };

  const handleToggleWishlist = async () => {
    triggerHaptic("medium");
    if (!profile) {
      addToast("Sign in with Discord to manage your Wishlist.", "warning", {
        action: { label: "Login", onClick: () => void loginWithDiscord() },
      });
      return;
    }
    if (isWishlistPending) return;
    const wasWishlisted = isWishlisted;
    setIsWishlistPending(true);
    try {
      await toggleWishlist(profile.id, currentUnit.id);
      addToast(
        wasWishlisted
          ? `Removed ${currentUnit.name} from Wishlist.`
          : `Added ${currentUnit.name} to Wishlist.`,
        "success",
        { dedupeKey: `history-wishlist-${currentUnit.id}` }
      );
    } catch (err) {
      logger.error("ASTD-INV-013", "Failed to toggle wishlist", {
        scope: "HistoryModal",
        action: "handleToggleWishlist",
        error: err,
      });
      addToast("Could not update Wishlist.", "error", {
        action: { label: "Retry", onClick: () => void handleToggleWishlist() },
      });
    } finally {
      setIsWishlistPending(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && unitId && currentUnit && (
        <motion.div
          key="history-modal-overlay"
          ref={dialogRef}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, pointerEvents: "auto" }}
          exit={{ opacity: 0, pointerEvents: "none" }}
          transition={{ duration: reducedMotion ? 0.01 : 0.12 }}
          className="fixed inset-0 z-[1000000] flex items-center justify-center p-0 sm:p-4 md:p-6 bg-black/80 select-none font-sans"
          role="dialog"
          aria-modal="true"
          aria-label={`${currentUnit.name} history`}
          aria-labelledby="history-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleModalClose();
          }}
        >
          <motion.div
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
            animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
            transition={{
              duration: reducedMotion ? 0.01 : 0.14,
              ease: [0.16, 1, 0.3, 1],
            }}
            style={{ willChange: "transform, opacity" }}
            className="relative w-full h-full sm:h-auto sm:max-w-[1040px] sm:max-h-[90dvh] flex flex-col"
          >
            {/* Outer Persona offset frame */}
            <div
              aria-hidden="true"
              className="hidden sm:block pointer-events-none absolute inset-0 translate-x-[6px] translate-y-[6px] bg-foreground/15 border border-foreground/30 p-panel"
            />

            {/* Modal Container */}
            <div className="relative bg-card border-0 sm:border-2 sm:border-foreground/30 rounded-none sm:p-panel w-full h-full sm:h-auto sm:max-h-[90dvh] flex flex-col overflow-hidden">
              <div
                aria-hidden="true"
                className="h-[2px] w-full bg-foreground shrink-0"
              />

              {/* Clean Header */}
              <header className="relative px-4 sm:px-6 py-4 shrink-0 overflow-hidden bg-background border-b-2 border-foreground/25">
                <div
                  aria-hidden="true"
                  className="pointer-events-none select-none hidden sm:block absolute -right-10 -top-14 opacity-[0.045] -rotate-12 text-foreground"
                >
                  <BrandLogo className="w-56 h-56" />
                </div>

                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start sm:items-center justify-between gap-3 min-w-0">
                    <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                      {/* Portrait */}
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic("light");
                          setIsImageLightboxOpen(true);
                        }}
                        title="View full image"
                        aria-label={`View full image for ${currentUnit.name}`}
                        className="group relative overflow-hidden bg-[#0b0c0e] flex items-center justify-center border-2 border-foreground/30 w-14 h-14 sm:w-[70px] sm:h-[70px] p-cut-sm shrink-0 cursor-pointer transition-transform hover:scale-[1.03] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground"
                      >
                        <div
                          className="absolute inset-0 flex items-center justify-center text-white font-black text-lg z-0"
                          style={getAvatarStyle(currentUnit.name)}
                        >
                          {getInitials(currentUnit.name)}
                        </div>
                        {proxyUrl && (
                          <img
                            src={proxyUrl}
                            alt={currentUnit.name}
                            className="absolute inset-0 w-full h-full object-cover z-10 transition-transform duration-200 group-hover:scale-110"
                            style={{ objectPosition: "center 15%" }}
                            onError={(e) => handleImageError(e, currentUnit.id)}
                          />
                        )}
                      </button>

                      {/* Name + Tier + Status */}
                      <div className="flex flex-col min-w-0 gap-1">
                        <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground flex-wrap">
                          <span className="text-foreground font-black">
                            Tier {tierKey}
                          </span>
                          {currentUnit.obtainability && (
                            <>
                              <span className="opacity-45">·</span>
                              <span
                                data-tooltip={
                                  currentUnit.obtainability === "UNOB"
                                    ? "Unobtainable (UNOB): Trading only."
                                    : "Obtainable (OBT): Can still be earned in-game."
                                }
                                data-tooltip-side="bottom"
                                className="cursor-help underline decoration-dotted underline-offset-2"
                              >
                                {currentUnit.obtainability}
                              </span>
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-2.5 flex-wrap">
                          <h2
                            id="history-modal-title"
                            className="text-foreground text-[20px] sm:text-[26px] font-black italic uppercase tracking-tight truncate leading-none"
                          >
                            {currentUnit.name}
                          </h2>
                          {statusCfg && (
                            <span
                              data-tooltip={statusCfg.label}
                              data-tooltip-sub={statusCfg.tip}
                              data-tooltip-side="bottom"
                              className="game-skew game-sheen text-[10px] font-bold font-mono tracking-wider uppercase px-2.5 py-0.5 rounded-[2px] border inline-flex items-center leading-none select-none shrink-0 cursor-help"
                              style={{
                                backgroundColor: statusCfg.bg,
                                color: "#ffffff",
                                borderColor: statusCfg.border,
                                boxShadow:
                                  "inset 0 1px 0 rgba(255,255,255,0.25)",
                              }}
                            >
                              <span className="game-unskew leading-none game-text-outline">
                                {statusCfg.label}
                              </span>
                            </span>
                          )}
                        </div>

                        {currentUnit.subtitle && (
                          <span className="text-[12px] font-medium text-muted-foreground truncate">
                            {currentUnit.subtitle}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Mobile Close */}
                    <button
                      type="button"
                      onClick={handleModalClose}
                      aria-label="Close"
                      className="sm:hidden game-diamond w-8 h-8 mt-1 mr-1 bg-[#b91c1c] hover:bg-[#dc2626] text-white border border-[#f87171]/60 flex items-center justify-center cursor-pointer transition-[transform,background-color] active:scale-95 shrink-0"
                    >
                      <svg
                        viewBox="0 0 16 16"
                        fill="none"
                        className="w-3.5 h-3.5 game-undiamond"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        aria-hidden="true"
                      >
                        <path d="M4 4L12 12M12 4L4 12" />
                      </svg>
                    </button>
                  </div>

                  {/* Essential Actions Only */}
                  <div
                    className="flex items-center gap-2 flex-wrap shrink-0"
                    aria-live="polite"
                  >
                    <AsyncButton
                      type="button"
                      size="sm"
                      preserveTransform
                      onClick={handleAddToVault}
                      isLoading={isVaultPending}
                      className="p-skew p-hard-press px-3.5 py-2 border border-foreground bg-foreground text-background hover:opacity-90 text-[10.5px] font-black font-mono uppercase tracking-wider tabular-nums cursor-pointer"
                    >
                      <span className="p-unskew flex items-center gap-1.5 leading-none">
                        {vaultQty > 0 && (
                          <span className="w-1.5 h-1.5 rotate-45 bg-emerald-500 shrink-0" />
                        )}
                        +Vault{vaultQty > 0 ? ` (${vaultQty})` : ""}
                      </span>
                    </AsyncButton>

                    <AsyncButton
                      type="button"
                      size="sm"
                      preserveTransform
                      variant={isWishlisted ? "default" : "outline"}
                      onClick={handleToggleWishlist}
                      isLoading={isWishlistPending}
                      aria-pressed={isWishlisted}
                      className={`p-skew p-hard-press px-3.5 py-2 border text-[10.5px] font-black font-mono uppercase tracking-wider cursor-pointer ${
                        isWishlisted
                          ? "border-foreground bg-popover text-foreground"
                          : "border-foreground/25 bg-card hover:bg-foreground hover:text-background hover:border-foreground text-foreground"
                      }`}
                    >
                      <span className="p-unskew flex items-center gap-1.5 leading-none">
                        <svg
                          className={`w-3.5 h-3.5 ${
                            isWishlisted ? "fill-current" : ""
                          }`}
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                        </svg>
                        <span>{isWishlisted ? "Saved" : "Wishlist"}</span>
                      </span>
                    </AsyncButton>

                    <button
                      type="button"
                      onClick={() => {
                        const targetName = currentUnit.name;
                        handleModalClose();
                        window.document.dispatchEvent(
                          new CustomEvent("navigate", {
                            detail: `trading-ads?q=${encodeURIComponent(targetName)}`,
                          })
                        );
                      }}
                      className="p-skew p-hard-press px-3 py-2 border border-foreground/25 bg-card hover:bg-foreground hover:text-background hover:border-foreground text-foreground text-[10.5px] font-black uppercase tracking-wider cursor-pointer flex items-center"
                    >
                      <span className="p-unskew block leading-none">
                        Find Ads
                      </span>
                    </button>

                    <button
                      ref={closeBtnRef}
                      type="button"
                      onClick={handleModalClose}
                      aria-label="Close"
                      className="hidden sm:inline-flex items-center justify-center w-8 h-8 ml-2 bg-[#b91c1c] hover:bg-[#dc2626] text-white border border-[#f87171]/60 active:scale-95 transition-[transform,background-color] shrink-0 cursor-pointer game-diamond"
                    >
                      <svg
                        viewBox="0 0 16 16"
                        fill="none"
                        className="w-4 h-4 game-undiamond"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        aria-hidden="true"
                      >
                        <path d="M4 4L12 12M12 4L4 12" />
                      </svg>
                    </button>
                  </div>
                </div>
              </header>

              {/* Main 2-Column Body with Clear Separation */}
              <div
                ref={scrollRef}
                className="flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar bg-card w-full"
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                <div className="flex flex-col lg:grid lg:grid-cols-[280px_1fr] w-full min-w-0 min-h-full">
                  <MarketStatsPanel
                    activeMetric={activeMetric}
                    setActiveMetric={setActiveMetric}
                    currentUnit={currentUnit}
                    currentValFormatted={currentValFormatted}
                    currentRarityVal={currentRarityVal}
                    currentLiqVal={currentLiqVal}
                    rangeSummary={rangeSummary}
                    latestChangeEvent={latestChangeEvent}
                  />

                  <div className="flex flex-col min-w-0 bg-card divide-y-2 divide-foreground/20">
                    <div className="p-4 sm:p-6">
                      <HistoricalChart
                        activeMetric={activeMetric}
                        setActiveMetric={setActiveMetric}
                        currentConfig={currentConfig}
                        filteredHistory={filteredHistory}
                        chartData={chartData}
                        plottableChartData={plottableChartData}
                        rangeSummary={rangeSummary}
                        ocSnapshotCount={ocSnapshotCount}
                        rangeFilter={rangeFilter}
                        setRangeFilter={setRangeFilter}
                        displayHistoryLength={displayHistory.length}
                        rangeCounts={rangeCounts}
                        selectedSnapId={selectedSnapId}
                        setSelectedSnapId={setSelectedSnapId}
                        selectedPoint={selectedPoint}
                        handleSelectSnapshot={handleSelectSnapshot}
                        RechartsLib={chartReady ? RechartsLib : null}
                        showChartSkeleton={showChartSkeleton}
                        error={error}
                      />
                    </div>

                    <div className="p-4 sm:p-6">
                      <AuditTimeline
                        filteredTimeline={filteredTimeline}
                        timelineFilter={timelineFilter}
                        setTimelineFilter={setTimelineFilter}
                        fieldFilterCounts={fieldFilterCounts}
                        totalTimelineCount={timeline.length}
                        rangeFilter={rangeFilter}
                        selectedSnapId={selectedSnapId}
                        handleSelectSnapshot={handleSelectSnapshot}
                        timelineRefs={timelineRefs}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>

          <UnitImageLightbox
            isOpen={isImageLightboxOpen}
            onClose={() => setIsImageLightboxOpen(false)}
            unitId={currentUnit.id}
            unitName={currentUnit.name}
            imageUrl={currentUnit.imageUrl}
            tierKey={tierKey}
            tierColor={tierCfg.badgeColor}
            status={currentUnit.status}
            valueLabel={currentValFormatted}
            obtainability={currentUnit.obtainability}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
