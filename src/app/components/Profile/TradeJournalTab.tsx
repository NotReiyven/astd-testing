// ================================================
// FILE: src/app/components/Profile/TradeJournalTab.tsx
// ================================================

import React, { useMemo, useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  GiScrollUnfurled,
  GiTrophy,
  GiCheckMark,
  GiCrossMark,
  GiScales,
  GiTrashCan,
  GiAbacus,
} from "react-icons/gi";
import { Search, Download, Copy, Check, Plus, ArrowUpRight } from "lucide-react";
import {
  useTradeStore,
  TradeJournalEntry,
} from "../../../store/useTradeStore";
import { useUnits } from "../../../context/UnitContext";
import { useToastStore } from "../../../store/useToastStore";
import { UnitAvatar } from "../shared/UnitAvatar";
import { BrandLogo } from "../shared/BrandLogo";
import { triggerHaptic, copyTextWithFallback } from "../../../data/helpers";
import { TradeCard } from "../../../types";
import { GRID_STATUS_CFG } from "../../../data";
import { usePrefersReducedMotion } from "../../../lib/motionTokens";

type Unit = ReturnType<typeof useUnits>["units"][number];
type UnitLookup = Map<string, Unit>;

const IconClose = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M18 6L6 18M6 6l12 12" />
  </svg>
);

type ResolvedOutcome = Exclude<TradeJournalEntry["outcome"], "pending">;
type OutcomeFilter = "all" | "pending" | ResolvedOutcome;
type SortMode = "newest" | "oldest" | "best" | "worst" | "drift";

const OUTCOME_CONFIG: Record<
  ResolvedOutcome,
  { label: string; dot: string; icon: React.ReactNode; activeClass: string }
> = {
  win: {
    label: "Win",
    dot: "bg-emerald-500",
    icon: <GiTrophy className="w-3 h-3" />,
    activeClass: "bg-emerald-600 text-white border-emerald-400",
  },
  fair: {
    label: "Fair",
    dot: "bg-amber-400",
    icon: <GiCheckMark className="w-3 h-3" />,
    activeClass: "bg-foreground text-background border-foreground",
  },
  loss: {
    label: "Loss",
    dot: "bg-[#dc2626]",
    icon: <GiCrossMark className="w-3 h-3" />,
    activeClass: "bg-[#b91c1c] text-white border-[#f87171]/60",
  },
};

const OUTCOME_ORDER: ResolvedOutcome[] = ["win", "fair", "loss"];

const STRATEGY_TAGS = [
  "Upgrade",
  "Downgrade",
  "Quick Flip",
  "Long Hold",
  "Loss Cut",
];

const SORT_OPTIONS: { value: SortMode; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "best", label: "Best logged net" },
  { value: "worst", label: "Worst logged net" },
  { value: "drift", label: "Best live drift" },
];

const STAT_CHAOS = [
  "md:-rotate-[0.8deg]",
  "md:rotate-[0.55deg]",
  "md:-rotate-[0.45deg]",
  "md:rotate-[0.85deg]",
];

const ENTRY_CHAOS = [
  "md:-rotate-[0.3deg]",
  "md:rotate-[0.28deg]",
  "md:-rotate-[0.18deg]",
];

function formatDelta(n: number) {
  return `${n > 0 ? "+" : ""}${n.toLocaleString()}`;
}

function deltaTextClass(n: number) {
  if (n > 0) return "text-emerald-500";
  if (n < 0) return "text-red-400";
  return "text-foreground";
}

function getLiveCardValue(card: TradeCard, unitLookup: UnitLookup): number {
  const master = unitLookup.get(card.id);
  if (master && typeof master.value === "number" && master.value > 0) {
    return master.value;
  }
  return card.value;
}

function computeLiveMetrics(entry: TradeJournalEntry, unitLookup: UnitLookup) {
  const giveLogged = entry.give.reduce((acc, c) => acc + c.value * c.qty, 0);
  const getLogged = entry.get.reduce((acc, c) => acc + c.value * c.qty, 0);
  const giveLive = entry.give.reduce(
    (acc, c) => acc + getLiveCardValue(c, unitLookup) * c.qty,
    0
  );
  const getLive = entry.get.reduce(
    (acc, c) => acc + getLiveCardValue(c, unitLookup) * c.qty,
    0
  );
  const liveDiff = getLive - giveLive;
  const drift = liveDiff - entry.valueDiff;
  return { giveLogged, getLogged, giveLive, getLive, liveDiff, drift };
}

function csvEscape(v: string | number) {
  const s = String(v);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function StatusTag({ status }: { status?: string }) {
  const cfg = status
    ? GRID_STATUS_CFG[status as keyof typeof GRID_STATUS_CFG]
    : null;
  if (!cfg) return null;
  return (
    <span
      className="game-skew game-sheen inline-flex items-center px-2 py-0.5 rounded-[2px] border text-[9px] font-black italic font-mono uppercase tracking-wider shrink-0 select-none text-white"
      style={{
        backgroundColor: cfg.bg,
        borderColor: cfg.border,
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.2)",
      }}
    >
      <span className="game-unskew leading-none game-text-outline">
        {cfg.label}
      </span>
    </span>
  );
}

function OutcomeStamp({ outcome }: { outcome: TradeJournalEntry["outcome"] }) {
  if (outcome === "pending") {
    return (
      <span className="p-skew inline-flex items-center px-2 py-0.5 bg-background border border-border-strong text-muted-foreground text-[9.5px] font-mono font-black uppercase tracking-wider shrink-0">
        <span className="p-unskew flex items-center gap-1.5 leading-none">
          <GiScales className="w-3 h-3" aria-hidden="true" />
          <span>Unrated</span>
        </span>
      </span>
    );
  }
  const cfg = OUTCOME_CONFIG[outcome];
  return (
    <span className="p-skew inline-flex items-center px-2 py-0.5 bg-card border border-border-strong text-foreground text-[9.5px] font-mono font-black uppercase tracking-wider shrink-0">
      <span className="p-unskew flex items-center gap-1.5 leading-none">
        <span className={`w-1.5 h-1.5 rotate-45 ${cfg.dot}`} />
        <span>{cfg.label}</span>
      </span>
    </span>
  );
}

function SummaryTile({
  index,
  label,
  hint,
  tiltClass = "",
  children,
}: {
  index: string;
  label: string;
  hint: React.ReactNode;
  tiltClass?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`relative p-cut-sm bg-card border border-border-strong px-3.5 py-3 flex flex-col gap-1 min-w-0 p-hard-shadow-sm overflow-hidden transition-[transform,border-color] duration-150 hover:rotate-0 hover:border-foreground ${tiltClass}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none select-none absolute -right-1 -bottom-3 font-mono text-[46px] font-black italic leading-none p-ghost-num opacity-25"
      >
        {index}
      </span>
      <span className="relative z-10 font-mono text-[9.5px] font-black uppercase tracking-[0.16em] text-muted-foreground truncate">
        {label}
      </span>
      <div className="relative z-10 text-[22px] sm:text-[24px] font-black italic font-mono tabular-nums text-foreground leading-none py-0.5">
        {children}
      </div>
      <div className="relative z-10 text-[10.5px] font-mono text-muted-foreground tabular-nums">
        {hint}
      </div>
    </div>
  );
}

/* Roster side used inside TradeDetailModal (no ugly colored top stripe!) */
function TradeSide({
  label,
  loggedTotal,
  liveTotal,
  cards,
  emptyText,
  unitLookup,
  isGiving,
}: {
  label: string;
  loggedTotal: number;
  liveTotal: number;
  cards: TradeCard[];
  emptyText: string;
  unitLookup: UnitLookup;
  isGiving?: boolean;
}) {
  const sideDiff = liveTotal - loggedTotal;
  return (
    <section className="flex flex-col p-cut-sm border border-border-strong bg-background/80 overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-background p-halftone border-b border-border-strong">
        <div className="flex items-center gap-2 min-w-0">
          <span
            aria-hidden="true"
            className={`w-1.5 h-1.5 rotate-45 shrink-0 ${
              isGiving ? "bg-[#FAA61A]" : "bg-foreground"
            }`}
          />
          <h3 className="text-[11px] font-black italic uppercase tracking-[0.14em] text-foreground truncate">
            {label}
          </h3>
        </div>
        <div className="flex items-baseline gap-2 shrink-0 font-mono tabular-nums">
          <span className="text-[13px] font-black text-foreground">
            {loggedTotal.toLocaleString()}
          </span>
          {sideDiff !== 0 && (
            <span
              className={`text-[10px] font-bold ${
                sideDiff > 0 ? "text-emerald-500" : "text-red-400"
              }`}
              title={`Current live total: ${liveTotal.toLocaleString()}`}
            >
              now {liveTotal.toLocaleString()}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2 p-3">
        {cards.length === 0 ? (
          <span className="text-[12px] font-mono text-muted-foreground italic text-center py-6">
            {emptyText}
          </span>
        ) : (
          cards.map((card, i) => {
            const master = unitLookup.get(card.id);
            const liveUnitVal = getLiveCardValue(card, unitLookup);
            const unitChanged = liveUnitVal !== card.value;

            return (
              <div
                key={`${card.id}-${i}`}
                className="flex items-center gap-3 bg-card border border-border-strong p-2.5 rounded-[2px] hover:border-foreground transition-colors"
              >
                <div className="w-11 h-11 rounded-[2px] bg-popover overflow-hidden shrink-0 relative border border-border-strong">
                  <UnitAvatar
                    unitId={card.id}
                    unitName={card.name}
                    imageUrl={master?.imageUrl}
                    fallbackClassName="absolute inset-0 flex items-center justify-center text-white text-[11px] z-0"
                    imageClassName="absolute inset-0 w-full h-full object-cover z-10"
                  />
                </div>
                <div className="flex flex-col min-w-0 flex-1 gap-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[13px] font-black italic uppercase text-foreground truncate leading-none">
                      {card.name}
                    </span>
                    {card.qty > 1 && (
                      <span className="p-skew px-1.5 py-0.5 bg-foreground text-background text-[9px] font-mono font-black shrink-0">
                        <span className="p-unskew block leading-none">
                          ×{card.qty}
                        </span>
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10.5px] font-mono text-muted-foreground tabular-nums">
                      {card.value.toLocaleString()} ea
                      {unitChanged && (
                        <span
                          className={
                            liveUnitVal > card.value
                              ? " text-emerald-500 font-bold"
                              : " text-red-400 font-bold"
                          }
                        >
                          {" "}
                          → {liveUnitVal.toLocaleString()}
                        </span>
                      )}
                    </span>
                    <StatusTag status={master?.status} />
                  </div>
                </div>
                <span className="text-[13px] font-mono font-black tabular-nums text-foreground shrink-0">
                  {(card.value * card.qty).toLocaleString()}
                </span>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}

/* Compact unit chips used on list cards */
function ChipList({
  label,
  isGiving,
  cards,
  emptyText,
  unitLookup,
}: {
  label: string;
  isGiving?: boolean;
  cards: TradeCard[];
  emptyText: string;
  unitLookup: UnitLookup;
}) {
  return (
    <div className="flex flex-col gap-2 px-3.5 py-3 min-w-0">
      <div className="flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className={`w-1.5 h-1.5 rotate-45 shrink-0 ${
            isGiving ? "bg-[#FAA61A]" : "bg-foreground"
          }`}
        />
        <span className="font-mono text-[9.5px] font-black uppercase tracking-[0.18em] text-muted-foreground">
          {label}
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {cards.length === 0 ? (
          <span className="text-[11.5px] font-mono text-muted-foreground italic">
            {emptyText}
          </span>
        ) : (
          cards.map((card, i) => (
            <div
              key={`${card.id}-${i}`}
              className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-[2px] border border-border-strong bg-background min-w-0 max-w-full"
            >
              <div className="w-6 h-6 rounded-[2px] bg-popover overflow-hidden shrink-0 relative border border-border">
                <UnitAvatar
                  unitId={card.id}
                  unitName={card.name}
                  imageUrl={unitLookup.get(card.id)?.imageUrl}
                  fallbackClassName="absolute inset-0 flex items-center justify-center text-white text-[8px] z-0"
                  imageClassName="absolute inset-0 w-full h-full object-cover z-10"
                />
              </div>
              {card.qty > 1 && (
                <span className="px-1 py-0.5 bg-foreground text-background text-[9px] font-mono font-black shrink-0 leading-none">
                  ×{card.qty}
                </span>
              )}
              <span className="text-[11.5px] font-bold uppercase tracking-tight text-foreground truncate">
                {card.name}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function TradeDetailModal({
  entry,
  isOpen,
  unitLookup,
  onClose,
  onSetOutcome,
  onDelete,
  onSaveDetails,
  onLoadInAnalyzer,
}: {
  entry: TradeJournalEntry | null;
  isOpen: boolean;
  unitLookup: UnitLookup;
  onClose: () => void;
  onSetOutcome: (id: string, outcome: ResolvedOutcome) => void;
  onDelete: (id: string) => void;
  onSaveDetails: (id: string, notes: string, strategy: string) => void;
  onLoadInAnalyzer: (entry: TradeJournalEntry) => void;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [localNotes, setLocalNotes] = useState("");
  const [localStrategy, setLocalStrategy] = useState("");

  const entryId = entry?.id ?? null;

  const handleClose = () => {
    if (entry) onSaveDetails(entry.id, localNotes, localStrategy);
    onClose();
  };

  const handleCloseRef = useRef(handleClose);
  handleCloseRef.current = handleClose;

  useEffect(() => {
    if (!isOpen || !entry) return;
    setLocalNotes(entry.notes || "");
    setLocalStrategy(entry.strategy || "");
    setConfirmDelete(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, entryId]);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const timer = setTimeout(() => {
      dialogRef.current?.focus();
    }, 30);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleCloseRef.current();
        return;
      }
      if (e.key === "Tab" && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [tabindex]:not([tabindex="-1"]), textarea, input'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;
        const outside = !dialogRef.current.contains(active);

        if (e.shiftKey) {
          if (active === first || active === dialogRef.current || outside) {
            e.preventDefault();
            last.focus();
          }
        } else if (active === last || outside) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      clearTimeout(timer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [isOpen]);

  return createPortal(
    <AnimatePresence>
      {isOpen && entry && (() => {
        const dateObj = new Date(entry.timestamp);
        const fullDate = dateObj.toLocaleDateString(undefined, {
          weekday: "short",
          month: "short",
          day: "numeric",
          year: "numeric",
        });
        const fullTime = dateObj.toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        });

        const {
          giveLogged,
          getLogged,
          giveLive,
          getLive,
          liveDiff,
          drift,
        } = computeLiveMetrics(entry, unitLookup);

        const totalValue = giveLogged + getLogged;
        const givePercent = totalValue > 0 ? (giveLogged / totalValue) * 100 : 50;
        const getPercent = totalValue > 0 ? (getLogged / totalValue) * 100 : 50;

        const toggleStrategy = (tag: string) => {
          setLocalStrategy((prev) => (prev === tag ? "" : tag));
        };

        return (
          <motion.div
            key="trade-detail-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="trade-detail-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, pointerEvents: "auto" }}
            exit={{ opacity: 0, pointerEvents: "none" }}
            transition={{ duration: reducedMotion ? 0.05 : 0.16 }}
            className="fixed inset-0 z-[1000000] flex items-end sm:items-center justify-center sm:p-5 bg-black/84 p-slash-bg font-sans select-none"
            onClick={(e) => {
              if (e.target === e.currentTarget) handleClose();
            }}
          >
            <motion.div
              initial={
                reducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: 18, scale: 0.965 }
              }
              animate={
                reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }
              }
              exit={
                reducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: 12, scale: 0.975 }
              }
              transition={
                reducedMotion
                  ? { duration: 0.08 }
                  : { duration: 0.24, ease: [0.16, 1, 0.3, 1] }
              }
              className="relative w-full max-w-[860px] max-h-[94dvh] sm:max-h-[92dvh] flex flex-col"
            >
              {/* Hard cutout offset backing frame */}
              <div
                aria-hidden="true"
                className="hidden sm:block pointer-events-none absolute inset-0 translate-x-[7px] translate-y-[7px] bg-foreground/15 border border-foreground/25 p-panel"
              />

              <div
                ref={dialogRef}
                tabIndex={-1}
                className="relative bg-card border-0 sm:border border-border-strong sm:p-panel w-full flex flex-col overflow-hidden max-h-[94dvh] sm:max-h-[92dvh] shadow-[0_32px_90px_-24px_rgba(0,0,0,0.92)] focus:outline-none"
              >
                <div
                  aria-hidden="true"
                  className="h-[2px] w-full bg-foreground shrink-0"
                />

                {/* Halftone Editorial Header */}
                <div className="relative px-4 sm:px-6 py-4 bg-background p-halftone border-b border-border-strong flex items-center justify-between gap-4 shrink-0 overflow-hidden">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none select-none hidden sm:block absolute -right-10 -top-12 opacity-[0.06] -rotate-12 text-foreground"
                  >
                    <BrandLogo className="w-48 h-48" />
                  </div>

                  <div className="relative z-10 flex flex-col min-w-0 gap-0.5">
                    <div className="flex items-center gap-2 font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                      <span className="w-1.5 h-1.5 rotate-45 bg-foreground shrink-0" />
                      <span>Trade Journal</span>
                      <span className="opacity-45">/</span>
                      <span className="tabular-nums truncate">
                        {fullDate} · {fullTime}
                      </span>
                    </div>
                    <h2
                      id="trade-detail-title"
                      className="text-xl sm:text-[24px] font-black italic uppercase tracking-tight text-foreground leading-none"
                    >
                      Trade Details
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={handleClose}
                    aria-label="Save and close details"
                    className="relative z-10 game-diamond w-8 h-8 mr-1 bg-[#b91c1c] hover:bg-[#dc2626] text-white border border-[#f87171]/60 flex items-center justify-center drop-shadow-[0_2px_5px_rgba(0,0,0,0.45)] cursor-pointer transition-[transform,background-color] active:scale-95 shrink-0"
                  >
                    <IconClose className="w-4 h-4 game-undiamond" />
                  </button>
                </div>

                {/* Scrollable Body */}
                <div className="p-4 sm:p-6 overflow-y-auto overflow-x-hidden custom-scrollbar flex flex-col gap-5 bg-card">
                  {/* Hero Net Value + Live Drift Stage */}
                  <div className="relative p-cut-sm bg-background/85 p-halftone border border-border-strong p-4 sm:p-5 flex flex-col items-center gap-4 text-center overflow-hidden">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none select-none hidden sm:block absolute left-2 -bottom-6 font-mono text-[84px] font-black italic leading-none p-ghost-num opacity-20"
                    >
                      NET
                    </span>

                    <div className="relative z-10 flex flex-wrap items-end justify-center gap-5 sm:gap-8">
                      <div className="flex flex-col items-center gap-0.5">
                        <span className="font-mono text-[9.5px] font-black uppercase tracking-[0.2em] text-muted-foreground">
                          Logged Net
                        </span>
                        <span
                          className={`text-[32px] sm:text-[38px] font-black italic font-mono tabular-nums leading-none ${deltaTextClass(
                            entry.valueDiff
                          )}`}
                        >
                          {formatDelta(entry.valueDiff)}
                        </span>
                      </div>

                      {drift !== 0 && (
                        <>
                          <span
                            aria-hidden="true"
                            className="hidden sm:block w-px h-10 bg-border-strong"
                          />
                          <div className="flex flex-col items-center gap-0.5">
                            <span className="font-mono text-[9.5px] font-black uppercase tracking-[0.2em] text-muted-foreground">
                              Live Now
                            </span>
                            <span
                              className={`text-[24px] sm:text-[28px] font-black italic font-mono tabular-nums leading-none ${deltaTextClass(
                                liveDiff
                              )}`}
                            >
                              {formatDelta(liveDiff)}
                            </span>
                            <span
                              className={`font-mono text-[10px] font-bold tabular-nums ${
                                drift > 0 ? "text-emerald-500" : "text-red-400"
                              }`}
                            >
                              {drift > 0 ? "▲" : "▼"} {formatDelta(drift)} since
                              logged
                            </span>
                          </div>
                        </>
                      )}
                    </div>

                    {/* Sleek balance track */}
                    <div className="relative z-10 w-full max-w-md flex flex-col gap-1.5">
                      <div
                        className="w-full h-2 overflow-hidden flex bg-border"
                        role="img"
                        aria-label={`You gave ${giveLogged.toLocaleString()} and got ${getLogged.toLocaleString()}`}
                      >
                        <div
                          className="bg-[#FAA61A] h-full"
                          style={{ width: `${givePercent}%` }}
                        />
                        <div
                          className="bg-foreground h-full"
                          style={{ width: `${getPercent}%` }}
                        />
                      </div>
                      <div className="flex justify-between font-mono text-[10.5px] font-black uppercase tabular-nums">
                        <span className="text-[#FAA61A]">
                          Gave {giveLogged.toLocaleString()}
                        </span>
                        <span className="text-foreground">
                          Got {getLogged.toLocaleString()}
                        </span>
                      </div>
                    </div>

                    {/* Rating Command Strip */}
                    <div className="relative z-10 flex flex-col items-center gap-2">
                      <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                        {entry.outcome === "pending"
                          ? "Rate This Trade"
                          : "Recorded Rating"}
                      </span>
                      <div
                        className="flex items-center gap-2 px-1"
                        role="group"
                        aria-label="Update trade outcome"
                      >
                        {OUTCOME_ORDER.map((outcome) => {
                          const cfg = OUTCOME_CONFIG[outcome];
                          const isSelected = entry.outcome === outcome;
                          return (
                            <button
                              key={outcome}
                              type="button"
                              onClick={() => onSetOutcome(entry.id, outcome)}
                              aria-pressed={isSelected}
                              className={`p-skew p-hard-press px-4 py-2 text-[11px] font-black uppercase tracking-wider border cursor-pointer ${
                                isSelected
                                  ? `${cfg.activeClass} p-hard-shadow-sm`
                                  : "bg-card text-muted-foreground border-border-strong hover:text-foreground hover:border-foreground"
                              }`}
                            >
                              <span className="p-unskew flex items-center gap-1.5 leading-none">
                                {cfg.icon}
                                <span>{cfg.label}</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Two-Side Trade Breakdown */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <TradeSide
                      label="You Gave"
                      isGiving
                      loggedTotal={giveLogged}
                      liveTotal={giveLive}
                      cards={entry.give}
                      emptyText="Nothing given."
                      unitLookup={unitLookup}
                    />
                    <TradeSide
                      label="You Got"
                      loggedTotal={getLogged}
                      liveTotal={getLive}
                      cards={entry.get}
                      emptyText="Nothing received."
                      unitLookup={unitLookup}
                    />
                  </div>

                  {/* Strategy & Notes */}
                  <div className="flex flex-col gap-4 p-4 p-cut-sm border border-border-strong bg-background/70">
                    <div className="flex flex-col gap-2">
                      <span className="font-mono text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">
                        Strategy Tag
                      </span>
                      <div className="flex flex-wrap gap-2 px-0.5">
                        {STRATEGY_TAGS.map((tag) => {
                          const isActive = localStrategy === tag;
                          return (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => toggleStrategy(tag)}
                              aria-pressed={isActive}
                              className={`p-skew p-hard-press px-3 py-1.5 text-[10.5px] font-black uppercase tracking-wider cursor-pointer border ${
                                isActive
                                  ? "bg-foreground text-background border-foreground p-hard-shadow-sm"
                                  : "bg-card text-muted-foreground border-border-strong hover:text-foreground hover:border-foreground"
                              }`}
                            >
                              <span className="p-unskew block leading-none">
                                {tag}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="trade-notes"
                        className="font-mono text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground"
                      >
                        Trade Notes
                      </label>
                      <textarea
                        id="trade-notes"
                        value={localNotes}
                        onChange={(e) => setLocalNotes(e.target.value)}
                        placeholder="Why did you make this trade? (e.g., needed for set, catching rising hype, fast flip...)"
                        className="w-full bg-card border border-border-strong rounded-[2px] p-3 text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-foreground resize-none h-24"
                      />
                    </div>
                  </div>
                </div>

                {/* Modal Footer */}
                <div className="px-4 sm:px-6 py-3 border-t border-border-strong bg-background flex flex-wrap items-center justify-between gap-3 shrink-0">
                  {confirmDelete ? (
                    <div className="flex items-center gap-2 flex-wrap px-0.5">
                      <span className="font-mono text-[11px] text-red-400 font-black uppercase">
                        Delete permanently?
                      </span>
                      <button
                        type="button"
                        onClick={() => onDelete(entry.id)}
                        className="p-skew px-3 py-1.5 bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 text-white text-[10.5px] font-black uppercase cursor-pointer"
                      >
                        <span className="p-unskew block leading-none">
                          Delete
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="p-skew px-3 py-1.5 bg-card border border-border-strong text-foreground text-[10.5px] font-black uppercase cursor-pointer"
                      >
                        <span className="p-unskew block leading-none">
                          Cancel
                        </span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 px-0.5">
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(true)}
                        className="p-skew p-hard-press flex items-center px-3 py-1.5 border border-transparent hover:border-[#b91c1c]/60 hover:bg-[#b91c1c]/15 text-red-400 text-[10.5px] font-black uppercase tracking-wider cursor-pointer"
                      >
                        <span className="p-unskew flex items-center gap-1.5 leading-none">
                          <GiTrashCan className="w-3.5 h-3.5" />
                          Delete
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onSaveDetails(entry.id, localNotes, localStrategy);
                          onLoadInAnalyzer(entry);
                          onClose();
                        }}
                        className="p-skew p-hard-press px-3 py-1.5 bg-card hover:bg-popover border border-border-strong hover:border-foreground text-foreground text-[10.5px] font-black uppercase tracking-wider cursor-pointer"
                      >
                        <span className="p-unskew flex items-center gap-1.5 leading-none">
                          <GiAbacus className="w-3.5 h-3.5" />
                          Load in Analyzer
                        </span>
                      </button>
                    </div>
                  )}

                  <div className="px-0.5">
                    <button
                      type="button"
                      onClick={handleClose}
                      className="p-skew p-hard-press px-5 py-2 bg-foreground text-background border border-foreground text-[11px] font-black uppercase tracking-wider cursor-pointer p-hard-shadow-sm"
                    >
                      <span className="p-unskew block leading-none">
                        Save & Close
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        );
      })()}
    </AnimatePresence>,
    document.body
  );
}

export function TradeJournalTab() {
  const journal = useTradeStore((s) => s.tradeJournal);
  const giveItems = useTradeStore((s) => s.giveItems);
  const getItems = useTradeStore((s) => s.getItems);
  const logTrade = useTradeStore((s) => s.logTrade);
  const overwrite = useTradeStore((s) => s.overwrite);
  const updateJournalOutcome = useTradeStore((s) => s.updateJournalOutcome);
  const deleteJournalEntry = useTradeStore((s) => s.deleteJournalEntry);
  const updateJournalEntry = useTradeStore((s) => s.updateJournalEntry);
  const { units: ALL_UNITS } = useUnits();
  const addToast = useToastStore((s) => s.addToast);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<OutcomeFilter>("all");
  const [strategyFilter, setStrategyFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sort, setSort] = useState<SortMode>("newest");
  const [copiedSummary, setCopiedSummary] = useState(false);

  const unitLookup = useMemo<UnitLookup>(
    () => new Map(ALL_UNITS.map((u) => [u.id, u])),
    [ALL_UNITS]
  );

  const selectedEntry = useMemo(
    () => journal.find((t) => t.id === selectedId) ?? null,
    [journal, selectedId]
  );

  const hasAnalyzerUnits = giveItems.length > 0 || getItems.length > 0;

  const stats = useMemo(() => {
    const totalLogged = journal.length;
    const decided = journal.filter((t) => t.outcome !== "pending");
    const wins = decided.filter((t) => t.outcome === "win").length;
    const losses = decided.filter((t) => t.outcome === "loss").length;
    const fairs = decided.filter((t) => t.outcome === "fair").length;
    const pending = totalLogged - decided.length;
    const winRate =
      decided.length > 0 ? Math.round((wins / decided.length) * 100) : null;
    const totalNet = journal.reduce((sum, entry) => sum + entry.valueDiff, 0);
    const totalLiveDrift = journal.reduce(
      (sum, entry) => sum + computeLiveMetrics(entry, unitLookup).drift,
      0
    );

    // Current streak (newest rated trade backwards)
    const sortedDecided = [...decided].sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
    let streakType: ResolvedOutcome | null = null;
    let streakCount = 0;
    for (const t of sortedDecided) {
      if (!streakType) {
        streakType = t.outcome as ResolvedOutcome;
        streakCount = 1;
      } else if (t.outcome === streakType) {
        streakCount++;
      } else {
        break;
      }
    }

    // Strategy performance breakdown
    const stratMap = new Map<
      string,
      { count: number; wins: number; rated: number; totalNet: number }
    >();
    for (const t of journal) {
      if (!t.strategy) continue;
      const cur = stratMap.get(t.strategy) || {
        count: 0,
        wins: 0,
        rated: 0,
        totalNet: 0,
      };
      cur.count += 1;
      cur.totalNet += t.valueDiff;
      if (t.outcome !== "pending") {
        cur.rated += 1;
        if (t.outcome === "win") cur.wins += 1;
      }
      stratMap.set(t.strategy, cur);
    }
    const strategyBreakdown = Array.from(stratMap.entries())
      .map(([tag, s]) => ({
        tag,
        ...s,
        avgNet: Math.round(s.totalNet / (s.count || 1)),
        winRate: s.rated > 0 ? Math.round((s.wins / s.rated) * 100) : null,
      }))
      .sort((a, b) => b.count - a.count);

    return {
      totalLogged,
      decidedCount: decided.length,
      pending,
      wins,
      losses,
      fairs,
      winRate,
      totalNet,
      totalLiveDrift,
      streakType,
      streakCount,
      strategyBreakdown,
    };
  }, [journal, unitLookup]);

  const visibleEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = journal.filter((t) => {
      if (filter !== "all" && t.outcome !== filter) return false;
      if (strategyFilter !== "all" && t.strategy !== strategyFilter)
        return false;
      if (q) {
        const hay = [
          ...t.give.map((c) => c.name),
          ...t.get.map((c) => c.name),
          t.notes || "",
          t.strategy || "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const time = (t: TradeJournalEntry) => new Date(t.timestamp).getTime();
    const sorted = [...filtered];
    switch (sort) {
      case "oldest":
        sorted.sort((a, b) => time(a) - time(b));
        break;
      case "best":
        sorted.sort((a, b) => b.valueDiff - a.valueDiff);
        break;
      case "worst":
        sorted.sort((a, b) => a.valueDiff - b.valueDiff);
        break;
      case "drift":
        sorted.sort(
          (a, b) =>
            computeLiveMetrics(b, unitLookup).drift -
            computeLiveMetrics(a, unitLookup).drift
        );
        break;
      default:
        sorted.sort((a, b) => time(b) - time(a));
    }
    return sorted;
  }, [journal, filter, strategyFilter, searchQuery, sort, unitLookup]);

  const handleSetOutcome = (id: string, outcome: ResolvedOutcome) => {
    triggerHaptic("medium");
    updateJournalOutcome(id, outcome);
  };

  const handleDelete = (id: string) => {
    triggerHaptic("heavy");
    deleteJournalEntry(id);
    setSelectedId(null);
    addToast("Removed trade entry.", "info");
  };

  const handleSaveDetails = (id: string, notes: string, strategy: string) => {
    updateJournalEntry(id, { notes, strategy });
  };

  const handleLogCurrentAnalyzer = () => {
    if (!hasAnalyzerUnits) {
      window.document.dispatchEvent(
        new CustomEvent("navigate", { detail: "value-list" })
      );
      window.dispatchEvent(new Event("open-analyzer"));
      return;
    }
    const giveTotal = giveItems.reduce(
      (sum, c) => sum + getLiveCardValue(c, unitLookup) * c.qty,
      0
    );
    const getTotal = getItems.reduce(
      (sum, c) => sum + getLiveCardValue(c, unitLookup) * c.qty,
      0
    );
    const id = logTrade(getTotal - giveTotal);
    if (id) {
      triggerHaptic("success");
      addToast("Logged current Analyzer trade.", "success");
    }
  };

  const handleLoadInAnalyzer = (entry: TradeJournalEntry) => {
    triggerHaptic("light");
    overwrite(
      entry.give.map((c) => ({ ...c })),
      entry.get.map((c) => ({ ...c }))
    );
    window.dispatchEvent(new Event("open-analyzer"));
    addToast("Loaded trade into Analyzer.", "success");
  };

  const handleCopySummary = async () => {
    triggerHaptic("light");
    const lines = [
      `ASTD Trade Journal Summary`,
      `Logged: ${stats.totalLogged} (${stats.wins}W / ${stats.fairs}F / ${stats.losses}L${
        stats.winRate !== null ? ` · ${stats.winRate}% win rate` : ""
      })`,
      `Total Logged Net: ${formatDelta(stats.totalNet)}`,
      ...(stats.totalLiveDrift !== 0
        ? [`Live Market Drift: ${formatDelta(stats.totalLiveDrift)}`]
        : []),
      ...(stats.streakType
        ? [
            `Current Streak: ${stats.streakCount} ${stats.streakType.toUpperCase()}`,
          ]
        : []),
    ];
    const ok = await copyTextWithFallback(lines.join("\n"));
    if (ok) {
      setCopiedSummary(true);
      addToast("Copied journal summary.", "success");
      setTimeout(() => setCopiedSummary(false), 1800);
    }
  };

  const handleExportCsv = () => {
    triggerHaptic("light");
    const header = [
      "Date",
      "Outcome",
      "Strategy",
      "You Gave",
      "You Got",
      "Logged Net",
      "Live Net",
      "Live Drift",
      "Notes",
    ];
    const rows = journal.map((t) => {
      const m = computeLiveMetrics(t, unitLookup);
      return [
        t.timestamp,
        t.outcome,
        t.strategy || "",
        t.give.map((c) => `${c.qty}x ${c.name}`).join(" + "),
        t.get.map((c) => `${c.qty}x ${c.name}`).join(" + "),
        t.valueDiff,
        m.liveDiff,
        m.drift,
        t.notes || "",
      ]
        .map(csvEscape)
        .join(",");
    });
    const csv = [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `astd-trade-journal-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    addToast("Exported journal CSV.", "success");
  };

  if (stats.totalLogged === 0) {
    return (
      <div className="relative flex flex-col items-center justify-center text-center gap-4 p-cut-sm sm:p-panel border border-border-strong bg-card p-halftone py-14 px-6 overflow-hidden p-hard-shadow-sm">
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute -right-10 -bottom-10 opacity-[0.05] -rotate-12 text-foreground"
        >
          <BrandLogo className="w-52 h-52" />
        </div>
        <div className="relative z-10 p-skew w-12 h-12 bg-background border border-border-strong flex items-center justify-center text-foreground">
          <GiScrollUnfurled className="w-6 h-6 p-unskew" aria-hidden="true" />
        </div>
        <div className="relative z-10 max-w-sm flex flex-col items-center gap-2">
          <h3 className="text-[18px] font-black italic uppercase tracking-tight text-foreground">
            No Trades Logged Yet
          </h3>
          <p className="text-[13px] text-muted-foreground leading-relaxed">
            Build a trade in the Analyzer and log it here to track win rate,
            live profit drift, and which strategies actually pay off.
          </p>
          <div className="px-1 mt-2">
            <button
              type="button"
              onClick={handleLogCurrentAnalyzer}
              className="p-skew p-hard-press px-5 py-2.5 bg-foreground text-background border border-foreground text-[11.5px] font-black uppercase tracking-wider p-hard-shadow-sm cursor-pointer"
            >
              <span className="p-unskew flex items-center gap-1.5 leading-none">
                {hasAnalyzerUnits ? (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    Log Current Trade
                  </>
                ) : (
                  <>
                    <GiAbacus className="w-3.5 h-3.5" />
                    Open Analyzer
                  </>
                )}
              </span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const filterChips: { value: OutcomeFilter; label: string; count: number }[] =
    [
      { value: "all", label: "All", count: stats.totalLogged },
      { value: "pending", label: "Unrated", count: stats.pending },
      { value: "win", label: "Win", count: stats.wins },
      { value: "fair", label: "Fair", count: stats.fairs },
      { value: "loss", label: "Loss", count: stats.losses },
    ];

  const wflTotal = stats.decidedCount || 1;
  const hasActiveFilters =
    filter !== "all" || strategyFilter !== "all" || searchQuery.trim() !== "";

  return (
    <>
      <div className="flex flex-col gap-5">
        {/* Persona Summary KPI Strip */}
        <div
          role="group"
          aria-label="Trade journal summary"
          className="grid grid-cols-2 md:grid-cols-4 gap-3 px-0.5"
        >
          <SummaryTile
            index="01"
            label="Logged"
            tiltClass={STAT_CHAOS[0]}
            hint={
              stats.pending > 0
                ? `${stats.pending} awaiting rating`
                : "All rated"
            }
          >
            {stats.totalLogged}
          </SummaryTile>

          <SummaryTile
            index="02"
            label="Win Rate"
            tiltClass={STAT_CHAOS[1]}
            hint={
              stats.streakType ? (
                <span>
                  Streak:{" "}
                  <strong
                    className={
                      stats.streakType === "win"
                        ? "text-emerald-500"
                        : stats.streakType === "loss"
                        ? "text-red-400"
                        : "text-foreground"
                    }
                  >
                    {stats.streakCount}
                    {stats.streakType[0].toUpperCase()}
                  </strong>
                </span>
              ) : (
                "Rate trades to track"
              )
            }
          >
            {stats.winRate === null ? (
              <span className="text-muted-foreground">--</span>
            ) : (
              <span className="text-emerald-500">{stats.winRate}%</span>
            )}
          </SummaryTile>

          <SummaryTile
            index="03"
            label="W / F / L"
            tiltClass={STAT_CHAOS[2]}
            hint={
              <span
                className="flex h-1.5 w-full overflow-hidden bg-border mt-1"
                role="img"
                aria-label={`${stats.wins} wins, ${stats.fairs} fair, ${stats.losses} losses`}
              >
                <span
                  className="bg-emerald-500 h-full"
                  style={{ width: `${(stats.wins / wflTotal) * 100}%` }}
                />
                <span
                  className="bg-amber-400 h-full"
                  style={{ width: `${(stats.fairs / wflTotal) * 100}%` }}
                />
                <span
                  className="bg-[#dc2626] h-full"
                  style={{ width: `${(stats.losses / wflTotal) * 100}%` }}
                />
              </span>
            }
          >
            <span className="text-[20px] sm:text-[22px]">
              <span className="text-emerald-500">{stats.wins}</span>
              <span className="text-muted-foreground mx-0.5">/</span>
              <span className="text-amber-400">{stats.fairs}</span>
              <span className="text-muted-foreground mx-0.5">/</span>
              <span className="text-red-400">{stats.losses}</span>
            </span>
          </SummaryTile>

          <SummaryTile
            index="04"
            label="Total Net"
            tiltClass={STAT_CHAOS[3]}
            hint={
              stats.totalLiveDrift !== 0 ? (
                <span
                  className={
                    stats.totalLiveDrift > 0
                      ? "text-emerald-500 font-bold"
                      : "text-red-400 font-bold"
                  }
                >
                  Live {stats.totalLiveDrift > 0 ? "▲" : "▼"}{" "}
                  {formatDelta(stats.totalLiveDrift)}
                </span>
              ) : (
                "No market drift yet"
              )
            }
          >
            <span className={`text-[19px] sm:text-[21px] ${deltaTextClass(stats.totalNet)}`}>
              {formatDelta(stats.totalNet)}
            </span>
          </SummaryTile>
        </div>

        {/* Strategy Performance Strip (appears once tags are used) */}
        {stats.strategyBreakdown.length > 0 && (
          <div className="p-cut-sm border border-border-strong bg-background/70 p-halftone px-3.5 py-2.5 flex flex-wrap items-center gap-2">
            <span className="font-mono text-[9.5px] font-black uppercase tracking-[0.2em] text-muted-foreground mr-1">
              Strategies
            </span>
            <button
              type="button"
              onClick={() => setStrategyFilter("all")}
              className={`p-skew px-2 py-0.5 text-[10px] font-black uppercase border cursor-pointer ${
                strategyFilter === "all"
                  ? "bg-foreground text-background border-foreground"
                  : "bg-card text-muted-foreground border-border-strong hover:text-foreground"
              }`}
            >
              <span className="p-unskew block leading-none">All</span>
            </button>
            {stats.strategyBreakdown.map((s) => {
              const active = strategyFilter === s.tag;
              return (
                <button
                  key={s.tag}
                  type="button"
                  onClick={() =>
                    setStrategyFilter((prev) => (prev === s.tag ? "all" : s.tag))
                  }
                  className={`p-skew px-2.5 py-0.5 text-[10px] font-black uppercase border cursor-pointer transition-colors ${
                    active
                      ? "bg-foreground text-background border-foreground"
                      : "bg-card text-foreground border-border-strong hover:border-foreground"
                  }`}
                >
                  <span className="p-unskew flex items-center gap-1.5 leading-none tabular-nums">
                    <span>{s.tag}</span>
                    <span
                      className={`font-mono text-[9px] ${
                        active ? "text-background/70" : "text-muted-foreground"
                      }`}
                    >
                      {s.count}
                      {s.winRate !== null ? ` · ${s.winRate}%W` : ""}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Command Toolbar: Filters, Search, Sort, Export, Quick-Log */}
        <div className="flex flex-col gap-3 p-cut-sm border border-border-strong bg-card p-3 sm:p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5 px-0.5">
            {/* Sliding Outcome Command Bar */}
            <div
              role="group"
              aria-label="Filter trades by outcome"
              className="flex flex-wrap gap-1.5"
            >
              {filterChips.map((chip) => {
                const isActive = filter === chip.value;
                const isEmpty = chip.count === 0 && chip.value !== "all";
                return (
                  <button
                    key={chip.value}
                    type="button"
                    onClick={() => setFilter(chip.value)}
                    aria-pressed={isActive}
                    disabled={isEmpty && !isActive}
                    className={`relative p-skew px-3 py-1.5 border text-[10.5px] font-black uppercase tracking-wider transition-colors focus-visible:outline-none ${
                      isActive
                        ? "text-background border-foreground cursor-pointer"
                        : isEmpty
                        ? "bg-background text-muted-foreground border-border opacity-40 cursor-not-allowed"
                        : "bg-background text-muted-foreground border-border-strong hover:text-foreground hover:border-foreground cursor-pointer"
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="journal-outcome-plate"
                        transition={{
                          type: "spring",
                          stiffness: 520,
                          damping: 38,
                        }}
                        className="absolute inset-0 bg-foreground"
                      />
                    )}
                    <span className="p-unskew relative z-10 flex items-center gap-1.5 leading-none tabular-nums">
                      <span>{chip.label}</span>
                      <span
                        className={`font-mono text-[9.5px] ${
                          isActive ? "text-background/70" : "text-foreground/75"
                        }`}
                      >
                        {chip.count}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Utility Actions */}
            <div className="flex items-center gap-1.5 flex-wrap px-0.5">
              <button
                type="button"
                onClick={handleLogCurrentAnalyzer}
                className="p-skew p-hard-press px-3 py-1.5 bg-foreground text-background border border-foreground text-[10px] font-black uppercase tracking-wider cursor-pointer p-hard-shadow-sm"
                title={
                  hasAnalyzerUnits
                    ? "Log the trade currently loaded in the Analyzer"
                    : "Open the Analyzer to build a trade"
                }
              >
                <span className="p-unskew flex items-center gap-1 leading-none">
                  <Plus className="w-3 h-3" />
                  <span>{hasAnalyzerUnits ? "Log Current" : "Analyzer"}</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopySummary()}
                className="p-skew p-hard-press px-2.5 py-1.5 bg-background hover:bg-popover border border-border-strong hover:border-foreground text-foreground text-[10px] font-black uppercase tracking-wider cursor-pointer"
                title="Copy performance summary"
              >
                <span className="p-unskew flex items-center gap-1 leading-none">
                  {copiedSummary ? (
                    <Check className="w-3 h-3 text-emerald-500" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span className="hidden sm:inline">
                    {copiedSummary ? "Copied" : "Copy"}
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={handleExportCsv}
                className="p-skew p-hard-press px-2.5 py-1.5 bg-background hover:bg-popover border border-border-strong hover:border-foreground text-foreground text-[10px] font-black uppercase tracking-wider cursor-pointer"
                title="Export journal as CSV"
              >
                <span className="p-unskew flex items-center gap-1 leading-none">
                  <Download className="w-3 h-3" />
                  <span className="hidden sm:inline">CSV</span>
                </span>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-2 border-t border-border">
            <div className="relative flex-1 min-w-0">
              <Search
                aria-hidden="true"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search units, notes, or strategy..."
                aria-label="Search journal entries"
                className="w-full h-8 bg-background border border-border-strong rounded-[2px] pl-8 pr-3 font-mono text-[11.5px] text-foreground placeholder:text-muted-foreground outline-none focus:border-foreground"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <label
                htmlFor="journal-sort"
                className="font-mono text-[9.5px] font-black uppercase tracking-widest text-muted-foreground"
              >
                Sort
              </label>
              <select
                id="journal-sort"
                value={sort}
                onChange={(e) => setSort(e.target.value as SortMode)}
                className="h-8 bg-background border border-border-strong rounded-[2px] px-2.5 font-mono text-[11px] font-bold text-foreground focus:outline-none focus:border-foreground cursor-pointer"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Trade List */}
        {visibleEntries.length === 0 ? (
          <div className="flex flex-col items-center gap-3 text-center p-cut-sm border border-dashed border-border-strong bg-card py-10 px-6">
            <p className="font-mono text-[12px] text-muted-foreground">
              No logged trades match your current filters.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setFilter("all");
                  setStrategyFilter("all");
                  setSearchQuery("");
                }}
                className="p-skew p-hard-press px-4 py-1.5 bg-foreground text-background border border-foreground text-[10.5px] font-black uppercase cursor-pointer"
              >
                <span className="p-unskew block leading-none">
                  Reset Filters
                </span>
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3.5 px-0.5">
            {visibleEntries.map((entry, idx) => {
              const dateObj = new Date(entry.timestamp);
              const dateLabel = dateObj.toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
                year: "numeric",
              });
              const timeLabel = dateObj.toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              });
              const isPending = entry.outcome === "pending";
              const { liveDiff, drift } = computeLiveMetrics(entry, unitLookup);
              const tilt = ENTRY_CHAOS[idx % ENTRY_CHAOS.length];

              return (
                <article
                  key={entry.id}
                  className={`p-cut-sm border border-border-strong bg-card overflow-hidden p-hard-shadow-sm transition-[transform,border-color] duration-150 hover:rotate-0 hover:border-foreground ${tilt}`}
                >
                  <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3.5 py-2.5 bg-background p-halftone border-b border-border-strong">
                    <div className="flex items-center gap-2 min-w-0 flex-wrap">
                      <span className="font-mono text-[12px] font-black italic text-muted-foreground tabular-nums">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <OutcomeStamp outcome={entry.outcome} />
                      <span className="text-[11px] font-mono text-muted-foreground tabular-nums whitespace-nowrap">
                        {dateLabel} · {timeLabel}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                      {drift !== 0 && (
                        <span
                          className={`text-[10px] font-black px-1.5 py-0.5 bg-card border border-border-strong ${
                            drift > 0 ? "text-emerald-500" : "text-red-400"
                          }`}
                          title={`Live value right now: ${formatDelta(liveDiff)}`}
                        >
                          Live {drift > 0 ? "▲" : "▼"} {formatDelta(drift)}
                        </span>
                      )}
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-[9.5px] font-bold uppercase tracking-wider text-muted-foreground">
                          Net
                        </span>
                        <span
                          className={`text-[15.5px] font-black italic ${deltaTextClass(
                            entry.valueDiff
                          )}`}
                        >
                          {formatDelta(entry.valueDiff)}
                        </span>
                      </div>
                    </div>
                  </header>

                  <div className="grid grid-cols-1 md:grid-cols-2 items-stretch divide-y md:divide-y-0 md:divide-x divide-border">
                    <ChipList
                      label="You Gave"
                      isGiving
                      cards={entry.give}
                      emptyText="Nothing given"
                      unitLookup={unitLookup}
                    />
                    <ChipList
                      label="You Got"
                      cards={entry.get}
                      emptyText="Nothing received"
                      unitLookup={unitLookup}
                    />
                  </div>

                  <footer className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 border-t border-border-strong bg-background/70">
                    <div className="flex items-center gap-2 flex-wrap px-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic("light");
                          setSelectedId(entry.id);
                        }}
                        className="p-skew p-hard-press px-3 py-1 bg-card hover:bg-foreground hover:text-background border border-border-strong hover:border-foreground text-[10.5px] font-black uppercase tracking-wider text-foreground cursor-pointer"
                      >
                        <span className="p-unskew flex items-center gap-1 leading-none">
                          <span>Details</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleLoadInAnalyzer(entry)}
                        className="p-skew p-hard-press px-2.5 py-1 bg-card hover:bg-popover border border-border-strong hover:border-foreground text-[10px] font-black uppercase tracking-wider text-muted-foreground hover:text-foreground cursor-pointer"
                        title="Load this trade back into the Analyzer"
                      >
                        <span className="p-unskew flex items-center gap-1 leading-none">
                          <GiAbacus className="w-3 h-3" />
                          <span>Re-run</span>
                        </span>
                      </button>

                      {entry.strategy && (
                        <span className="p-skew px-2 py-0.5 bg-popover border border-border-strong text-[9.5px] font-mono font-black uppercase text-foreground">
                          <span className="p-unskew block leading-none">
                            {entry.strategy}
                          </span>
                        </span>
                      )}

                      {entry.notes && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold uppercase text-muted-foreground">
                          <GiScrollUnfurled
                            className="w-3 h-3"
                            aria-hidden="true"
                          />
                          Note
                        </span>
                      )}
                    </div>

                    {isPending && (
                      <div
                        className="flex items-center gap-1.5 px-0.5"
                        role="group"
                        aria-label="Rate this trade"
                      >
                        <span className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-muted-foreground mr-0.5">
                          Rate
                        </span>
                        {OUTCOME_ORDER.map((outcome) => {
                          const cfg = OUTCOME_CONFIG[outcome];
                          return (
                            <button
                              key={outcome}
                              type="button"
                              onClick={() =>
                                handleSetOutcome(entry.id, outcome)
                              }
                              className={`p-skew p-hard-press px-2.5 py-1 bg-card border border-border-strong text-[10px] font-black uppercase text-muted-foreground cursor-pointer transition-colors ${
                                outcome === "win"
                                  ? "hover:bg-emerald-600 hover:text-white hover:border-emerald-400"
                                  : outcome === "loss"
                                  ? "hover:bg-[#b91c1c] hover:text-white hover:border-[#f87171]/60"
                                  : "hover:bg-foreground hover:text-background hover:border-foreground"
                              }`}
                            >
                              <span className="p-unskew flex items-center gap-1 leading-none">
                                {cfg.icon}
                                <span>{cfg.label}</span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </footer>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <TradeDetailModal
        entry={selectedEntry}
        isOpen={!!selectedEntry}
        unitLookup={unitLookup}
        onClose={() => setSelectedId(null)}
        onSetOutcome={handleSetOutcome}
        onDelete={handleDelete}
        onSaveDetails={handleSaveDetails}
        onLoadInAnalyzer={handleLoadInAnalyzer}
      />
    </>
  );
}
