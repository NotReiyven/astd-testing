/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useMemo, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { MasterUnit } from "../types";
import {
  ALL_UNITS as LOCAL_FALLBACK_UNITS,
  UNIT_METADATA,
} from "../data/units";
import { getEnrichedUnitAliases } from "../data/unitKeywords";
import { getObtainability, getUnitAssetUrl } from "../data/helpers";

export interface DynamicMarketTag {
  tag: string;
  slug: string;
  def: string;
  color?: string;
  bg?: string;
  border?: string;
}

export interface ParsedCredits {
  foundedBy: string[];
  valueListTeam: string[];
  exStaff: string[];
  qualityAssurance: string[];
}

export const DEFAULT_CREDITS: ParsedCredits = {
  foundedBy: ["EpicInfinity", "Soupermunki"],
  valueListTeam: ["Batata_Uy142", "Vex", "iamtoostupid", "bidniman"],
  qualityAssurance: [
    "aezkmi.",
    "Dark",
    "dummy",
    "george",
    "JC",
    "kushu",
    "plouf",
    "YuZO",
  ],
  exStaff: [
    "Ded_Sen",
    "Crimson Desire",
    "Brysans",
    "SquidyMotion",
    "Luk",
    "Hero",
    "soupermunki",
    "dennis.67",
    "hopper duper",
    "Poxie",
    "Iridescent Equinox",
    "Pchongle",
    "unobium",
    "Demonfox",
    "73r02",
    "GorillaTactics92",
    "MicroJillyWilly",
    "Doggod",
    "kosu",
    "Paker",
    "Terry Preforms the Hottest Dance",
    "Kiwami",
    "brogee",
    "Leo.",
    ".arkss",
    "Trvz",
    "Up",
    "Vantagehgc",
    "fortnitekid",
    "Mikoto",
    "En Thobias12",
    "Miro.y",
    "arkysesh",
    "brickz7",
    "Venus",
    "AdamSBDG7",
    ".halw",
    "NathanPlayz",
    "orangehairfunnyman",
    ".olivia.rodrigo.",
    "Felta",
    "VerotObelyn",
    "Kyo",
    "kushuonkush",
    "yourlocalsalt",
    "GoofyIsMad",
    "Gabe",
    "Azking",
    "sr.jean32",
  ],
};

type UnitContextType = {
  units: MasterUnit[];
  changelog: string[];
  notices: { title: string; date: string | null; content: string }[];
  tags: DynamicMarketTag[];
  credits: ParsedCredits;
  sheetTitle: string;
  lastUpdated: string;
  isLoading: boolean;
  isSyncing: boolean;
  isError: boolean;
};

export type UnitSyncContextType = {
  isSyncing: boolean;
  isFetching: boolean;
  isLoading: boolean;
  isError: boolean;
  lastUpdatedAt: number | null;
  refetch: () => Promise<unknown>;
};

const DEFAULT_LAST_UPDATED = new Date().toISOString();
const SHEET_CACHE_KEY = "astd_cached_sheet_v2";

interface CachedSheetPayload {
  units: MasterUnit[];
  changelog: string[];
  notices: { title: string; date: string | null; content: string }[];
  tags: DynamicMarketTag[];
  credits: ParsedCredits;
  sheetTitle: string;
  lastUpdated: string;
  cachedAt: number;
}

function readCachedSheet(): CachedSheetPayload | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = window.localStorage.getItem(SHEET_CACHE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as CachedSheetPayload;
    if (
      !parsed ||
      !Array.isArray(parsed.units) ||
      parsed.units.length === 0 ||
      !Array.isArray(parsed.changelog) ||
      !parsed.credits ||
      !Array.isArray(parsed.credits.valueListTeam)
    ) {
      return undefined;
    }
    return parsed;
  } catch {
    return undefined;
  }
}

function writeCachedSheet(payload: Omit<CachedSheetPayload, "cachedAt">) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      SHEET_CACHE_KEY,
      JSON.stringify({ ...payload, cachedAt: Date.now() })
    );
  } catch {
    // Ignore storage quota errors
  }
}

const UnitContext = createContext<UnitContextType>({
  units: LOCAL_FALLBACK_UNITS,
  changelog: [],
  notices: [],
  tags: [],
  credits: DEFAULT_CREDITS,
  sheetTitle: "ASTD Official Value List",
  lastUpdated: DEFAULT_LAST_UPDATED,
  isLoading: true,
  isSyncing: false,
  isError: false,
});

const UnitSyncContext = createContext<UnitSyncContextType>({
  isSyncing: false,
  isFetching: false,
  isLoading: true,
  isError: false,
  lastUpdatedAt: null,
  refetch: async () => undefined,
});

export const UnitProvider = ({ children }: { children: React.ReactNode }) => {
  const initialCached = useMemo(() => readCachedSheet(), []);

  const {
    data,
    isLoading,
    isError,
    isFetching,
    dataUpdatedAt,
    refetch: queryRefetch,
  } = useQuery({
    queryKey: ["sheetData"],
    initialData: initialCached
      ? {
          units: initialCached.units,
          changelog: initialCached.changelog,
          notices: initialCached.notices,
          tags: initialCached.tags,
          credits: initialCached.credits,
          sheetTitle: initialCached.sheetTitle,
          lastUpdated: initialCached.lastUpdated,
        }
      : undefined,
    initialDataUpdatedAt: initialCached?.cachedAt,
    queryFn: async () => {
      const res = await fetch("/api/syncSheet");
      if (!res.ok) throw new Error("API Response not OK");
      const json = await res.json();

      const mergedUnits = (json.units || []).map((apiUnit: MasterUnit) => {
        const meta = UNIT_METADATA[apiUnit.id] || {};
        const rawNotice = apiUnit.notice || meta.notice || "";
        const noticeLower = rawNotice.toLowerCase();

        let resolvedObt: "OBT" | "UNOB" = "UNOB";
        if (
          noticeLower.includes("[unobtainable]") ||
          noticeLower.includes("(unobtainable)") ||
          noticeLower.includes("unobtainable")
        ) {
          resolvedObt = "UNOB";
        } else if (
          noticeLower.includes("[obtainable]") ||
          noticeLower.includes("(obtainable)") ||
          noticeLower.includes("obtainable")
        ) {
          resolvedObt = "OBT";
        } else if (meta.obtainability) {
          resolvedObt = meta.obtainability;
        } else {
          resolvedObt = getObtainability({ ...apiUnit, notice: rawNotice });
        }

        const resolvedSubtitle = apiUnit.subtitle || meta.subtitle || "";
        return {
          ...apiUnit,
          subtitle: resolvedSubtitle,
          notice: rawNotice,
          aliases: getEnrichedUnitAliases({
            id: apiUnit.id,
            name: apiUnit.name,
            subtitle: resolvedSubtitle,
            aliases: [...(meta.aliases || []), ...(apiUnit.aliases || [])],
          }),
          obtainability: resolvedObt,
          imageUrl: getUnitAssetUrl(apiUnit.id) || undefined,
        };
      });

      const uniqueUnitsMap = new Map<string, MasterUnit>();
      mergedUnits.forEach((u: MasterUnit) => uniqueUnitsMap.set(u.id, u));

      const resultPayload = {
        units: Array.from(uniqueUnitsMap.values()),
        changelog: json.changelog || [],
        notices: json.notices || [],
        tags: json.tags || [],
        credits: json.credits || DEFAULT_CREDITS,
        sheetTitle: json.sheetTitle || "ASTD Official Value List",
        lastUpdated: json.lastUpdated || new Date().toISOString(),
      };
      writeCachedSheet(resultPayload);
      return resultPayload;
    },
    staleTime: 1000 * 60 * 15, // 15 minutes before background refetch
    refetchOnWindowFocus: false, // Prevent aggressive function invocations when testers switch tabs
  });

  const handleRefetch = useCallback(async () => {
    const result = await queryRefetch();
    return result;
  }, [queryRefetch]);

  // Memoize units value strictly on data, isLoading, and isError so background refetches
  // never re-render heavy consumers like MainCanvas.
  const unitsValue = useMemo<UnitContextType>(
    () => ({
      units: data?.units?.length ? data.units : LOCAL_FALLBACK_UNITS,
      changelog: data?.changelog || [],
      notices: data?.notices || [],
      tags: data?.tags || [],
      credits: data?.credits || DEFAULT_CREDITS,
      sheetTitle: data?.sheetTitle || "ASTD Official Value List",
      lastUpdated: data?.lastUpdated || DEFAULT_LAST_UPDATED,
      isLoading,
      isSyncing: false,
      isError,
    }),
    [data, isLoading, isError]
  );

  // Separate memoized sync context for lightweight status indicators (SyncBanner, StatusPill, HomeChannel)
  const syncValue = useMemo<UnitSyncContextType>(
    () => ({
      isSyncing: isFetching && !isLoading,
      isFetching,
      isLoading,
      isError,
      lastUpdatedAt: dataUpdatedAt > 0 ? dataUpdatedAt : null,
      refetch: handleRefetch,
    }),
    [isFetching, isLoading, isError, dataUpdatedAt, handleRefetch]
  );

  return (
    <UnitContext.Provider value={unitsValue}>
      <UnitSyncContext.Provider value={syncValue}>
        {children}
      </UnitSyncContext.Provider>
    </UnitContext.Provider>
  );
};

export const useUnits = () => useContext(UnitContext);
export const useUnitSync = () => useContext(UnitSyncContext);



