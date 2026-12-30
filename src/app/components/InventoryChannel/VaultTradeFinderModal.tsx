import { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  X,
  Plus,
  Minus,
  Megaphone,
  ArrowRight,
  Search,
  Star,
} from "lucide-react";
import { GiAbacus, GiChest, GiUpgrade } from "react-icons/gi";
import { MasterUnit, TradeCard } from "../../../types";
import { getTier, TIER_CONFIG, GRID_STATUS_CFG } from "../../../data";
import { triggerHaptic } from "../../../data/helpers";
import { matchesUnitSearch } from "../../../lib/unitSearch";
import { useTradeStore } from "../../../store/useTradeStore";
import { useInventoryStore } from "../../../store/useInventoryStore";
import { useHistoryModalStore } from "../../../store/useHistoryModalStore";
import { useToastStore } from "../../../store/useToastStore";
import { UnitAvatar } from "../shared/UnitAvatar";
import { BrandLogo } from "../shared/BrandLogo";
import { getUnitConservativeValue } from "./inventoryUtils";
import {
  usePrefersReducedMotion,
  MOTION_EASING_ARRAY,
} from "../../../lib/motionTokens";

export interface VaultFinderItem {
  unit_id: string;
  quantity: number;
  is_pinned: boolean;
  master: MasterUnit;
}

interface VaultTradeFinderModalProps {
  isOpen: boolean;
  onClose: () => void;
  vaultItems: VaultFinderItem[];
  allUnits: MasterUnit[];
  seedUnitIds?: string[];
}

type FinderGoal = "upgrade" | "swap" | "split";
type RangePreset = "tight" | "fair" | "stretch";

interface TradeSuggestion {
  id: string;
  targets: { unit: MasterUnit; qty: number }[];
  targetTotal: number;
  diff: number; // targetTotal - offerTotal (positive means target costs more)
  pctDiff: number;
  hasWishlist: boolean;
  score: number;
}

const RANGE_PRESETS: {
  id: RangePreset;
  label: string;
  minMult: number;
  maxMult: number;
}[] = [
  { id: "tight", label: "Tight (±5%)", minMult: 0.95, maxMult: 1.05 },
  { id: "fair", label: "Fair (±12%)", minMult: 0.88, maxMult: 1.12 },
  { id: "stretch", label: "Reach (+25%)", minMult: 0.95, maxMult: 1.25 },
];

function getLiqScore(liq?: string): number {
  const s = String(liq || "Average").toLowerCase();
  if (s.includes("high")) return 3;
  if (s.includes("low")) return 1;
  return 2;
}

function getLiqShort(liq?: string): string {
  const s = String(liq || "Average").toLowerCase();
  if (s.includes("high")) return "High";
  if (s.includes("low")) return "Low";
  return "Avg";
}

function isTradableUnit(u: MasterUnit): boolean {
  const val = getUnitConservativeValue(u);
  if (val <= 0) return false;
  const tier = getTier(u);
  if (tier === "Untiered") return false;
  const sub = (u.subCategory || "").toLowerCase();
  if (sub.includes("gamepass") || sub.includes("bundle")) return false;
  return true;
}

export function VaultTradeFinderModal({
  isOpen,
  onClose,
  vaultItems,
  allUnits,
  seedUnitIds,
}: VaultTradeFinderModalProps) {
  const prefersReduced = usePrefersReducedMotion();
  const overwrite = useTradeStore((s) => s.overwrite);
  const wishlistItems = useInventoryStore((s) => s.wishlistItems);
  const openHistoryModal = useHistoryModalStore((s) => s.openModal);
  const addToast = useToastStore((s) => s.addToast);

  const [selectedQtyById, setSelectedQtyById] = useState<Record<string, number>>(
    {}
  );
  const [vaultQuery, setVaultQuery] = useState("");
  const [goal, setGoal] = useState<FinderGoal>("upgrade");
  const [rangePreset, setRangePreset] = useState<RangePreset>("fair");
  const [liquidOnly, setLiquidOnly] = useState(true);
  const [hideDropping, setHideDropping] = useState(true);
  const [wishlistOnly, setWishlistOnly] = useState(false);

  const unlockedVaultItems = useMemo(() => {
    return [...vaultItems]
      .filter(
        (item) => !item.is_pinned && getUnitConservativeValue(item.master) > 0
      )
      .sort(
        (a, b) =>
          getUnitConservativeValue(b.master) -
          getUnitConservativeValue(a.master)
      );
  }, [vaultItems]);

  const filteredVaultItems = useMemo(() => {
    const q = vaultQuery.trim();
    if (!q) return unlockedVaultItems;
    return unlockedVaultItems.filter((item) =>
      matchesUnitSearch(item.master, q)
    );
  }, [unlockedVaultItems, vaultQuery]);

  useEffect(() => {
    if (!isOpen) return;
    setVaultQuery("");
    setWishlistOnly(false);
    const next: Record<string, number> = {};
    if (seedUnitIds && seedUnitIds.length > 0) {
      for (const id of seedUnitIds) {
        const found = unlockedVaultItems.find((i) => i.unit_id === id);
        if (found) next[id] = 1;
      }
      setGoal(seedUnitIds.length >= 2 ? "upgrade" : "swap");
    } else if (unlockedVaultItems.length >= 2) {
      next[unlockedVaultItems[0].unit_id] = 1;
      next[unlockedVaultItems[1].unit_id] = 1;
      setGoal("upgrade");
    } else if (unlockedVaultItems.length === 1) {
      next[unlockedVaultItems[0].unit_id] = 1;
      setGoal("swap");
    }
    setSelectedQtyById(next);
  }, [isOpen, seedUnitIds, unlockedVaultItems]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  const wishlistIdSet = useMemo(
    () => new Set(wishlistItems.map((w) => w.unit_id)),
    [wishlistItems]
  );

  const selectedOffer = useMemo(() => {
    const entries: { item: VaultFinderItem; qty: number; subtotal: number }[] =
      [];
    let total = 0;
    let totalUnits = 0;
    let weightedLiq = 0;
    for (const item of unlockedVaultItems) {
      const q = selectedQtyById[item.unit_id] || 0;
      if (q <= 0) continue;
      const clamped = Math.min(q, item.quantity);
      const unitVal = getUnitConservativeValue(item.master);
      const subtotal = unitVal * clamped;
      entries.push({ item, qty: clamped, subtotal });
      total += subtotal;
      totalUnits += clamped;
      weightedLiq += getLiqScore(item.master.liquidity) * subtotal;
    }
    const avgLiq = total > 0 ? weightedLiq / total : 0;
    const liqLabel =
      total <= 0 ? "-" : avgLiq >= 2.5 ? "High" : avgLiq <= 1.5 ? "Low" : "Avg";
    return { entries, total, totalUnits, liqLabel };
  }, [unlockedVaultItems, selectedQtyById]);

  const selectedIdSet = useMemo(
    () => new Set(selectedOffer.entries.map((e) => e.item.unit_id)),
    [selectedOffer.entries]
  );

  const candidatePool = useMemo(() => {
    return allUnits.filter((u) => {
      if (!isTradableUnit(u)) return false;
      if (selectedIdSet.has(u.id)) return false;
      if (liquidOnly && getLiqScore(u.liquidity) < 2) return false;
      if (
        hideDropping &&
        (u.status === "dropping" ||
          u.status === "inflated" ||
          u.status === "manipulated")
      ) {
        return false;
      }
      return true;
    });
  }, [allUnits, selectedIdSet, liquidOnly, hideDropping]);

  const results = useMemo<TradeSuggestion[]>(() => {
    const total = selectedOffer.total;
    if (total <= 0) return [];

    const maxSingleOffered = selectedOffer.entries.reduce(
      (m, e) => Math.max(m, getUnitConservativeValue(e.item.master)),
      0
    );

    const activeRange =
      RANGE_PRESETS.find((r) => r.id === rangePreset) || RANGE_PRESETS[1];

    const list: TradeSuggestion[] = [];

    if (goal === "upgrade") {
      const minVal = total * activeRange.minMult;
      const maxVal = total * activeRange.maxMult;
      for (const u of candidatePool) {
        const val = getUnitConservativeValue(u);
        // An upgrade must be strictly more valuable than any single unit you are giving
        if (val <= maxSingleOffered) continue;
        if (val < minVal || val > maxVal) continue;
        const hasWish = wishlistIdSet.has(u.id);
        if (wishlistOnly && !hasWish) continue;

        const diff = val - total;
        const pctDiff = (diff / total) * 100;
        const score =
          (hasWish ? 40 : 0) +
          getLiqScore(u.liquidity) * 8 +
          (u.status === "rising" || u.status === "hyped" ? 10 : 0) -
          Math.abs(pctDiff) * 1.1;

        list.push({
          id: `up-${u.id}`,
          targets: [{ unit: u, qty: 1 }],
          targetTotal: val,
          diff,
          pctDiff,
          hasWishlist: hasWish,
          score,
        });
      }
    } else if (goal === "swap") {
      const minVal = total * 0.9;
      const maxVal = total * 1.1;
      for (const u of candidatePool) {
        const val = getUnitConservativeValue(u);
        if (val < minVal || val > maxVal) continue;
        const hasWish = wishlistIdSet.has(u.id);
        if (wishlistOnly && !hasWish) continue;

        const diff = val - total;
        const pctDiff = (diff / total) * 100;
        const score =
          (hasWish ? 40 : 0) +
          getLiqScore(u.liquidity) * 7 -
          Math.abs(pctDiff) * 2.2;

        list.push({
          id: `sw-${u.id}`,
          targets: [{ unit: u, qty: 1 }],
          targetTotal: val,
          diff,
          pctDiff,
          hasWishlist: hasWish,
          score,
        });
      }
    } else {
      // Break Down: 2x/3x clean multiples OR 2 distinct liquid units summing near offer total
      const seenKeys = new Set<string>();
      const minTotal = total * 0.92;
      const maxTotal = total * 1.08;

      for (const u of candidatePool) {
        const val = getUnitConservativeValue(u);
        for (const mult of [2, 3] as const) {
          const sum = val * mult;
          if (sum < minTotal || sum > maxTotal) continue;
          const hasWish = wishlistIdSet.has(u.id);
          if (wishlistOnly && !hasWish) continue;
          const key = `${u.id}x${mult}`;
          seenKeys.add(key);
          const diff = sum - total;
          const pctDiff = (diff / total) * 100;
          const score =
            (hasWish ? 40 : 0) +
            getLiqScore(u.liquidity) * 9 -
            Math.abs(pctDiff) * 1.8;
          list.push({
            id: `sp-${key}`,
            targets: [{ unit: u, qty: mult }],
            targetTotal: sum,
            diff,
            pctDiff,
            hasWishlist: hasWish,
            score,
          });
        }
      }

      const splitUnits = candidatePool
        .filter((u) => {
          const v = getUnitConservativeValue(u);
          return v >= total * 0.2 && v <= total * 0.8;
        })
        .sort(
          (a, b) =>
            Number(wishlistIdSet.has(b.id)) - Number(wishlistIdSet.has(a.id)) ||
            getLiqScore(b.liquidity) - getLiqScore(a.liquidity) ||
            getUnitConservativeValue(b) - getUnitConservativeValue(a)
        )
        .slice(0, 60);

      for (let i = 0; i < splitUnits.length; i++) {
        const u1 = splitUnits[i];
        const v1 = getUnitConservativeValue(u1);
        for (let j = i + 1; j < splitUnits.length; j++) {
          const u2 = splitUnits[j];
          const v2 = getUnitConservativeValue(u2);
          const sum = v1 + v2;
          if (sum < minTotal || sum > maxTotal) continue;
          const hasWish =
            wishlistIdSet.has(u1.id) || wishlistIdSet.has(u2.id);
          if (wishlistOnly && !hasWish) continue;
          const pairKey = [u1.id, u2.id].sort().join("+");
          if (seenKeys.has(pairKey)) continue;
          seenKeys.add(pairKey);
          const diff = sum - total;
          const pctDiff = (diff / total) * 100;
          const score =
            (hasWish ? 40 : 0) +
            (getLiqScore(u1.liquidity) + getLiqScore(u2.liquidity)) * 4 -
            Math.abs(pctDiff) * 2;
          list.push({
            id: `sp-${pairKey}`,
            targets: [
              { unit: u1, qty: 1 },
              { unit: u2, qty: 1 },
            ],
            targetTotal: sum,
            diff,
            pctDiff,
            hasWishlist: hasWish,
            score,
          });
        }
      }
    }

    list.sort((a, b) => b.score - a.score);
    return list.slice(0, 18);
  }, [
    selectedOffer,
    goal,
    rangePreset,
    candidatePool,
    wishlistIdSet,
    wishlistOnly,
  ]);

  const toggleVaultUnit = (item: VaultFinderItem) => {
    triggerHaptic("light");
    setSelectedQtyById((prev) => {
      if ((prev[item.unit_id] || 0) > 0) {
        const copy = { ...prev };
        delete copy[item.unit_id];
        return copy;
      }
      return { ...prev, [item.unit_id]: 1 };
    });
  };

  const adjustVaultQty = (item: VaultFinderItem, delta: number) => {
    triggerHaptic("light");
    setSelectedQtyById((prev) => {
      const nextQty = Math.max(
        0,
        Math.min(item.quantity, (prev[item.unit_id] || 0) + delta)
      );
      const copy = { ...prev };
      if (nextQty === 0) delete copy[item.unit_id];
      else copy[item.unit_id] = nextQty;
      return copy;
    });
  };

  const quickPickTop = (count: number) => {
    triggerHaptic("light");
    const next: Record<string, number> = {};
    unlockedVaultItems.slice(0, count).forEach((item) => {
      next[item.unit_id] = 1;
    });
    setSelectedQtyById(next);
    setGoal(count >= 2 ? "upgrade" : "swap");
  };

  const handleLoadInAnalyzer = (pkg: TradeSuggestion) => {
    triggerHaptic("medium");
    const giveCards: TradeCard[] = selectedOffer.entries.map((c) => ({
      id: c.item.master.id,
      name: c.item.master.name,
      subtitle: c.item.master.subtitle,
      value: getUnitConservativeValue(c.item.master),
      qty: c.qty,
    }));
    const getCards: TradeCard[] = pkg.targets.map((c) => ({
      id: c.unit.id,
      name: c.unit.name,
      subtitle: c.unit.subtitle,
      value: getUnitConservativeValue(c.unit),
      qty: c.qty,
    }));

    overwrite(giveCards, getCards);
    onClose();
    window.dispatchEvent(new Event("open-analyzer"));
    addToast("Loaded suggestion into Trade Analyzer.", "success");
  };

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="vault-trade-finder-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, pointerEvents: "auto" }}
          exit={{ opacity: 0, pointerEvents: "none" }}
          transition={{ duration: prefersReduced ? 0.01 : 0.12 }}
          role="dialog"
          aria-modal="true"
          aria-label="Vault Trade Finder"
          className="fixed inset-0 z-[100000] flex items-center justify-center p-2.5 sm:p-5 bg-black/82 select-none font-sans"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
            transition={{
              duration: prefersReduced ? 0.01 : 0.16,
              ease: MOTION_EASING_ARRAY.easeOut,
            }}
            className="relative w-full max-w-[980px] max-h-[90dvh] flex flex-col"
          >
            <div
              aria-hidden="true"
              className="hidden sm:block pointer-events-none absolute inset-0 translate-x-[7px] translate-y-[7px] bg-foreground/15 border border-foreground/30 p-slash-bg p-cut"
            />

            <div className="relative bg-card border-2 border-foreground p-cut flex flex-col max-h-[90dvh] overflow-hidden shadow-2xl">
              <BrandLogo className="pointer-events-none absolute -right-14 -bottom-16 w-64 h-64 text-foreground/[0.035] -rotate-[12deg]" />

              {/* Header */}
              <header className="relative z-10 flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-background p-halftone border-b-2 border-foreground shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="p-skew w-8 h-8 bg-foreground text-background flex items-center justify-center shrink-0 p-hard-shadow-sm">
                    <GiUpgrade className="w-4 h-4 p-unskew" />
                  </span>
                  <div className="min-w-0">
                    <span className="block font-mono text-[9.5px] font-bold uppercase tracking-[0.18em] text-muted-foreground leading-none">
                      My Vault
                    </span>
                    <h2 className="text-[17px] sm:text-[20px] font-black italic uppercase tracking-tight text-foreground leading-tight truncate">
                      Trade Finder
                    </h2>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Trade Finder"
                  className="game-diamond w-8 h-8 bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 text-white flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-transform"
                >
                  <X className="w-4 h-4 game-undiamond" />
                </button>
              </header>

              {/* Split Body */}
              <div className="relative z-10 flex-1 min-h-0 overflow-y-auto md:overflow-hidden flex flex-col md:grid md:grid-cols-[36%_64%]">
                {/* Left Column: Pick Offer */}
                <div className="border-b md:border-b-0 md:border-r border-border-strong bg-background/75 p-4 flex flex-col gap-3 min-h-0 md:overflow-hidden">
                  <div className="flex items-center justify-between gap-2 shrink-0">
                    <span className="font-mono text-[10px] font-black uppercase tracking-[0.15em] text-muted-foreground">
                      1. Pick From Vault
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => quickPickTop(1)}
                        className="px-2 py-0.5 bg-card hover:bg-foreground hover:text-background border border-border-strong font-mono text-[9px] font-bold uppercase cursor-pointer"
                      >
                        Top 1
                      </button>
                      <button
                        type="button"
                        onClick={() => quickPickTop(2)}
                        className="px-2 py-0.5 bg-card hover:bg-foreground hover:text-background border border-border-strong font-mono text-[9px] font-bold uppercase cursor-pointer"
                      >
                        Top 2
                      </button>
                      {selectedOffer.entries.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic("light");
                            setSelectedQtyById({});
                          }}
                          className="px-2 py-0.5 text-muted-foreground hover:text-foreground font-mono text-[9px] font-bold uppercase cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Selected Offer Summary */}
                  <div className="p-cut-sm bg-card border-2 border-foreground p-3 shrink-0 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="block font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                        Your Offer ({selectedOffer.totalUnits} unit
                        {selectedOffer.totalUnits === 1 ? "" : "s"} · Liq{" "}
                        {selectedOffer.liqLabel})
                      </span>
                      <span className="font-mono text-[20px] font-black italic text-foreground tabular-nums leading-tight">
                        {selectedOffer.total.toLocaleString()}
                      </span>
                    </div>
                    {selectedOffer.entries.length > 0 && (
                      <div className="flex -space-x-2 shrink-0">
                        {selectedOffer.entries.slice(0, 3).map((e) => (
                          <div
                            key={e.item.unit_id}
                            className="relative w-8 h-8 rounded-[2px] bg-muted border-2 border-card overflow-hidden shrink-0"
                            title={`${e.qty}x ${e.item.master.name}`}
                          >
                            <UnitAvatar
                              unitId={e.item.master.id}
                              unitName={e.item.master.name}
                              imageUrl={e.item.master.imageUrl}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Search inside Vault */}
                  <div className="relative shrink-0">
                    <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={vaultQuery}
                      onChange={(e) => setVaultQuery(e.target.value)}
                      placeholder="Filter your Vault units..."
                      className="w-full h-8 pl-8 pr-7 bg-card border border-border-strong focus:border-foreground rounded-[2px] text-[12px] text-foreground placeholder:text-muted-foreground outline-none"
                    />
                    {vaultQuery && (
                      <button
                        type="button"
                        onClick={() => setVaultQuery("")}
                        aria-label="Clear Vault search"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Vault Unit Picker List */}
                  {unlockedVaultItems.length === 0 ? (
                    <div className="p-4 bg-card border border-border-strong text-center flex flex-col items-center gap-2">
                      <GiChest className="w-6 h-6 text-muted-foreground" />
                      <p className="text-[12px] text-muted-foreground leading-relaxed">
                        Add or unlock priced units in your Vault to generate
                        trade ideas.
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-1.5 max-h-[220px] md:max-h-none md:flex-1 overflow-y-auto custom-scrollbar pr-0.5">
                      {filteredVaultItems.map((item) => {
                        const selQty = selectedQtyById[item.unit_id] || 0;
                        const isSelected = selQty > 0;
                        const unitVal = getUnitConservativeValue(item.master);
                        const tKey = getTier(item.master);
                        const tColor =
                          TIER_CONFIG[tKey]?.badgeColor || "#71717a";
                        return (
                          <div
                            key={item.unit_id}
                            className={`flex items-center justify-between gap-2 p-2 rounded-[2px] border transition-colors ${
                              isSelected
                                ? "bg-card border-foreground"
                                : "bg-card/65 border-border hover:border-border-strong"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => toggleVaultUnit(item)}
                              className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                            >
                              <div className="relative w-9 h-9 rounded-[2px] bg-muted border border-border-strong overflow-hidden shrink-0">
                                <UnitAvatar
                                  unitId={item.master.id}
                                  unitName={item.master.name}
                                  imageUrl={item.master.imageUrl}
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span
                                    className="w-2 h-2 rotate-45 shrink-0"
                                    style={{ backgroundColor: tColor }}
                                  />
                                  <span className="text-[12px] font-black italic uppercase tracking-tight text-foreground truncate">
                                    {item.master.name}
                                  </span>
                                </div>
                                <span className="block font-mono text-[10px] text-muted-foreground tabular-nums">
                                  {unitVal.toLocaleString()} · Owned ×
                                  {item.quantity} · {getLiqShort(item.master.liquidity)}
                                </span>
                              </div>
                            </button>

                            {isSelected ? (
                              <div className="inline-flex items-center border border-foreground bg-background rounded-[2px] shrink-0">
                                <button
                                  type="button"
                                  onClick={() => adjustVaultQty(item, -1)}
                                  aria-label={`Use fewer ${item.master.name}`}
                                  className="w-6 h-6 flex items-center justify-center text-foreground hover:bg-muted cursor-pointer"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="px-1.5 font-mono text-[11px] font-black tabular-nums text-foreground">
                                  {selQty}
                                </span>
                                <button
                                  type="button"
                                  disabled={selQty >= item.quantity}
                                  onClick={() => adjustVaultQty(item, 1)}
                                  aria-label={`Use more ${item.master.name}`}
                                  className="w-6 h-6 flex items-center justify-center text-foreground hover:bg-muted disabled:opacity-35 cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => toggleVaultUnit(item)}
                                className="p-skew px-2 py-1 bg-background hover:bg-foreground hover:text-background border border-border-strong font-mono text-[9.5px] font-black uppercase cursor-pointer shrink-0"
                              >
                                <span className="p-unskew block">Add</span>
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Right Column: Goals, Filters & Suggestions */}
                <div className="p-4 sm:p-5 flex flex-col gap-3 min-h-0 md:overflow-hidden">
                  <div className="flex flex-col gap-2.5 shrink-0">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-black uppercase tracking-[0.15em] text-muted-foreground">
                        2. Pick Your Goal
                      </span>
                      <div className="flex items-center gap-1.5">
                        {(
                          [
                            { id: "upgrade" as const, label: "Upgrade" },
                            { id: "swap" as const, label: "Even Swap" },
                            { id: "split" as const, label: "Break Down" },
                          ] as const
                        ).map((t) => {
                          const active = goal === t.id;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => {
                                triggerHaptic("light");
                                setGoal(t.id);
                              }}
                              className={`p-skew px-3 py-1 border text-[10.5px] font-black italic uppercase tracking-wider cursor-pointer transition-colors ${
                                active
                                  ? "bg-foreground text-background border-foreground p-hard-shadow-sm"
                                  : "bg-background text-muted-foreground border-border-strong hover:text-foreground hover:border-foreground"
                              }`}
                            >
                              <span className="p-unskew block">{t.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Smart Filter Strip */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {goal === "upgrade" &&
                        RANGE_PRESETS.map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => {
                              triggerHaptic("light");
                              setRangePreset(r.id);
                            }}
                            className={`px-2 py-0.5 border font-mono text-[9.5px] font-bold uppercase cursor-pointer transition-colors ${
                              rangePreset === r.id
                                ? "bg-foreground/15 text-foreground border-foreground"
                                : "bg-background text-muted-foreground border-border hover:border-border-strong"
                            }`}
                          >
                            {r.label}
                          </button>
                        ))}

                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic("light");
                          setLiquidOnly((v) => !v);
                        }}
                        className={`px-2 py-0.5 border font-mono text-[9.5px] font-bold uppercase cursor-pointer transition-colors ${
                          liquidOnly
                            ? "bg-foreground text-background border-foreground"
                            : "bg-background text-muted-foreground border-border hover:border-border-strong"
                        }`}
                      >
                        Good Demand Only
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic("light");
                          setHideDropping((v) => !v);
                        }}
                        className={`px-2 py-0.5 border font-mono text-[9.5px] font-bold uppercase cursor-pointer transition-colors ${
                          hideDropping
                            ? "bg-foreground text-background border-foreground"
                            : "bg-background text-muted-foreground border-border hover:border-border-strong"
                        }`}
                      >
                        Hide Dropping
                      </button>

                      {wishlistItems.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic("light");
                            setWishlistOnly((v) => !v);
                          }}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 border font-mono text-[9.5px] font-bold uppercase cursor-pointer transition-colors ${
                            wishlistOnly
                              ? "bg-[#fbbf24] text-black border-[#fbbf24]"
                              : "bg-background text-muted-foreground border-border hover:border-border-strong"
                          }`}
                        >
                          <Star className="w-2.5 h-2.5" />
                          Wishlist Only
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Suggestions List */}
                  <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-0.5 flex flex-col gap-2.5">
                    {selectedOffer.total <= 0 ? (
                      <div className="p-6 bg-background border border-dashed border-border-strong text-center text-[12px] text-muted-foreground">
                        Pick at least 1 unit on the left to see trade matches.
                      </div>
                    ) : results.length === 0 ? (
                      <div className="p-6 bg-background border border-dashed border-border-strong text-center flex flex-col items-center gap-2 text-[12px] text-muted-foreground">
                        <span>
                          No{" "}
                          {goal === "upgrade"
                            ? "upgrades"
                            : goal === "swap"
                            ? "even swaps"
                            : "clean splits"}{" "}
                          found near {selectedOffer.total.toLocaleString()} with
                          these filters.
                        </span>
                        <div className="flex items-center gap-2 flex-wrap justify-center mt-1">
                          {liquidOnly && (
                            <button
                              type="button"
                              onClick={() => setLiquidOnly(false)}
                              className="px-2.5 py-1 bg-card border border-border-strong hover:border-foreground text-foreground font-mono text-[10px] font-bold uppercase cursor-pointer"
                            >
                              Include Low Liq
                            </button>
                          )}
                          {wishlistOnly && (
                            <button
                              type="button"
                              onClick={() => setWishlistOnly(false)}
                              className="px-2.5 py-1 bg-card border border-border-strong hover:border-foreground text-foreground font-mono text-[10px] font-bold uppercase cursor-pointer"
                            >
                              Show All Units
                            </button>
                          )}
                          {goal === "upgrade" && rangePreset !== "stretch" && (
                            <button
                              type="button"
                              onClick={() => setRangePreset("stretch")}
                              className="px-2.5 py-1 bg-card border border-border-strong hover:border-foreground text-foreground font-mono text-[10px] font-bold uppercase cursor-pointer"
                            >
                              Try Reach (+25%)
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      results.map((pkg) => {
                        const primaryTarget = pkg.targets[0].unit;
                        const absDiff = Math.abs(pkg.diff);
                        const balanceLabel =
                          absDiff <= selectedOffer.total * 0.02
                            ? "Even Value"
                            : pkg.diff > 0
                            ? `Need +${absDiff.toLocaleString()} add`
                            : `+${absDiff.toLocaleString()} overpay`;

                        return (
                          <div
                            key={pkg.id}
                            className="p-cut-sm bg-background border border-border-strong hover:border-foreground p-3 flex flex-col gap-2.5 transition-colors"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex flex-wrap items-center gap-2.5 min-w-0 flex-1">
                                {pkg.targets.map((entry, idx) => {
                                  const tKey = getTier(entry.unit);
                                  const tColor =
                                    TIER_CONFIG[tKey]?.badgeColor || "#71717a";
                                  const statusCfg = entry.unit.status
                                    ? GRID_STATUS_CFG[
                                        entry.unit
                                          .status as keyof typeof GRID_STATUS_CFG
                                      ]
                                    : null;
                                  return (
                                    <div
                                      key={`${entry.unit.id}-${idx}`}
                                      className="flex items-center gap-2 min-w-0"
                                    >
                                      {idx > 0 && (
                                        <span className="font-mono text-[12px] font-black text-muted-foreground">
                                          +
                                        </span>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          triggerHaptic("light");
                                          openHistoryModal(entry.unit.id);
                                        }}
                                        className="flex items-center gap-2.5 text-left group/t cursor-pointer min-w-0"
                                      >
                                        <div className="relative w-11 h-11 rounded-[2px] bg-muted border border-border-strong overflow-hidden shrink-0">
                                          <UnitAvatar
                                            unitId={entry.unit.id}
                                            unitName={entry.unit.name}
                                            imageUrl={entry.unit.imageUrl}
                                          />
                                          {entry.qty > 1 && (
                                            <span className="absolute bottom-0 right-0 px-1 bg-foreground text-background font-mono text-[8.5px] font-black leading-tight z-20">
                                              ×{entry.qty}
                                            </span>
                                          )}
                                        </div>
                                        <div className="min-w-0">
                                          <div className="flex items-center gap-1.5 flex-wrap">
                                            <span
                                              className="w-2 h-2 rotate-45 shrink-0"
                                              style={{
                                                backgroundColor: tColor,
                                              }}
                                            />
                                            <span className="text-[13px] font-black italic uppercase tracking-tight text-foreground group-hover/t:underline truncate">
                                              {entry.qty > 1
                                                ? `${entry.qty}x `
                                                : ""}
                                              {entry.unit.name}
                                            </span>
                                            {wishlistIdSet.has(
                                              entry.unit.id
                                            ) && (
                                              <span className="px-1.5 py-[1px] bg-[#fbbf24] text-black font-mono text-[8px] font-black uppercase">
                                                Wishlist
                                              </span>
                                            )}
                                          </div>
                                          <div className="flex items-center gap-1.5 text-[10px] font-mono text-muted-foreground mt-0.5">
                                            <span>
                                              {getUnitConservativeValue(
                                                entry.unit
                                              ).toLocaleString()}
                                              {entry.qty > 1 ? " ea" : ""}
                                            </span>
                                            <span>·</span>
                                            <span>
                                              Liq{" "}
                                              {getLiqShort(
                                                entry.unit.liquidity
                                              )}
                                            </span>
                                            {statusCfg && (
                                              <>
                                                <span>·</span>
                                                <span>{statusCfg.label}</span>
                                              </>
                                            )}
                                          </div>
                                        </div>
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>

                              <div className="text-right shrink-0">
                                <span className="block font-mono text-[15px] font-black italic text-foreground tabular-nums leading-tight">
                                  {pkg.targetTotal.toLocaleString()}
                                </span>
                                <span
                                  className={`block font-mono text-[10px] font-bold tabular-nums mt-0.5 ${
                                    absDiff <= selectedOffer.total * 0.02
                                      ? "text-success"
                                      : pkg.diff > 0
                                      ? "text-[#fbbf24]"
                                      : "text-muted-foreground"
                                  }`}
                                >
                                  {balanceLabel}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-border">
                              <span className="font-mono text-[9.5px] text-muted-foreground truncate">
                                {selectedOffer.total.toLocaleString()} →{" "}
                                {pkg.targetTotal.toLocaleString()} (
                                {pkg.pctDiff >= 0 ? "+" : ""}
                                {pkg.pctDiff.toFixed(1)}%)
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    window.document.dispatchEvent(
                                      new CustomEvent("navigate", {
                                        detail: `trading-ads?q=${encodeURIComponent(primaryTarget.name)}`,
                                      })
                                    );
                                  }}
                                  className="p-skew p-hard-press px-2.5 py-1 bg-card hover:bg-foreground hover:text-background border border-border-strong hover:border-foreground text-foreground text-[10px] font-black italic uppercase tracking-wider cursor-pointer"
                                >
                                  <span className="p-unskew flex items-center gap-1">
                                    <Megaphone className="w-3 h-3" />
                                    Find Ads
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleLoadInAnalyzer(pkg)}
                                  className="p-skew p-hard-press p-hard-shadow-sm px-3 py-1 bg-foreground text-background border border-foreground text-[10.5px] font-black italic uppercase tracking-wider cursor-pointer"
                                >
                                  <span className="p-unskew flex items-center gap-1.5">
                                    <GiAbacus className="w-3.5 h-3.5" />
                                    Analyze
                                    <ArrowRight className="w-3 h-3" />
                                  </span>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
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
