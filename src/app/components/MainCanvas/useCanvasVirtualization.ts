import { useMemo } from "react";
import { FilterKey, MasterUnit } from "../../../types";
import { TIER_CONFIG, getTier } from "../../../data";
import { matchesUnitSearch } from "../../../lib/unitSearch";
import { processUnits, buildSections } from "./TierSections";

export type VirtualItem =
  | { type: "space-top"; id: string }
  | { type: "welcome"; id: string }
  | { type: "search-stats"; id: string; count: number }
  | { type: "no-results"; id: string }
  | {
      type: "sub-header";
      id: string;
      label: string;
      range: string;
      count: number;
    }
  | {
      type: "grid-row";
      id: string;
      units: MasterUnit[];
      searchQuery: string;
      isLast?: boolean;
    }
  | {
      type: "list-row";
      id: string;
      unit: MasterUnit;
      isLast: boolean;
      searchQuery: string;
    }
  | { type: "space-bottom"; id: string };

interface UseCanvasVirtualizationProps {
  ALL_UNITS: MasterUnit[];
  showWelcome: boolean;
  deferredSearchQuery: string;
  statusFilter: string;
  sortMode: string;
  activeTierFilter: FilterKey;
  viewMode: "grid" | "list" | "compact";
  cols?: number;
}

export function useCanvasVirtualization({
  ALL_UNITS,
  showWelcome,
  deferredSearchQuery,
  statusFilter,
  sortMode,
  activeTierFilter,
  viewMode,
  cols = 1,
}: UseCanvasVirtualizationProps) {
  const isDefaultView =
    sortMode === "value-desc" &&
    statusFilter === "all" &&
    deferredSearchQuery === "";

  const UNITS_BY_TIER = useMemo(() => {
    const map: Record<string, MasterUnit[]> = {};
    Object.keys(TIER_CONFIG).forEach((t) => (map[t] = []));
    ALL_UNITS.forEach((u) => {
      const t = getTier(u);
      if (map[t]) map[t].push(u);
    });
    return map;
  }, [ALL_UNITS]);

  const filteredAllUnits = useMemo(() => {
    const hasQuery = deferredSearchQuery.trim().length > 0;
    const rawFiltered = ALL_UNITS.filter((u) => {
      const matchesSearch =
        !hasQuery || matchesUnitSearch(u, deferredSearchQuery);
      const matchesTier =
        hasQuery ||
        activeTierFilter === "All" ||
        getTier(u) === activeTierFilter;
      return matchesSearch && matchesTier;
    });
    return processUnits(rawFiltered, sortMode, statusFilter);
  }, [
    ALL_UNITS,
    deferredSearchQuery,
    activeTierFilter,
    sortMode,
    statusFilter,
  ]);

  const flattenedItems = useMemo(() => {
    const items: VirtualItem[] = [];
    items.push({ type: "space-top", id: "space-top" });

    if (
      showWelcome &&
      !deferredSearchQuery &&
      statusFilter === "all" &&
      sortMode === "value-desc"
    ) {
      items.push({ type: "welcome", id: "welcome" });
    }

    const TIER_ORDER = Object.keys(TIER_CONFIG).filter(
      (k) => k !== "All"
    ) as FilterKey[];

    const pushUnits = (units: MasterUnit[], idPrefix: string) => {
      if (viewMode === "grid") {
        const columns = Math.max(1, cols);
        for (let i = 0; i < units.length; i += columns) {
          const chunk = units.slice(i, i + columns);
          items.push({
            type: "grid-row",
            id: `${idPrefix}-${i}`,
            units: chunk,
            searchQuery: deferredSearchQuery,
          });
        }
      } else {
        units.forEach((u, i) => {
          items.push({
            type: "list-row",
            id: `list-${u.id}`,
            unit: u,
            isLast: i === units.length - 1,
            searchQuery: deferredSearchQuery,
          });
        });
      }
    };

    if (deferredSearchQuery) {
      items.push({
        type: "search-stats",
        id: "search-stats",
        count: filteredAllUnits.length,
      });
      if (filteredAllUnits.length === 0) {
        items.push({ type: "no-results", id: "no-results" });
        return items;
      }

      // Group searched units by Tier AND exact Sub-Tier (e.g. Low A, Mid S)
      // so users immediately see exact tier placement when searching.
      TIER_ORDER.forEach((tKey) => {
        const unitsInTier = filteredAllUnits.filter((u) => getTier(u) === tKey);
        if (unitsInTier.length === 0) return;

        const tierLabel = TIER_CONFIG[tKey]?.label || `${tKey} Tier`;
        const sections = buildSections(
          unitsInTier,
          sortMode,
          statusFilter,
          tKey
        );

        sections.forEach((sec) => {
          const rawLabel =
            !sec.label || sec.label === "Uncategorized"
              ? tierLabel
              : sec.label.toLowerCase().includes("tier") ||
                  !["S", "A", "B", "C"].includes(tKey)
                ? sec.label
                : `${sec.label} (${tierLabel})`;

          items.push({
            type: "sub-header",
            id: `search-sub-${tKey}-${sec.label}`,
            label: rawLabel,
            range: sec.range !== "N/A" ? sec.range : "",
            count: sec.processedUnits.length,
          });
          pushUnits(sec.processedUnits, `search-grid-${tKey}-${sec.label}`);
        });
      });
    } else {
      const tiersToRender =
        activeTierFilter === "All" ? TIER_ORDER : [activeTierFilter];

      tiersToRender.forEach((tKey) => {
        const rawUnits = UNITS_BY_TIER[tKey] || [];
        const processed = processUnits(rawUnits, sortMode, statusFilter);

        if (processed.length === 0 && activeTierFilter !== "All") {
          items.push({ type: "no-results", id: `no-results-${tKey}` });
          return;
        }
        if (processed.length === 0) return;

        if (isDefaultView) {
          const sections = buildSections(
            rawUnits,
            sortMode,
            statusFilter,
            tKey
          );
          sections.forEach((sec) => {
            if (sec.label !== "Uncategorized") {
              items.push({
                type: "sub-header",
                id: `sub-${tKey}-${sec.label}`,
                label: sec.label,
                range: sec.range !== "N/A" ? sec.range : "",
                count: sec.processedUnits.length,
              });
            }
            pushUnits(sec.processedUnits, `grid-${tKey}-${sec.label}`);
          });
        } else {
          if (activeTierFilter === "All") {
            items.push({
              type: "sub-header",
              id: `tier-hdr-${tKey}`,
              label: TIER_CONFIG[tKey]?.label || `${tKey} Tier`,
              range: "",
              count: processed.length,
            });
          }
          pushUnits(processed, `grid-${tKey}-flat`);
        }
      });
    }

    items.push({ type: "space-bottom", id: "space-bottom" });
    return items;
  }, [
    UNITS_BY_TIER,
    filteredAllUnits,
    deferredSearchQuery,
    activeTierFilter,
    sortMode,
    statusFilter,
    isDefaultView,
    showWelcome,
    viewMode,
    cols,
  ]);

  return { flattenedItems, filteredAllUnits };
}
