// ================================================
// FILE: src/app/components/MainCanvas/HistoryModal/AuditTimeline.tsx
// ================================================

import { triggerHaptic } from "../../../../data/helpers";
import { SnapshotDiffList } from "./SnapshotDiffList";
import { ChangedField, TimelineEvent, formatShortDate } from "./formatters";

type TimelineFilter = "All" | ChangedField;

interface AuditTimelineProps {
  filteredTimeline: TimelineEvent[];
  timelineFilter: TimelineFilter;
  setTimelineFilter: (f: TimelineFilter) => void;
  fieldFilterCounts: Record<TimelineFilter, number>;
  totalTimelineCount: number;
  rangeFilter: string;
  selectedSnapId: string | null;
  handleSelectSnapshot: (id: string, scrollIntoTimeline?: boolean) => void;
  timelineRefs: React.MutableRefObject<Record<string, HTMLDivElement | null>>;
}

export function AuditTimeline({
  filteredTimeline,
  timelineFilter,
  setTimelineFilter,
  fieldFilterCounts,
  totalTimelineCount,
  rangeFilter,
  selectedSnapId,
  handleSelectSnapshot,
  timelineRefs,
}: AuditTimelineProps) {
  const activeFieldTypes = (
    ["Value", "Status", "Rarity", "Liquidity", "Notice"] as const
  ).filter((f) => fieldFilterCounts[f] > 0);

  return (
    <section aria-label="Change history" className="flex flex-col gap-3.5 w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h3 className="text-foreground text-[17px] sm:text-[19px] font-black italic uppercase tracking-tight leading-none">
            Change History
          </h3>
          <span className="font-mono text-[11px] font-bold text-muted-foreground tabular-nums">
            ({filteredTimeline.length})
          </span>
        </div>

        {/* Only show filters when multiple change types exist */}
        {activeFieldTypes.length > 1 && (
          <div
            className="flex items-center gap-1.5 flex-wrap"
            role="group"
            aria-label="Filter changes"
          >
            {(["All", ...activeFieldTypes] as const).map((f) => {
              const count = fieldFilterCounts[f];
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
                      ? "bg-foreground text-background border-foreground"
                      : "bg-background border-foreground/20 text-muted-foreground hover:text-foreground hover:border-foreground"
                  }`}
                >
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
        <div className="border border-foreground/20 bg-background py-8 px-5 text-center flex flex-col items-center justify-center gap-2">
          <span className="text-[13px] font-black italic uppercase tracking-wide text-foreground">
            {totalTimelineCount === 0
              ? "No Recorded Changes"
              : `No ${timelineFilter} Changes in ${rangeFilter}`}
          </span>
          <p className="text-[12px] text-muted-foreground max-w-md">
            {totalTimelineCount === 0
              ? "Value, status, rarity, and liquidity have stayed the same in this range."
              : "Switch back to All to see other updates."}
          </p>
          {timelineFilter !== "All" && (
            <button
              type="button"
              onClick={() => setTimelineFilter("All")}
              className="mt-1 p-skew px-3.5 py-1 bg-foreground text-background border border-foreground text-[10px] font-black uppercase tracking-wider cursor-pointer"
            >
              <span className="p-unskew block">Show All</span>
            </button>
          )}
        </div>
      ) : (
        <div className="border border-foreground/20 bg-background divide-y divide-foreground/15 overflow-hidden">
          {filteredTimeline.map((t) => {
            const isSelected = selectedSnapId === t.id;
            const dateKey = formatShortDate(t.snap.recorded_at);
            const yearPart = t.dateFormatted.split(",")[1]?.trim();

            return (
              <div
                key={t.id}
                ref={(el) => {
                  timelineRefs.current[t.id] = el;
                }}
                onClick={() => handleSelectSnapshot(t.id, false)}
                className={`px-4 py-3.5 flex flex-col sm:flex-row gap-3 sm:items-center cursor-pointer transition-colors ${
                  isSelected ? "bg-popover" : "hover:bg-card"
                }`}
              >
                <div className="flex items-center justify-between sm:flex-col sm:items-start gap-0.5 sm:w-[138px] shrink-0 sm:border-r sm:border-foreground/15 sm:pr-4">
                  <span
                    className={`font-mono text-[12px] font-black uppercase tracking-wide whitespace-nowrap ${
                      isSelected ? "text-foreground" : "text-foreground/90"
                    }`}
                  >
                    {dateKey}
                    {yearPart ? `, ${yearPart}` : ""}
                  </span>
                  <span className="text-[11px] font-mono text-muted-foreground whitespace-nowrap">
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
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
