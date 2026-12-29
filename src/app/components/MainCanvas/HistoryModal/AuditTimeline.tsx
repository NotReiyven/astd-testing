import { motion } from "framer-motion";
import { triggerHaptic } from "../../../../data/helpers";
import { SnapshotDiffList } from "./SnapshotDiffList";
import { BrandLogo } from "../../shared/BrandLogo";
import {
  ChangedField,
  TimelineEvent,
  formatLiquidityLabel,
  formatSnapValue,
} from "./formatters";

const AUDIT_CHAOS = [
  "md:-rotate-[0.35deg]",
  "md:rotate-[0.3deg]",
  "md:-rotate-[0.2deg]",
  "md:rotate-[0.4deg]",
];

type TimelineFilter = "All" | ChangedField;

interface AuditTimelineProps {
  filteredTimeline: TimelineEvent[];
  groupedTimeline: [string, TimelineEvent[]][];
  timelineFilter: TimelineFilter;
  setTimelineFilter: (f: TimelineFilter) => void;
  fieldFilterCounts: Record<TimelineFilter, number>;
  totalTimelineCount: number;
  rangeFilter: string;

  selectedSnapId: string | null;
  handleSelectSnapshot: (id: string, scrollIntoTimeline?: boolean) => void;
  expandedEventIds: Record<string, boolean>;
  setExpandedEventIds: (
    updater: (prev: Record<string, boolean>) => Record<string, boolean>
  ) => void;

  timelineRefs: React.MutableRefObject<Record<string, HTMLDivElement | null>>;
  unitName: string;
}

export function AuditTimeline({
  filteredTimeline,
  groupedTimeline,
  timelineFilter,
  setTimelineFilter,
  fieldFilterCounts,
  totalTimelineCount,
  rangeFilter,
  selectedSnapId,
  handleSelectSnapshot,
  expandedEventIds,
  setExpandedEventIds,
  timelineRefs,
  unitName,
}: AuditTimelineProps) {
  let runningIdx = 0;

  return (
    <section
      aria-label="Change history"
      className="flex flex-col gap-4 w-full pt-6 border-t border-border-strong"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="font-mono text-[10px] font-black text-muted-foreground">
            04
          </span>
          <h3 className="text-foreground text-[16px] sm:text-[18px] font-black italic uppercase tracking-tight leading-none">
            Change History
          </h3>
          <span className="p-skew px-2.5 py-0.5 bg-background border border-border-strong text-muted-foreground font-mono text-[10px] font-bold uppercase tabular-nums">
            <span className="p-unskew block leading-none">
              {filteredTimeline.length}{" "}
              {filteredTimeline.length === 1 ? "change" : "changes"}
            </span>
          </span>
        </div>

        {totalTimelineCount > 0 && (
          <div
            className="flex items-center gap-1.5 flex-wrap px-1"
            role="group"
            aria-label="Filter timeline by changed field"
          >
            {(
              ["All", "Value", "Status", "Rarity", "Liquidity", "Notice"] as const
            ).map((f) => {
              const count = fieldFilterCounts[f];
              if (f !== "All" && count === 0) return null;
              const active = timelineFilter === f;
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => {
                    triggerHaptic("light");
                    setTimelineFilter(f);
                  }}
                  className={`relative p-skew px-2.5 py-1 text-[10px] font-black uppercase tracking-wider cursor-pointer border transition-colors ${
                    active
                      ? "text-background border-foreground"
                      : "bg-card border-border-strong text-muted-foreground hover:text-foreground hover:border-foreground"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="history-timeline-filter-plate"
                      transition={{
                        type: "spring",
                        stiffness: 520,
                        damping: 38,
                      }}
                      className="absolute inset-0 bg-foreground"
                    />
                  )}
                  <span className="p-unskew relative z-10 flex items-center gap-1.5 leading-none">
                    <span>{f}</span>
                    <span
                      className={`font-mono text-[9.5px] font-black tabular-nums ${
                        active ? "text-background/70" : "text-muted-foreground"
                      }`}
                    >
                      {count}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {filteredTimeline.length === 0 ? (
        <div className="relative p-cut-sm border border-border-strong bg-background/75 p-halftone py-10 px-6 text-center flex flex-col items-center justify-center gap-2.5 overflow-hidden">
          <BrandLogo className="pointer-events-none absolute -right-8 -bottom-10 w-40 h-40 text-foreground/[0.04] -rotate-[12deg]" />
          <span className="relative z-10 w-2 h-2 rotate-45 bg-foreground/70" />
          <span className="relative z-10 text-[14px] font-black italic uppercase tracking-wider text-foreground">
            {totalTimelineCount === 0
              ? "No Recorded Shifts Yet"
              : `No ${timelineFilter} Changes in ${rangeFilter}`}
          </span>
          <p className="text-[12.5px] text-muted-foreground max-w-md leading-relaxed">
            {totalTimelineCount === 0
              ? `All snapshots for ${unitName} in this window match its baseline values.`
              : `No entries modified ${timelineFilter.toLowerCase()} during this period.`}
          </p>
          {timelineFilter !== "All" && (
            <div className="px-1 mt-1">
              <button
                type="button"
                onClick={() => setTimelineFilter("All")}
                className="p-skew p-hard-press px-4 py-1.5 bg-foreground text-background border border-foreground text-[10.5px] font-black uppercase tracking-wider cursor-pointer p-hard-shadow-sm"
              >
                <span className="p-unskew block">
                  Show All ({totalTimelineCount})
                </span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {groupedTimeline.map(([dateKey, events]) =>
            events.map((t) => {
              const rowNum = ++runningIdx;
              const isSelected = selectedSnapId === t.id;
              const isExpanded = !!expandedEventIds[t.id];
              const yearPart = t.dateFormatted.split(",")[1]?.trim();

              return (
                <div
                  key={t.id}
                  ref={(el) => {
                    timelineRefs.current[t.id] = el;
                  }}
                  className={`p-cut-sm border overflow-hidden p-zine-hover ${
                    AUDIT_CHAOS[rowNum % AUDIT_CHAOS.length]
                  } ${
                    isSelected
                      ? "border-foreground bg-popover rotate-0 p-hard-shadow-sm"
                      : "border-border-strong bg-card"
                  }`}
                >
                  <div
                    onClick={() => handleSelectSnapshot(t.id, false)}
                    className="px-3.5 sm:px-4 py-3 flex flex-col sm:flex-row gap-3 sm:items-center cursor-pointer transition-colors hover:bg-popover/60"
                  >
                    <div className="flex items-center justify-between sm:justify-start gap-2 sm:w-[196px] shrink-0 sm:border-r border-border sm:pr-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`font-mono text-[13px] font-black italic w-5 shrink-0 tabular-nums ${
                            isSelected
                              ? "text-foreground"
                              : "text-muted-foreground/70"
                          }`}
                        >
                          {String(rowNum).padStart(2, "0")}
                        </span>
                        <span
                          className={`p-skew px-2.5 py-1 border shrink-0 ${
                            isSelected
                              ? "bg-foreground text-background border-foreground"
                              : "bg-background text-foreground border-border-strong"
                          }`}
                        >
                          <span className="p-unskew block text-[10px] font-black italic font-mono uppercase tracking-wider leading-none whitespace-nowrap">
                            {dateKey}
                            {yearPart ? `, ${yearPart}` : ""}
                          </span>
                        </span>
                      </div>
                      <span className="text-[10px] font-bold font-mono text-muted-foreground whitespace-nowrap">
                        {t.relativeTime}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <SnapshotDiffList
                        curr={t.snap}
                        prev={t.prev}
                        changed={t.changed}
                      />
                    </div>

                    <div className="shrink-0 flex items-center justify-end px-0.5">
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={(e) => {
                          e.stopPropagation();
                          triggerHaptic("light");
                          setExpandedEventIds((prev) => ({
                            ...prev,
                            [t.id]: !prev[t.id],
                          }));
                        }}
                        className={`p-skew p-hard-press px-3 py-1 text-[10px] font-black uppercase tracking-wider border cursor-pointer ${
                          isExpanded
                            ? "bg-foreground text-background border-foreground"
                            : "bg-background border-border-strong text-muted-foreground hover:text-foreground hover:border-foreground"
                        }`}
                      >
                        <span className="p-unskew block leading-none">
                          {isExpanded ? "Hide" : "Details"}
                        </span>
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="bg-background border-t border-border-strong px-4 py-4 flex flex-col gap-3.5 cursor-default"
                    >
                      <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-border">
                        <span className="font-mono text-[10.5px] font-black text-foreground uppercase tracking-[0.18em]">
                          Recorded Details
                        </span>
                        <span className="font-mono text-[10px] text-muted-foreground uppercase">
                          #{t.snap.id.slice(0, 8)}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-border-strong border border-border-strong overflow-hidden">
                        <div className="flex flex-col gap-0.5 bg-card p-3">
                          <span className="font-mono text-[9.5px] font-bold text-muted-foreground uppercase tracking-widest">
                            Value
                          </span>
                          <span className="text-[15px] font-black italic font-mono text-foreground tabular-nums">
                            {formatSnapValue(t.snap)}
                          </span>
                        </div>

                        <div className="flex flex-col gap-0.5 bg-card p-3">
                          <span className="font-mono text-[9.5px] font-bold text-muted-foreground uppercase tracking-widest">
                            Status
                          </span>
                          <span className="text-[13.5px] font-black uppercase text-foreground">
                            {t.snap.status || "stable"}
                          </span>
                        </div>

                        <div className="flex flex-col gap-0.5 bg-card p-3">
                          <span className="font-mono text-[9.5px] font-bold text-muted-foreground uppercase tracking-widest">
                            Rarity
                          </span>
                          <span className="text-[15px] font-black italic font-mono text-foreground tabular-nums">
                            {t.snap.rarity ?? 0}{" "}
                            <span className="text-[11px] not-italic text-muted-foreground">
                              / 20
                            </span>
                          </span>
                        </div>

                        <div className="flex flex-col gap-0.5 bg-card p-3">
                          <span className="font-mono text-[9.5px] font-bold text-muted-foreground uppercase tracking-widest">
                            Liquidity
                          </span>
                          <span className="text-[14px] font-black uppercase font-mono text-foreground">
                            {formatLiquidityLabel(t.snap.liquidity)}
                          </span>
                        </div>
                      </div>

                      {(t.prev.notice || t.snap.notice) && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
                          <div className="flex flex-col gap-1">
                            <span className="font-mono text-[9.5px] font-bold uppercase tracking-widest text-muted-foreground">
                              Previous Notice
                            </span>
                            <span className="text-muted-foreground italic leading-relaxed bg-card p-2.5 rounded-[2px] border border-border">
                              {t.prev.notice ? `"${t.prev.notice}"` : "None"}
                            </span>
                          </div>
                          <div className="flex flex-col gap-1">
                            <span className="font-mono text-[9.5px] font-bold uppercase tracking-widest text-foreground">
                              Recorded Notice
                            </span>
                            <span className="text-foreground italic leading-relaxed bg-card p-2.5 rounded-[2px] border border-border-strong">
                              {t.snap.notice ? `"${t.snap.notice}"` : "None"}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </section>
  );
}
