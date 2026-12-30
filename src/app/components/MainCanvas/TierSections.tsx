/* eslint-disable react-refresh/only-export-components */
import { MasterUnit } from "../../../types";

export function getSortValue(u: MasterUnit): number {
  const disp = u.valueDisplay?.toLowerCase() || "";
  if (
    u.value === "owner" ||
    disp.includes("owner's choice") ||
    disp.includes("o/c")
  )
    return Infinity;
  if (u.value === "range" && typeof u.valueMin === "number") return u.valueMin;
  return typeof u.value === "number" ? u.value : 0;
}

export function processUnits(
  units: MasterUnit[],
  sortMode: string,
  statusFilter: string
) {
  let processed = [...units];
  if (statusFilter !== "all")
    processed = processed.filter((u) => u.status === statusFilter);

  const liqScore = (l: string | undefined) => {
    if (!l) return 2;
    const low = l.toLowerCase();
    if (low === "high") return 3;
    if (low === "low") return 1;
    return 2;
  };

  processed.sort((a, b) => {
    const valA = getSortValue(a);
    const valB = getSortValue(b);

    if (sortMode === "value-desc") {
      if (valA === Infinity && valB === Infinity)
        return a.name.localeCompare(b.name);
      if (valB !== valA) return valB - valA;
      if (b.rarity !== a.rarity) return b.rarity - a.rarity;
      return a.name.localeCompare(b.name);
    }
    if (sortMode === "value-asc") {
      if (valA === Infinity && valB === Infinity)
        return a.name.localeCompare(b.name);
      return valA - valB;
    }
    if (sortMode === "liq-desc") {
      const la = liqScore(a.liquidity);
      const lb = liqScore(b.liquidity);
      if (lb !== la) return lb - la;
      if (valA === Infinity && valB === Infinity)
        return a.name.localeCompare(b.name);
      return valB - valA;
    }
    if (sortMode === "liq-asc") {
      const la = liqScore(a.liquidity);
      const lb = liqScore(b.liquidity);
      if (la !== lb) return la - lb;
      if (valA === Infinity && valB === Infinity)
        return a.name.localeCompare(b.name);
      return valB - valA;
    }
    if (sortMode === "rarity-desc") {
      if (b.rarity !== a.rarity) return b.rarity - a.rarity;
      if (valA === Infinity && valB === Infinity)
        return a.name.localeCompare(b.name);
      return valB - valA;
    }
    if (sortMode === "rarity-asc") {
      if (a.rarity !== b.rarity) return a.rarity - b.rarity;
      if (valA === Infinity && valB === Infinity)
        return a.name.localeCompare(b.name);
      return valB - valA;
    }
    if (sortMode === "alpha-asc") return a.name.localeCompare(b.name);
    return 0;
  });
  return processed;
}

export function buildSections(
  units: MasterUnit[],
  sortMode: string,
  statusFilter: string,
  tier: string
) {
  const isValueSort = sortMode === "value-desc" || sortMode === "value-asc";
  const sectionsMap = new Map<
    string,
    { label: string; range: string; units: MasterUnit[] }
  >();
  const isStandardTier = ["S", "A", "B", "C"].includes(tier);

  let topCatLabel = "";
  let topCatRange = "";
  if (isStandardTier) {
    units.forEach((u) => {
      if (u.subCategory?.toLowerCase().includes("top")) {
        topCatLabel = u.subCategory;
        topCatRange = u.subCategoryRange || "N/A";
      }
    });
  }

  units.forEach((u) => {
    let cat = u.subCategory || "Uncategorized";
    let range = u.subCategoryRange || "N/A";

    if (
      isValueSort &&
      isStandardTier &&
      getSortValue(u) === Infinity &&
      topCatLabel
    ) {
      cat = topCatLabel;
      range = topCatRange;
    }

    if (!sectionsMap.has(cat))
      sectionsMap.set(cat, { label: cat, range, units: [] });
    sectionsMap.get(cat)!.units.push(u);
  });

  const mappedSections = Array.from(sectionsMap.values())
    .map((sec) => ({
      ...sec,
      processedUnits: processUnits(sec.units, sortMode, statusFilter),
    }))
    .filter((sec) => sec.processedUnits.length > 0);

  if (isValueSort && isStandardTier) {
    const subCatPriority: Record<string, number> = {
      top: 1,
      high: 2,
      mid: 3,
      low: 4,
    };
    mappedSections.sort((a, b) => {
      const getRank = (name: string) => {
        const lower = name.toLowerCase();
        for (const key of Object.keys(subCatPriority)) {
          if (lower.includes(key)) return subCatPriority[key];
        }
        return 99;
      };

      const rankA = getRank(a.label);
      const rankB = getRank(b.label);

      if (rankA !== rankB)
        return sortMode === "value-desc" ? rankA - rankB : rankB - rankA;

      const valA = Math.max(
        ...a.processedUnits
          .map((u) => getSortValue(u))
          .filter((v) => v !== Infinity),
        0
      );
      const valB = Math.max(
        ...b.processedUnits
          .map((u) => getSortValue(u))
          .filter((v) => v !== Infinity),
        0
      );
      return sortMode === "value-desc" ? valB - valA : valA - valB;
    });
  }

  return mappedSections;
}

export function TierBanner({
  tier,
}: {
  tier: {
    label: string;
    badgeColor: string;
    subtitle?: string;
    gradient?: string;
  };
}) {
  const c = tier.badgeColor;

  const headerGradient =
    tier.gradient ??
    `linear-gradient(100deg, color-mix(in srgb, ${c} 75%, #000000) 0%, ${c} 52%, color-mix(in srgb, ${c} 82%, #ffffff) 100%)`;

  return (
    <div
      className="relative my-3 w-full select-none overflow-hidden rounded-[6px] border-2 px-4 md:px-5 py-2.5 flex items-center justify-between gap-4"
      style={{
        background: headerGradient,
        borderColor: `color-mix(in srgb, ${c} 60%, #ffffff)`,
        boxShadow: `0 4px 0 rgba(10, 15, 30, 0.75), 0 8px 20px color-mix(in srgb, ${c} 28%, transparent), inset 0 1px 0 rgba(255, 255, 255, 0.4)`,
      }}
    >
      <div className="absolute inset-0 game-halftone pointer-events-none" />

      <div className="relative z-10 flex items-center gap-3 md:gap-4 min-w-0">
        <h2 className="shrink-0 whitespace-nowrap text-[22px] md:text-[26px] font-black italic uppercase tracking-wider leading-none text-white game-text-outline">
          {tier.label}
        </h2>

        {tier.subtitle && (
          <p className="hidden min-w-0 truncate text-[12px] md:text-[13px] font-bold tracking-wide text-white/95 game-text-outline sm:block">
            {tier.subtitle}
          </p>
        )}
      </div>
    </div>
  );
}

export function TierSubHeader({
  label,
  valueRange,
  count,
}: {
  label: string;
  valueRange?: string;
  count: number;
}) {
  return (
    <div className="flex items-center w-full py-2.5 mt-3 mb-1.5 gap-3">
      <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
        <span className="p-skew bg-foreground text-background px-3 py-1 border border-foreground p-hard-shadow-sm md:-rotate-[0.6deg]">
          <span className="p-unskew block text-[11.5px] font-black italic uppercase tracking-wider leading-none">
            {label}
          </span>
        </span>
        {valueRange && (
          <span className="p-skew bg-card border border-border-strong px-2 py-0.5 text-[10.5px] font-bold text-foreground font-mono tabular-nums md:rotate-[0.5deg]">
            <span className="p-unskew block leading-none">{valueRange}</span>
          </span>
        )}
      </div>

      <div className="flex-1 h-[1px] bg-border-strong/70" />

      <span className="shrink-0 p-skew text-[10px] font-black font-mono text-muted-foreground bg-card border border-border-strong px-2.5 py-1 leading-none tabular-nums">
        <span className="p-unskew block leading-none">{count}</span>
      </span>
    </div>
  );
}