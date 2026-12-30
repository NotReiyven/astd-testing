import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { X, Megaphone } from "lucide-react";
import { MasterUnit } from "../../types";
import { useUnits } from "../../context/UnitContext";
import { useInventoryStore } from "../../store/useInventoryStore";
import { useHistoryModalStore } from "../../store/useHistoryModalStore";
import { GRID_STATUS_CFG, getTier, TIER_CONFIG } from "../../data";
import { BRANDING } from "../../data/constants";
import { triggerHaptic } from "../../data/helpers";
import {
  parseChangelogBlocks,
  classifyChangeLine,
  ParsedPatchEntry,
} from "../../lib/changelogParser";
import { UnitAvatar } from "./shared/UnitAvatar";
import { BrandLogo } from "./shared/BrandLogo";
import { PatchNoteEntryRow } from "./shared/PatchNoteEntryRow";
import { getUnitConservativeValue } from "./InventoryChannel/inventoryUtils";
import {
  usePrefersReducedMotion,
  MOTION_EASING_ARRAY,
  MOTION_SPRING,
} from "../../lib/motionTokens";

const BASELINE_STORAGE_KEY = "astd_market_baseline_v1";
const AQUA_AVATAR_URL = BRANDING.GUIDE_AVATAR;

const MODAL_POLY =
  "polygon(18px 0%, 100% 0%, 100% calc(100% - 22px), calc(100% - 22px) 100%, 0% 100%, 0% 18px)";
const BUST_POLY = "polygon(12% 0%, 100% 4%, 88% 100%, 0% 94%)";
const RIBBON_POLY =
  "polygon(0% 0%, calc(100% - 14px) 0%, 100% 50%, calc(100% - 14px) 100%, 0% 100%, 6px 50%)";
const GOT_IT_POLY =
  "polygon(0% 0%, 84% 0%, 100% 50%, 84% 100%, 0% 100%, 10% 50%)";
const TILE_POLYS = [
  "polygon(8px 0%, 100% 0%, calc(100% - 8px) 100%, 0% 100%)",
  "polygon(0% 0%, calc(100% - 8px) 0%, 100% 100%, 8px 100%)",
];
const TAB_OFFSETS = [
  "md:ml-0 md:-rotate-[1.6deg]",
  "md:ml-2.5 md:rotate-[0.7deg]",
  "md:ml-5 md:-rotate-[1.1deg]",
];
const CARD_TILTS = [
  "md:-rotate-[0.7deg]",
  "md:rotate-[0.65deg]",
  "md:-rotate-[0.35deg]",
  "md:rotate-[0.55deg]",
];

interface StoredUnitSnap {
  v: number | string;
  vd?: string;
  s?: string;
}

interface StoredBaseline {
  savedAt: number;
  units: Record<string, StoredUnitSnap>;
}

type RecapTab = "for_you" | "latest_update" | "movers";

function buildSnapshotMap(units: MasterUnit[]): Record<string, StoredUnitSnap> {
  const map: Record<string, StoredUnitSnap> = {};
  for (const u of units) {
    map[u.id] = { v: u.value, vd: u.valueDisplay, s: u.status };
  }
  return map;
}

function parseValueDeltaFromNotes(notes: string[]): number {
  for (const raw of notes) {
    const c = classifyChangeLine(raw);
    if (c.kind === "value" && c.before && c.after) {
      const n1 = parseFloat(c.before.replace(/,/g, ""));
      const n2 = parseFloat(c.after.replace(/,/g, ""));
      if (!Number.isNaN(n1) && !Number.isNaN(n2)) {
        return n2 - n1;
      }
    }
  }
  return 0;
}

function formatLiveVal(unit: MasterUnit): string {
  if (
    unit.value === "owner" ||
    unit.valueDisplay === "Owner's Choice" ||
    unit.valueDisplay === "O/C"
  ) {
    return "O/C";
  }
  if (unit.valueDisplay && unit.valueDisplay !== "N/A") return unit.valueDisplay;
  const n = getUnitConservativeValue(unit);
  return n > 0 ? n.toLocaleString() : "N/A";
}

/** Exact original site status badge matching TierGridCard / UnitListTable / AdInteractionModal */
function SiteStatusBadge({ status }: { status?: string }) {
  if (!status) return null;
  const cfg = GRID_STATUS_CFG[status as keyof typeof GRID_STATUS_CFG];
  if (!cfg) return null;
  return (
    <span
      data-tooltip={cfg.label}
      data-tooltip-sub={cfg.tip}
      data-tooltip-side="top"
      className="game-skew game-sheen inline-flex items-center px-2 py-[2.5px] rounded-[2px] font-mono font-bold tracking-wider uppercase text-[9px] select-none shrink-0 border"
      style={{
        background: cfg.bg,
        borderColor: cfg.border,
        color: "#ffffff",
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.25), 0 2px 8px color-mix(in srgb, ${cfg.bg} 35%, transparent)`,
      }}
    >
      <span className="game-unskew leading-none game-text-outline">
        {cfg.label}
      </span>
    </span>
  );
}

export function MarketUpdateRecapModal() {
  const prefersReduced = usePrefersReducedMotion();
  const { units, changelog, isLoading: isUnitsLoading } = useUnits();
  const vaultItems = useInventoryStore((s) => s.items);
  const wishlistItems = useInventoryStore((s) => s.wishlistItems);
  const isInvLoading = useInventoryStore((s) => s.isLoading);
  const openHistoryModal = useHistoryModalStore((s) => s.openModal);

  const [isOpen, setIsOpen] = useState(false);
  const [baseline, setBaseline] = useState<StoredBaseline | null>(null);
  const [hasCheckedAutoOpen, setHasCheckedAutoOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<RecapTab>("for_you");
  const [selectedTierFilter, setSelectedTierFilter] = useState<string>("All");
  const [aquaFailed, setAquaFailed] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(BASELINE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredBaseline;
        if (parsed && parsed.units && typeof parsed.units === "object") {
          setBaseline(parsed);
          return;
        }
      }
    } catch {
      // Ignore corrupt storage
    }
    setBaseline(null);
  }, []);

  const saveCurrentAsBaseline = useCallback(() => {
    if (units.length === 0) return;
    const next: StoredBaseline = {
      savedAt: Date.now(),
      units: buildSnapshotMap(units),
    };
    try {
      window.localStorage.setItem(BASELINE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
    setBaseline(next);
  }, [units]);

  useEffect(() => {
    const handleOpen = () => {
      triggerHaptic("light");
      setIsOpen(true);
    };
    window.addEventListener("open-market-recap", handleOpen);
    return () => window.removeEventListener("open-market-recap", handleOpen);
  }, []);

  const vaultQtyMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const item of vaultItems) {
      m.set(item.unit_id, item.quantity);
    }
    return m;
  }, [vaultItems]);

  const wishSet = useMemo(
    () => new Set(wishlistItems.map((w) => w.unit_id)),
    [wishlistItems]
  );

  const unitMap = useMemo(() => {
    const m = new Map<string, MasterUnit>();
    for (const u of units) m.set(u.id, u);
    return m;
  }, [units]);

  const parsedUpdate = useMemo(() => {
    const blocks = parseChangelogBlocks(changelog || [], units);
    return blocks[0] || null;
  }, [changelog, units]);

  const updateTierGroups = useMemo(() => {
    if (!parsedUpdate) return [];
    const groups: { tier: string; entries: ParsedPatchEntry[] }[] = [];
    const map = new Map<string, ParsedPatchEntry[]>();

    for (const entry of parsedUpdate.entries) {
      const key = entry.tierLabel || "General Notes";
      let arr = map.get(key);
      if (!arr) {
        arr = [];
        map.set(key, arr);
        groups.push({ tier: key, entries: arr });
      }
      arr.push(entry);
    }
    return groups;
  }, [parsedUpdate]);

  const filteredTierGroups = useMemo(() => {
    if (selectedTierFilter === "All") return updateTierGroups;
    return updateTierGroups.filter((g) => g.tier === selectedTierFilter);
  }, [updateTierGroups, selectedTierFilter]);

  const recapData = useMemo(() => {
    const vaultPatchEntries: {
      entry: ParsedPatchEntry;
      qty: number;
      delta: number;
    }[] = [];
    const wishlistPatchEntries: ParsedPatchEntry[] = [];
    let estimatedVaultPatchDelta = 0;

    if (parsedUpdate) {
      for (const entry of parsedUpdate.entries) {
        const uid = entry.matchedUnit?.id;
        if (!uid) continue;
        if (vaultQtyMap.has(uid)) {
          const qty = vaultQtyMap.get(uid) || 1;
          const singleDelta = parseValueDeltaFromNotes(entry.notes);
          estimatedVaultPatchDelta += singleDelta * qty;
          vaultPatchEntries.push({ entry, qty, delta: singleDelta * qty });
        } else if (wishSet.has(uid)) {
          wishlistPatchEntries.push(entry);
        }
      }
    }

    const seenVaultIds = new Set(
      vaultPatchEntries.map((x) => x.entry.matchedUnit?.id).filter(Boolean)
    );

    const extraVaultDiffs: {
      unit: MasterUnit;
      qty: number;
      oldVal: string;
      newVal: string;
      oldStatus?: string;
      newStatus?: string;
    }[] = [];
    let globalDiffCount = 0;

    if (baseline && units.length > 0) {
      for (const u of units) {
        const prev = baseline.units[u.id];
        if (!prev) continue;
        const oldVal =
          prev.v === "owner" || prev.vd === "O/C"
            ? "O/C"
            : prev.vd && prev.vd !== "N/A"
            ? prev.vd
            : typeof prev.v === "number" && prev.v > 0
            ? prev.v.toLocaleString()
            : "N/A";
        const newVal = formatLiveVal(u);
        const statusChanged = Boolean(prev.s && u.status && prev.s !== u.status);
        const valChanged = oldVal !== newVal;
        if (!valChanged && !statusChanged) continue;
        globalDiffCount += 1;

        if (vaultQtyMap.has(u.id) && !seenVaultIds.has(u.id)) {
          const qty = vaultQtyMap.get(u.id) || 1;
          extraVaultDiffs.push({
            unit: u,
            qty,
            oldVal,
            newVal,
            oldStatus: statusChanged ? prev.s : undefined,
            newStatus: statusChanged ? u.status : undefined,
          });
        }
      }
    }

    const vaultActiveMovers = vaultItems
      .map((i) => ({ qty: i.quantity, unit: unitMap.get(i.unit_id) }))
      .filter(
        (x): x is { qty: number; unit: MasterUnit } =>
          Boolean(
            x.unit &&
              (x.unit.status === "rising" ||
                x.unit.status === "hyped" ||
                x.unit.status === "dropping" ||
                x.unit.status === "lowballed" ||
                x.unit.status === "unstable")
          )
      );

    const sortByValueDesc = (a: MasterUnit, b: MasterUnit) =>
      getUnitConservativeValue(b) - getUnitConservativeValue(a);

    const risingUnits = units
      .filter((u) => u.status === "rising" || u.status === "hyped")
      .sort(sortByValueDesc);

    const droppingUnits = units
      .filter((u) => u.status === "dropping" || u.status === "lowballed")
      .sort(sortByValueDesc);

    const unstableUnits = units
      .filter((u) => u.status === "unstable")
      .sort(sortByValueDesc);

    const newTierUnits = units
      .filter((u) => getTier(u) === "New")
      .sort(sortByValueDesc);

    return {
      vaultPatchEntries,
      wishlistPatchEntries,
      estimatedVaultPatchDelta,
      extraVaultDiffs,
      vaultActiveMovers,
      globalDiffCount,
      risingUnits,
      droppingUnits,
      unstableUnits,
      newTierUnits,
    };
  }, [parsedUpdate, vaultQtyMap, wishSet, baseline, units, vaultItems, unitMap]);

  const forYouCount =
    recapData.vaultPatchEntries.length +
    recapData.wishlistPatchEntries.length +
    recapData.extraVaultDiffs.length;

  const moversTotalCount =
    recapData.risingUnits.length +
    recapData.droppingUnits.length +
    recapData.unstableUnits.length +
    recapData.newTierUnits.length;

  useEffect(() => {
    if (isOpen) {
      setSelectedTierFilter("All");
      if (forYouCount > 0 || recapData.vaultActiveMovers.length > 0) {
        setActiveTab("for_you");
      } else if (parsedUpdate && parsedUpdate.entries.length > 0) {
        setActiveTab("latest_update");
      } else {
        setActiveTab("movers");
      }
    }
  }, [isOpen, forYouCount, recapData.vaultActiveMovers.length, parsedUpdate]);

  useEffect(() => {
    if (hasCheckedAutoOpen || isUnitsLoading || isInvLoading || units.length === 0) {
      return;
    }
    setHasCheckedAutoOpen(true);

    const welcomeDone =
      window.localStorage.getItem("astd_welcome_v2_done") === "true";
    const rawExisting = window.localStorage.getItem(BASELINE_STORAGE_KEY);
    if (!rawExisting || !welcomeDone) {
      saveCurrentAsBaseline();
      return;
    }

    if (
      recapData.extraVaultDiffs.length > 0 ||
      recapData.globalDiffCount >= 4
    ) {
      setIsOpen(true);
    }
  }, [
    hasCheckedAutoOpen,
    isUnitsLoading,
    isInvLoading,
    units.length,
    recapData.extraVaultDiffs.length,
    recapData.globalDiffCount,
    saveCurrentAsBaseline,
  ]);

  const handleDismiss = useCallback(() => {
    triggerHaptic("light");
    saveCurrentAsBaseline();
    setIsOpen(false);
  }, [saveCurrentAsBaseline]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleDismiss();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, handleDismiss]);

  const scrollToMoverSection = (sectionId: string) => {
    triggerHaptic("light");
    const el = document.getElementById(sectionId);
    if (el && scrollRef.current) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  /** Persona slanted unit strip with authentic original GRID_STATUS_CFG tag */
  const renderMoverTile = (unit: MasterUnit, idx: number, qty?: number) => {
    const tKey = getTier(unit);
    const tColor = TIER_CONFIG[tKey]?.badgeColor || "#71717a";
    const owned = vaultQtyMap.get(unit.id);
    const isWish = wishSet.has(unit.id);
    const poly = TILE_POLYS[idx % TILE_POLYS.length];
    const tilt = CARD_TILTS[idx % CARD_TILTS.length];

    return (
      <button
        key={unit.id}
        type="button"
        onClick={() => {
          handleDismiss();
          openHistoryModal(unit.id, "value");
        }}
        className={`group relative text-left cursor-pointer transition-transform duration-150 hover:rotate-0 hover:-translate-y-0.5 hover:scale-[1.01] drop-shadow-[3px_4px_0_rgba(0,0,0,0.9)] ${tilt}`}
      >
        <div
          className="p-[1.5px] bg-border-strong group-hover:bg-foreground transition-colors"
          style={{ clipPath: poly }}
        >
          <div
            className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 bg-background group-hover:bg-card transition-colors"
            style={{ clipPath: poly }}
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div
                className="relative w-10 h-10 bg-muted overflow-hidden shrink-0 border border-white/15"
                style={{ clipPath: BUST_POLY }}
              >
                <UnitAvatar
                  unitId={unit.id}
                  unitName={unit.name}
                  imageUrl={unit.imageUrl}
                />
                {(qty || owned) && (qty || owned || 0) > 1 && (
                  <span className="absolute bottom-0 right-0 px-1 bg-foreground text-background font-mono text-[8.5px] font-black z-20">
                    ×{qty || owned}
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-2 h-2 rotate-45 shrink-0"
                    style={{ backgroundColor: tColor }}
                  />
                  <span className="text-[12.5px] font-black italic uppercase tracking-tight text-foreground truncate group-hover:underline">
                    {unit.name}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 mt-0.5 font-mono text-[10.5px] text-muted-foreground tabular-nums">
                  <span className="font-bold text-foreground/90">
                    {formatLiveVal(unit)}
                  </span>
                  <span>·</span>
                  <span>{tKey}</span>
                  {isWish && (
                    <span className="px-1 py-[0.5px] bg-[#fbbf24] text-black font-black text-[8px] uppercase">
                      Wish
                    </span>
                  )}
                  {!qty && owned && (
                    <span className="px-1 py-[0.5px] bg-foreground text-background font-black text-[8px] uppercase">
                      Owned
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Authentic original site status tag */}
            <SiteStatusBadge status={unit.status} />
          </div>
        </div>
      </button>
    );
  };

  /** Persona slanted ribbon section header */
  const renderRibbonHeader = (
    label: string,
    count: number,
    accentBg: string,
    accentText = "#ffffff",
    id?: string
  ) => (
    <div id={id} className="flex items-center gap-2.5 pt-1">
      <div
        className="pl-4 pr-6 py-1 font-mono text-[10.5px] font-black uppercase tracking-[0.16em] shrink-0 drop-shadow-[3px_3px_0_rgba(0,0,0,0.85)]"
        style={{
          backgroundColor: accentBg,
          color: accentText,
          clipPath: RIBBON_POLY,
        }}
      >
        {label}
      </div>
      <span className="flex-1 h-[2px] bg-border-strong/75" />
      <span className="p-skew px-2 py-0.5 bg-background border border-border-strong font-mono text-[10px] font-black tabular-nums text-foreground">
        <span className="p-unskew block">{count}</span>
      </span>
    </div>
  );

  const ghostNum =
    activeTab === "for_you" ? "01" : activeTab === "latest_update" ? "02" : "03";

  const tabItems = [
    { id: "for_you" as const, index: "01", label: "For You", count: forYouCount },
    {
      id: "latest_update" as const,
      index: "02",
      label: "Latest Update",
      count: parsedUpdate?.entries.length || 0,
    },
    {
      id: "movers" as const,
      index: "03",
      label: "Market Movers",
      count: moversTotalCount,
    },
  ];

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="market-recap-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, pointerEvents: "auto" }}
          exit={{ opacity: 0, pointerEvents: "none" }}
          transition={{ duration: prefersReduced ? 0.01 : 0.12 }}
          role="dialog"
          aria-modal="true"
          aria-label="Market Recap"
          className="fixed inset-0 z-[100005] flex items-center justify-center p-2.5 sm:p-6 bg-black/84 select-none font-sans"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleDismiss();
          }}
        >
          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 16 }}
            animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
            transition={{
              duration: prefersReduced ? 0.01 : 0.18,
              ease: MOTION_EASING_ARRAY.easeOut,
            }}
            className="relative w-full max-w-[920px] max-h-[90dvh] flex flex-col pt-3 sm:pt-5"
          >
            {/* Break-out Aqua Bust floating cleanly above left rail */}
            <div
              className="hidden md:block pointer-events-none absolute -top-2 left-6 z-40 -rotate-[6deg] drop-shadow-[5px_6px_0_rgba(0,0,0,0.95)]"
              aria-hidden="true"
            >
              <div
                className="p-[3.5px] bg-[#38bdf8]"
                style={{ clipPath: BUST_POLY }}
              >
                <div
                  className="w-[82px] h-[82px] bg-card overflow-hidden flex items-center justify-center"
                  style={{ clipPath: BUST_POLY }}
                >
                  {!aquaFailed ? (
                    <img
                      src={AQUA_AVATAR_URL}
                      alt=""
                      onError={() => setAquaFailed(true)}
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <span className="font-mono text-sm font-black text-foreground">
                      AQ
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Crimson Diamond Close floating cleanly on top-right corner */}
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Close Market Recap"
              className="absolute top-0 sm:top-2 right-1 sm:right-2 z-40 game-diamond w-9 h-9 bg-[#b91c1c] hover:bg-[#dc2626] border-2 border-[#fca5a5]/85 text-white flex items-center justify-center cursor-pointer active:scale-90 transition-transform shadow-[4px_4px_0_rgba(0,0,0,0.92)]"
            >
              <X className="w-4 h-4 game-undiamond" />
            </button>

            {/* Offset Angled Comic Shadow */}
            <div
              aria-hidden="true"
              className="hidden sm:block pointer-events-none absolute inset-x-0 top-5 bottom-0 translate-x-[9px] translate-y-[9px] bg-foreground/20 p-slash-bg"
              style={{ clipPath: MODAL_POLY }}
            />

            {/* Thick Outer Polygon Border Frame */}
            <div
              className="relative p-[2.5px] bg-foreground flex flex-col max-h-[86dvh] drop-shadow-[0_28px_70px_rgba(0,0,0,0.9)]"
              style={{ clipPath: MODAL_POLY }}
            >
              {/* Asymmetric Split Persona Body */}
              <div
                className="relative bg-card flex-1 min-h-0 flex flex-col md:grid md:grid-cols-[260px_1fr] overflow-hidden"
                style={{ clipPath: MODAL_POLY }}
              >
                {/* ── LEFT COLUMN: Slanted Persona Command Rail ── */}
                <aside className="relative bg-background p-halftone border-b-2 md:border-b-0 md:border-r-2 border-foreground p-4 sm:p-5 md:pt-[78px] flex flex-col justify-between gap-4 overflow-hidden shrink-0">
                  {/* Giant Ghost Numeral */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none hidden md:block absolute -right-4 -bottom-6 text-[138px] font-black italic leading-none p-ghost-num opacity-25 z-0"
                  >
                    {ghostNum}
                  </span>

                  {/* Diagonal slash accent */}
                  <div
                    aria-hidden="true"
                    className="hidden md:block pointer-events-none absolute -top-10 -right-12 w-24 h-[140%] rotate-[13deg] border-l border-r border-foreground/[0.08]"
                  />

                  <div className="relative z-10 flex flex-col gap-4">
                    {/* Cutout Stacked Title */}
                    <div className="flex items-center md:flex-col md:items-start gap-3 md:gap-1 pr-10 md:pr-0">
                      <div
                        className="md:hidden w-12 h-12 p-[2.5px] bg-[#38bdf8] shrink-0"
                        style={{ clipPath: BUST_POLY }}
                      >
                        <div
                          className="w-full h-full bg-card overflow-hidden flex items-center justify-center"
                          style={{ clipPath: BUST_POLY }}
                        >
                          {!aquaFailed ? (
                            <img
                              src={AQUA_AVATAR_URL}
                              alt="Aqua"
                              onError={() => setAquaFailed(true)}
                              className="w-full h-full object-cover object-top"
                            />
                          ) : (
                            <span className="font-mono text-xs font-black">
                              AQ
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col items-start leading-none">
                        <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                          {parsedUpdate?.dateLabel || "Live Market"}
                        </span>
                        <span className="text-[13px] font-black italic uppercase tracking-[0.1em] text-foreground/80 mt-1">
                          Market
                        </span>
                        <span className="p-skew mt-0.5 inline-block bg-foreground text-background px-3 py-0.5 p-hard-shadow-sm">
                          <span className="p-unskew block text-[22px] sm:text-[26px] font-black italic uppercase tracking-tight leading-none">
                            Recap
                          </span>
                        </span>
                      </div>
                    </div>

                    {/* Staggered Persona Command Stack */}
                    <nav
                      aria-label="Recap sections"
                      className="flex md:flex-col gap-2 overflow-x-auto hide-scrollbar pb-0.5 md:pb-0"
                    >
                      {tabItems.map((t, idx) => {
                        const active = activeTab === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              triggerHaptic("light");
                              setActiveTab(t.id);
                              scrollRef.current?.scrollTo({ top: 0 });
                            }}
                            className={`relative p-skew overflow-hidden px-3.5 py-2 border-2 text-left cursor-pointer shrink-0 transition-[transform,color,border-color] duration-150 ${
                              TAB_OFFSETS[idx % TAB_OFFSETS.length]
                            } ${
                              active
                                ? "text-background border-foreground md:translate-x-1.5 p-hard-shadow-sm"
                                : "bg-card text-foreground border-border-strong hover:border-foreground md:hover:translate-x-1"
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="recap-rail-plate"
                                transition={MOTION_SPRING.tabIndicator}
                                className="absolute inset-0 bg-foreground z-0"
                              />
                            )}
                            <span className="relative z-10 p-unskew flex items-center justify-between gap-3 leading-none">
                              <span className="flex items-center gap-2">
                                <span
                                  className={`font-mono text-[9.5px] font-black ${
                                    active
                                      ? "text-background/60"
                                      : "text-muted-foreground"
                                  }`}
                                >
                                  {t.index}
                                </span>
                                <span className="text-[11.5px] font-black italic uppercase tracking-tight whitespace-nowrap">
                                  {t.label}
                                </span>
                              </span>
                              <span
                                className={`font-mono text-[10px] font-black px-1.5 py-[1px] tabular-nums ${
                                  active
                                    ? "bg-background/20 text-background"
                                    : "bg-muted text-foreground"
                                }`}
                              >
                                {t.count}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </nav>

                    {/* Compact Skewed KPI Stamps */}
                    <div className="hidden md:grid grid-cols-2 gap-2 pt-2">
                      <div className="p-skew bg-card border border-border-strong px-2.5 py-2">
                        <div className="p-unskew">
                          <span className="block font-mono text-[8.5px] uppercase tracking-wider text-muted-foreground">
                            Vault Hit
                          </span>
                          <span className="font-mono text-[18px] font-black italic text-foreground tabular-nums leading-tight">
                            {recapData.vaultPatchEntries.length +
                              recapData.extraVaultDiffs.length}
                          </span>
                        </div>
                      </div>
                      <div className="p-skew bg-card border border-border-strong px-2.5 py-2">
                        <div className="p-unskew">
                          <span className="block font-mono text-[8.5px] uppercase tracking-wider text-muted-foreground">
                            Wish Hit
                          </span>
                          <span className="font-mono text-[18px] font-black italic text-[#fbbf24] tabular-nums leading-tight">
                            {recapData.wishlistPatchEntries.length}
                          </span>
                        </div>
                      </div>
                      {recapData.estimatedVaultPatchDelta !== 0 && (
                        <div className="col-span-2 p-skew bg-card border border-border-strong px-2.5 py-1.5">
                          <div className="p-unskew flex items-center justify-between gap-2">
                            <span className="font-mono text-[8.5px] uppercase tracking-wider text-muted-foreground">
                              Patch Delta
                            </span>
                            <span
                              className={`font-mono text-[14px] font-black italic tabular-nums ${
                                recapData.estimatedVaultPatchDelta > 0
                                  ? "text-success"
                                  : "text-destructive"
                              }`}
                            >
                              {recapData.estimatedVaultPatchDelta > 0
                                ? "+"
                                : ""}
                              {recapData.estimatedVaultPatchDelta.toLocaleString()}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Rail Footer Actions */}
                  <div className="relative z-10 hidden md:flex flex-col gap-2 pt-3 border-t border-border-strong/70">
                    <button
                      type="button"
                      onClick={() => {
                        handleDismiss();
                        window.document.dispatchEvent(
                          new CustomEvent("navigate", { detail: "trading-ads" })
                        );
                      }}
                      className="p-skew p-hard-press w-full py-1.5 px-3 bg-card hover:bg-foreground hover:text-background border border-border-strong hover:border-foreground text-foreground text-[10.5px] font-black italic uppercase tracking-wider cursor-pointer transition-colors"
                    >
                      <span className="p-unskew flex items-center justify-center gap-1.5">
                        <Megaphone className="w-3.5 h-3.5" />
                        Trading Ads
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDismiss}
                      className="w-full py-2 pl-5 pr-7 bg-white hover:bg-[#fbbf24] text-black text-[12px] font-black italic uppercase tracking-wider cursor-pointer transition-colors drop-shadow-[3px_3px_0_rgba(0,0,0,0.9)] active:scale-95"
                      style={{ clipPath: GOT_IT_POLY }}
                    >
                      Got It
                    </button>
                  </div>
                </aside>

                {/* ── RIGHT COLUMN: Airy Dotted Persona Content Stage ── */}
                <div className="relative flex-1 min-h-0 flex flex-col bg-canvas-dots overflow-hidden">
                  <BrandLogo className="pointer-events-none absolute -right-14 -bottom-16 w-64 h-64 text-foreground/[0.045] -rotate-[15deg] z-0" />

                  {/* Stage Sub-Header Banner */}
                  <div className="relative z-10 px-4 sm:px-6 pt-4 pb-2.5 flex items-center justify-between gap-2 shrink-0 pr-12 sm:pr-14">
                    <div className="min-w-0">
                      <h2 className="text-[16px] sm:text-[20px] font-black italic uppercase tracking-tight text-foreground truncate leading-tight">
                        {activeTab === "for_you"
                          ? "Units Hit In Your Vault & Wishlist"
                          : activeTab === "latest_update"
                          ? parsedUpdate?.title || "Full Patch Notes"
                          : "Market Movers & New Tier"}
                      </h2>
                    </div>
                  </div>

                  {/* Scrollable Stage */}
                  <div
                    ref={scrollRef}
                    className="relative z-10 flex-1 overflow-y-auto custom-scrollbar px-4 sm:px-6 pb-5 pt-1 flex flex-col gap-5"
                  >
                    {/* ── TAB 1: FOR YOU ── */}
                    {activeTab === "for_you" && (
                      <>
                        {recapData.vaultPatchEntries.length > 0 && (
                          <section className="flex flex-col gap-2.5">
                            {renderRibbonHeader(
                              "Your Vault Changed",
                              recapData.vaultPatchEntries.length,
                              "#f4f4f5",
                              "#09090b"
                            )}
                            <div className="flex flex-col gap-2">
                              {recapData.vaultPatchEntries.map(
                                ({ entry, qty }, i) => (
                                  <PatchNoteEntryRow
                                    key={`vp-${entry.heading}-${i}`}
                                    entry={entry}
                                    ownedQty={qty}
                                    onInspectUnit={(id) => {
                                      handleDismiss();
                                      openHistoryModal(id, "value");
                                    }}
                                  />
                                )
                              )}
                            </div>
                          </section>
                        )}

                        {recapData.wishlistPatchEntries.length > 0 && (
                          <section className="flex flex-col gap-2.5">
                            {renderRibbonHeader(
                              "Your Wishlist Changed",
                              recapData.wishlistPatchEntries.length,
                              "#fbbf24",
                              "#09090b"
                            )}
                            <div className="flex flex-col gap-2">
                              {recapData.wishlistPatchEntries.map((entry, i) => (
                                <PatchNoteEntryRow
                                  key={`wp-${entry.heading}-${i}`}
                                  entry={entry}
                                  isWishlisted
                                  onInspectUnit={(id) => {
                                    handleDismiss();
                                    openHistoryModal(id, "value");
                                  }}
                                />
                              ))}
                            </div>
                          </section>
                        )}

                        {recapData.extraVaultDiffs.length > 0 && (
                          <section className="flex flex-col gap-2.5">
                            {renderRibbonHeader(
                              "Since Last Visit",
                              recapData.extraVaultDiffs.length,
                              "#27272a",
                              "#fafafa"
                            )}
                            <div className="flex flex-col gap-2">
                              {recapData.extraVaultDiffs.map((row, idx) => (
                                <button
                                  key={row.unit.id}
                                  type="button"
                                  onClick={() => {
                                    handleDismiss();
                                    openHistoryModal(row.unit.id, "value");
                                  }}
                                  className={`group flex items-center justify-between gap-2.5 px-3.5 py-2.5 bg-background border border-border-strong hover:border-foreground cursor-pointer ${
                                    CARD_TILTS[idx % CARD_TILTS.length]
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div
                                      className="relative w-9 h-9 bg-muted overflow-hidden shrink-0 border border-white/15"
                                      style={{ clipPath: BUST_POLY }}
                                    >
                                      <UnitAvatar
                                        unitId={row.unit.id}
                                        unitName={row.unit.name}
                                        imageUrl={row.unit.imageUrl}
                                      />
                                    </div>
                                    <div className="min-w-0 text-left">
                                      <span className="block text-[12.5px] font-black italic uppercase truncate text-foreground">
                                        {row.qty > 1 ? `${row.qty}x ` : ""}
                                        {row.unit.name}
                                      </span>
                                      {row.oldStatus && row.newStatus && (
                                        <span className="block font-mono text-[10px] text-muted-foreground capitalize">
                                          {row.oldStatus} → {row.newStatus}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  <div className="text-right font-mono tabular-nums shrink-0 text-[11.5px] font-black">
                                    <span className="text-muted-foreground font-normal">
                                      {row.oldVal}
                                    </span>{" "}
                                    → {row.newVal}
                                  </div>
                                </button>
                              ))}
                            </div>
                          </section>
                        )}

                        {recapData.vaultActiveMovers.length > 0 && (
                          <section className="flex flex-col gap-2.5">
                            {renderRibbonHeader(
                              "Watchlist In Your Vault",
                              recapData.vaultActiveMovers.length,
                              "#38bdf8",
                              "#09090b"
                            )}
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                              {recapData.vaultActiveMovers.map(
                                ({ unit, qty }, i) =>
                                  renderMoverTile(unit, i, qty)
                              )}
                            </div>
                          </section>
                        )}

                        {forYouCount === 0 &&
                          recapData.vaultActiveMovers.length === 0 && (
                            <div className="p-6 bg-background border border-dashed border-border-strong text-center flex flex-col items-center gap-2">
                              <span className="text-[14px] font-black italic uppercase text-foreground">
                                None Of Your Units Were Hit
                              </span>
                              <p className="text-[12px] text-muted-foreground max-w-sm leading-relaxed">
                                Nothing in your Vault or Wishlist changed in the
                                latest patch notes. Check{" "}
                                <strong className="text-foreground">
                                  Latest Update
                                </strong>{" "}
                                or{" "}
                                <strong className="text-foreground">
                                  Market Movers
                                </strong>
                                .
                              </p>
                            </div>
                          )}
                      </>
                    )}

                    {/* ── TAB 2: FULL LATEST UPDATE ── */}
                    {activeTab === "latest_update" && (
                      <>
                        {updateTierGroups.length > 1 && (
                          <div className="flex items-center gap-1.5 flex-wrap px-0.5">
                            {["All", ...updateTierGroups.map((g) => g.tier)].map(
                              (tierName) => {
                                const active = selectedTierFilter === tierName;
                                return (
                                  <button
                                    key={tierName}
                                    type="button"
                                    onClick={() => {
                                      triggerHaptic("light");
                                      setSelectedTierFilter(tierName);
                                    }}
                                    className={`p-skew px-3 py-1 border font-mono text-[9.5px] font-black uppercase tracking-wider cursor-pointer transition-colors ${
                                      active
                                        ? "bg-foreground text-background border-foreground"
                                        : "bg-background text-muted-foreground border-border-strong hover:text-foreground hover:border-foreground"
                                    }`}
                                  >
                                    <span className="p-unskew block">
                                      {tierName}
                                    </span>
                                  </button>
                                );
                              }
                            )}
                          </div>
                        )}

                        {filteredTierGroups.length === 0 ? (
                          <div className="p-6 bg-background border border-border-strong text-center text-[12px] text-muted-foreground">
                            No patch notes found yet.
                          </div>
                        ) : (
                          <div className="flex flex-col gap-5">
                            {filteredTierGroups.map((group) => (
                              <section
                                key={group.tier}
                                className="flex flex-col gap-2.5"
                              >
                                {renderRibbonHeader(
                                  group.tier,
                                  group.entries.length,
                                  "#f4f4f5",
                                  "#09090b"
                                )}
                                <div className="flex flex-col gap-2">
                                  {group.entries.map((entry, idx) => {
                                    const uid = entry.matchedUnit?.id;
                                    return (
                                      <PatchNoteEntryRow
                                        key={`${group.tier}-${entry.heading}-${idx}`}
                                        entry={entry}
                                        showTierLabel={false}
                                        ownedQty={
                                          uid ? vaultQtyMap.get(uid) : undefined
                                        }
                                        isWishlisted={Boolean(
                                          uid && wishSet.has(uid)
                                        )}
                                        onInspectUnit={(id) => {
                                          handleDismiss();
                                          openHistoryModal(id, "value");
                                        }}
                                      />
                                    );
                                  })}
                                </div>
                              </section>
                            ))}
                          </div>
                        )}
                      </>
                    )}

                    {/* ── TAB 3: MARKET MOVERS (Rising, Dropping, Unstable, New Tier at bottom) ── */}
                    {activeTab === "movers" && (
                      <div className="flex flex-col gap-5">
                        {/* Quick Jump Chips */}
                        <div className="flex flex-wrap items-center gap-2 px-0.5">
                          {[
                            {
                              id: "recap-rising",
                              label: "Rising",
                              count: recapData.risingUnits.length,
                              color: GRID_STATUS_CFG.rising.bg,
                            },
                            {
                              id: "recap-dropping",
                              label: "Dropping",
                              count: recapData.droppingUnits.length,
                              color: GRID_STATUS_CFG.dropping.bg,
                            },
                            {
                              id: "recap-unstable",
                              label: "Unstable",
                              count: recapData.unstableUnits.length,
                              color: GRID_STATUS_CFG.unstable.bg,
                            },
                            {
                              id: "recap-new",
                              label: "New Tier",
                              count: recapData.newTierUnits.length,
                              color: TIER_CONFIG.New?.badgeColor || "#38bdf8",
                            },
                          ].map((chip) => (
                            <button
                              key={chip.id}
                              type="button"
                              onClick={() => scrollToMoverSection(chip.id)}
                              className="game-skew game-sheen px-3 py-1 rounded-[2px] font-mono text-[9.5px] font-black uppercase tracking-wider text-white border border-black/30 cursor-pointer hover:scale-105 transition-transform"
                              style={{ background: chip.color }}
                            >
                              <span className="game-unskew block game-text-outline">
                                {chip.label} · {chip.count}
                              </span>
                            </button>
                          ))}
                        </div>

                        <section className="flex flex-col gap-2.5">
                          {renderRibbonHeader(
                            "Rising & Hyped",
                            recapData.risingUnits.length,
                            GRID_STATUS_CFG.rising.bg,
                            "#09090b",
                            "recap-rising"
                          )}
                          {recapData.risingUnits.length === 0 ? (
                            <span className="text-[11.5px] font-mono text-muted-foreground pl-1">
                              No units currently tagged Rising or Hyped.
                            </span>
                          ) : (
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                              {recapData.risingUnits.map((u, i) =>
                                renderMoverTile(u, i)
                              )}
                            </div>
                          )}
                        </section>

                        <section className="flex flex-col gap-2.5">
                          {renderRibbonHeader(
                            "Dropping & Lowballed",
                            recapData.droppingUnits.length,
                            GRID_STATUS_CFG.dropping.bg,
                            "#ffffff",
                            "recap-dropping"
                          )}
                          {recapData.droppingUnits.length === 0 ? (
                            <span className="text-[11.5px] font-mono text-muted-foreground pl-1">
                              No units currently tagged Dropping or Lowballed.
                            </span>
                          ) : (
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                              {recapData.droppingUnits.map((u, i) =>
                                renderMoverTile(u, i)
                              )}
                            </div>
                          )}
                        </section>

                        <section className="flex flex-col gap-2.5">
                          {renderRibbonHeader(
                            "Unstable",
                            recapData.unstableUnits.length,
                            GRID_STATUS_CFG.unstable.bg,
                            "#09090b",
                            "recap-unstable"
                          )}
                          {recapData.unstableUnits.length === 0 ? (
                            <span className="text-[11.5px] font-mono text-muted-foreground pl-1">
                              No units currently tagged Unstable.
                            </span>
                          ) : (
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                              {recapData.unstableUnits.map((u, i) =>
                                renderMoverTile(u, i)
                              )}
                            </div>
                          )}
                        </section>

                        {/* New Tier strictly at the bottom */}
                        <section className="flex flex-col gap-2.5">
                          {renderRibbonHeader(
                            "New Tier",
                            recapData.newTierUnits.length,
                            TIER_CONFIG.New?.badgeColor || "#38bdf8",
                            "#09090b",
                            "recap-new"
                          )}
                          {recapData.newTierUnits.length === 0 ? (
                            <span className="text-[11.5px] font-mono text-muted-foreground pl-1">
                              No units currently in the New tier.
                            </span>
                          ) : (
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                              {recapData.newTierUnits.map((u, i) =>
                                renderMoverTile(u, i)
                              )}
                            </div>
                          )}
                        </section>
                      </div>
                    )}
                  </div>

                  {/* Mobile Footer Actions */}
                  <div className="md:hidden relative z-10 px-4 py-3 bg-background border-t-2 border-foreground flex items-center justify-between gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        handleDismiss();
                        window.document.dispatchEvent(
                          new CustomEvent("navigate", { detail: "trading-ads" })
                        );
                      }}
                      className="p-skew px-3 py-1.5 bg-card border border-border-strong text-foreground text-[10.5px] font-black italic uppercase tracking-wider cursor-pointer"
                    >
                      <span className="p-unskew flex items-center gap-1.5">
                        <Megaphone className="w-3.5 h-3.5" />
                        Ads
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDismiss}
                      className="pl-6 pr-8 py-1.5 bg-white text-black text-[12px] font-black italic uppercase tracking-wider cursor-pointer"
                      style={{ clipPath: GOT_IT_POLY }}
                    >
                      Got It
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
