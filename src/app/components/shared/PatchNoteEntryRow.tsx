import { memo } from "react";
import { getTier, TIER_CONFIG } from "../../../data";
import { triggerHaptic } from "../../../data/helpers";
import {
  ParsedPatchEntry,
  classifyChangeLine,
} from "../../../lib/changelogParser";
import { UnitAvatar } from "./UnitAvatar";
import { getUnitConservativeValue } from "../InventoryChannel/inventoryUtils";

interface PatchNoteEntryRowProps {
  entry: ParsedPatchEntry;
  onInspectUnit: (unitId: string) => void;
  showTierLabel?: boolean;
  ownedQty?: number;
  isWishlisted?: boolean;
}

export const PatchNoteEntryRow = memo(function PatchNoteEntryRow({
  entry,
  onInspectUnit,
  showTierLabel = true,
  ownedQty,
  isWishlisted = false,
}: PatchNoteEntryRowProps) {
  const unit = entry.matchedUnit;

  if (entry.kind === "note" && !unit) {
    return (
      <div className="flex items-start gap-2.5 px-3 py-2 bg-background/75 border border-border rounded-[2px] text-[12.5px]">
        <span
          aria-hidden="true"
          className="w-1.5 h-1.5 rotate-45 bg-foreground/70 mt-[7px] shrink-0"
        />
        <span className="text-foreground/85 leading-relaxed font-medium">
          {entry.heading}
        </span>
      </div>
    );
  }

  const tKey = unit ? getTier(unit) : null;
  const tColor = tKey ? TIER_CONFIG[tKey]?.badgeColor || "#71717a" : "#71717a";
  const currentValueLabel = unit
    ? unit.value === "owner" ||
      unit.valueDisplay === "Owner's Choice" ||
      unit.valueDisplay === "O/C"
      ? "O/C"
      : unit.valueDisplay && unit.valueDisplay !== "N/A"
      ? unit.valueDisplay
      : getUnitConservativeValue(unit) > 0
      ? getUnitConservativeValue(unit).toLocaleString()
      : "N/A"
    : null;

  return (
    <div className="p-3 bg-background border border-border-strong hover:border-foreground/70 rounded-[2px] flex flex-col gap-2 transition-colors">
      <div className="flex items-center justify-between gap-2.5">
        <button
          type="button"
          disabled={!unit}
          onClick={() => {
            if (!unit) return;
            triggerHaptic("light");
            onInspectUnit(unit.id);
          }}
          className={`flex items-center gap-2.5 min-w-0 flex-1 text-left ${
            unit ? "cursor-pointer group" : "cursor-default"
          }`}
        >
          {unit && (
            <div className="relative w-9 h-9 rounded-[2px] bg-muted border border-border-strong overflow-hidden shrink-0">
              <UnitAvatar
                unitId={unit.id}
                unitName={unit.name}
                imageUrl={unit.imageUrl}
              />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              {unit && (
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rotate-45 shrink-0"
                  style={{ backgroundColor: tColor }}
                />
              )}
              <span className="text-[12.5px] sm:text-[13px] font-black italic uppercase tracking-tight text-foreground truncate group-hover:underline">
                {entry.heading}
              </span>
              {ownedQty && ownedQty > 0 ? (
                <span className="p-skew px-1.5 py-[1px] bg-foreground text-background font-mono text-[8.5px] font-black uppercase shrink-0">
                  <span className="p-unskew block">
                    Owned{ownedQty > 1 ? ` ×${ownedQty}` : ""}
                  </span>
                </span>
              ) : null}
              {isWishlisted ? (
                <span className="p-skew px-1.5 py-[1px] bg-[#fbbf24] text-black font-mono text-[8.5px] font-black uppercase shrink-0">
                  <span className="p-unskew block">Wishlist</span>
                </span>
              ) : null}
            </div>
            {showTierLabel && entry.tierLabel && (
              <span className="block font-mono text-[9.5px] uppercase tracking-wider text-muted-foreground mt-0.5">
                {entry.tierLabel}
              </span>
            )}
          </div>
        </button>

        {currentValueLabel && (
          <span
            className={`font-mono text-[11.5px] font-black tabular-nums shrink-0 ${
              currentValueLabel === "O/C"
                ? "bg-gradient-to-r from-[#c084fc] via-[#f472b6] to-[#fbbf24] bg-clip-text text-transparent italic"
                : "text-foreground"
            }`}
          >
            {currentValueLabel}
          </span>
        )}
      </div>

      {entry.notes.length > 0 && (
        <div className="flex flex-col gap-1 pl-2.5 border-l-2 border-border-strong">
          {entry.notes.map((n, nIdx) => {
            const parsed = classifyChangeLine(n);
            if (parsed.before && parsed.after) {
              const afterColor =
                parsed.direction === "up"
                  ? "text-success"
                  : parsed.direction === "down"
                  ? "text-destructive"
                  : "text-foreground";
              return (
                <div
                  key={nIdx}
                  className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-mono leading-snug"
                >
                  {parsed.label && (
                    <span className="text-muted-foreground">
                      {parsed.label}:
                    </span>
                  )}
                  <span className="text-muted-foreground">{parsed.before}</span>
                  <span className="text-muted-foreground/70">→</span>
                  <span className={`font-bold ${afterColor}`}>
                    {parsed.after}
                  </span>
                </div>
              );
            }
            return (
              <span
                key={nIdx}
                className="text-[11.5px] font-mono text-muted-foreground leading-snug"
              >
                {parsed.raw}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
});
