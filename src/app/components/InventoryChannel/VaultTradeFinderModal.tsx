import { useState, useMemo, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  X,
  Plus,
  Minus,
  Search,
  Star,
  ChevronLeft,
  ChevronRight,
  ArrowLeftRight,
  Lock,
} from "lucide-react";
import {
  GiAbacus,
  GiChatBubble,
  GiChest,
  GiMegaphone,
  GiUpgrade,
} from "react-icons/gi";
import { MasterUnit, TradeCard } from "../../../types";
import {
  getTier,
  TIER_CONFIG,
  GRID_STATUS_CFG,
  LEVEL_TAG_META,
} from "../../../data";
import {
  triggerHaptic,
  copyTextWithFallback,
  resolveSafeUsername,
} from "../../../data/helpers";
import { matchesUnitSearch, filterAndRankUnits } from "../../../lib/unitSearch";
import { useUnits } from "../../../context/UnitContext";
import { useAuthStore } from "../../../store/useAuthStore";
import { useTradeStore } from "../../../store/useTradeStore";
import {
  useInventoryStore,
  InventoryItem,
} from "../../../store/useInventoryStore";
import { useTradeFinderStore } from "../../../store/useTradeFinderStore";
import { useHistoryModalStore } from "../../../store/useHistoryModalStore";
import { useAdInteractionStore } from "../../../store/useAdInteractionStore";
import { useToastStore } from "../../../store/useToastStore";
import { safeOpenExternal } from "../../../store/useExternalLinkStore";
import { UnitAvatar } from "../shared/UnitAvatar";
import { UserAvatar } from "../shared/UserAvatar";
import { BrandLogo } from "../shared/BrandLogo";
import { getUnitConservativeValue } from "./inventoryUtils";
import {
  FinderUnitSlot,
  OfferArchetype,
  SuggestedAdd,
  TradeFinderOffer,
  ARCHETYPE_LABELS,
  computeSlotsSummary,
  formatOfferForClipboard,
  generateCounterOffersFromVault,
  generateTargetedTradeOffers,
  getLiqShort,
  isOwnerChoiceUnit,
  isTradableMarketUnit,
  resolveTradeCardsToSlots,
  roundNiceAddAmount,
} from "../../../lib/tradeFinderEngine";
import {
  usePrefersReducedMotion,
  MOTION_EASING_ARRAY,
} from "../../../lib/motionTokens";

const MAX_BLOCK_SLOTS = 5;

interface ResolvedPickerItem {
  unit_id: string;
  quantity: number;
  is_pinned: boolean;
  master: MasterUnit;
  val: number;
}

function resolveInventoryList(
  rawItems: InventoryItem[],
  unitMap: Map<string, MasterUnit>
): {
  unlocked: ResolvedPickerItem[];
  lockedCount: number;
  unlockedTotal: number;
} {
  const unlocked: ResolvedPickerItem[] = [];
  let lockedCount = 0;
  let unlockedTotal = 0;

  for (const item of rawItems) {
    if (item.quantity <= 0) continue;
    const master = unitMap.get(item.unit_id);
    if (!master) continue;
    if (item.is_pinned) {
      lockedCount += 1;
      continue;
    }
    const val = getUnitConservativeValue(master);
    if (val <= 0 && !isOwnerChoiceUnit(master)) continue;
    unlockedTotal += val * item.quantity;
    unlocked.push({
      unit_id: item.unit_id,
      quantity: item.quantity,
      is_pinned: false,
      master,
      val,
    });
  }

  unlocked.sort((a, b) => b.val - a.val);
  return { unlocked, lockedCount, unlockedTotal };
}

function formatSpreadText(diff: number, pctDiff: number): string {
  if (Math.abs(diff) < 1) return "EVEN";
  const sign = diff > 0 ? "+" : "";
  return `${sign}${Math.round(diff).toLocaleString()} (${sign}${pctDiff.toFixed(
    1
  )}%)`;
}

function formatShortVerdict(offer: TradeFinderOffer): string {
  if (offer.suggestedAdd) {
    return offer.suggestedAdd.label.toUpperCase();
  }
  if (Math.abs(offer.diff) < 1) return "EVEN";
  if (offer.diff > 0) return `+${offer.pctDiff.toFixed(1)}% WIN`;
  return `${offer.pctDiff.toFixed(1)}%`;
}

function SuggestedAddRow({
  add,
  onInspect,
}: {
  add: SuggestedAdd;
  onInspect?: (unitId: string) => void;
}) {
  const isAsk = add.side === "get";
  const accentColor = isAsk ? "#10b981" : "#FAA61A";
  return (
    <div
      className="relative shrink-0 overflow-hidden w-full min-h-[74px] sm:min-h-[80px] bg-background border border-border-strong px-3.5 sm:px-4 py-3 flex items-center gap-3.5"
      style={{
        backgroundImage: `linear-gradient(95deg, ${accentColor}12 0%, transparent 52%)`,
      }}
    >
      <div
        className={`w-12 h-12 sm:w-14 sm:h-14 shrink-0 flex items-center justify-center bg-card border border-border-strong font-mono font-black text-xl ${
          isAsk ? "text-[#10b981]" : "text-[#FAA61A]"
        }`}
      >
        +
      </div>

      <div className="flex-1 min-w-0 flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`text-[15px] sm:text-[16px] font-black italic uppercase tracking-tight leading-none font-mono tabular-nums ${
              isAsk ? "text-[#10b981]" : "text-[#FAA61A]"
            }`}
          >
            ~{add.amount.toLocaleString()} {add.amount >= 2500 ? "Adds" : "Add"}
          </span>
          <span className="p-skew px-2 py-[2px] bg-card border border-border-strong text-[9.5px] font-mono font-black uppercase tracking-wider text-muted-foreground">
            <span className="p-unskew block">
              {isAsk ? "Ask On Top" : "From Your Side"}
            </span>
          </span>
        </div>

        <span className="text-[12px] text-muted-foreground leading-snug">
          {add.hint}
        </span>

        {add.examples.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-[10.5px] font-mono text-muted-foreground uppercase mr-0.5">
              e.g.
            </span>
            {add.examples.map((ex) => (
              <button
                key={ex.id}
                type="button"
                onClick={() => {
                  if (!onInspect) return;
                  triggerHaptic("light");
                  onInspect(ex.id);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-card border border-border-strong hover:border-foreground text-[11px] font-bold text-foreground cursor-pointer transition-colors"
                title={`View ${ex.name} history`}
              >
                <span className="truncate max-w-[140px]">{ex.name}</span>
                <span className="font-mono text-[10.5px] text-muted-foreground tabular-nums">
                  {getUnitConservativeValue(ex).toLocaleString()}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <span
        aria-hidden="true"
        className="absolute left-0 right-0 bottom-0 h-[2px] pointer-events-none"
        style={{
          background: `linear-gradient(90deg, ${accentColor} 0%, transparent 100%)`,
        }}
      />
    </div>
  );
}

function AssetRowBar({
  slot,
  isWishlisted,
  onInspect,
}: {
  slot: FinderUnitSlot;
  isLead?: boolean;
  isWishlisted: boolean;
  onInspect?: (unitId: string) => void;
}) {
  const unit = slot.unit;
  const val = getUnitConservativeValue(unit);
  const subtotal = val * slot.qty;
  const isOC = isOwnerChoiceUnit(unit);
  const tier = getTier(unit);
  const tierColor = TIER_CONFIG[tier]?.badgeColor || "#71717a";
  const statusCfg = unit.status
    ? GRID_STATUS_CFG[unit.status as keyof typeof GRID_STATUS_CFG]
    : undefined;
  const liqShort = getLiqShort(unit.liquidity);
  const levelMeta = slot.levelTag ? LEVEL_TAG_META[slot.levelTag] : undefined;

  return (
    <button
      type="button"
      onClick={() => {
        if (!onInspect) return;
        triggerHaptic("light");
        onInspect(unit.id);
      }}
      className="group relative shrink-0 overflow-hidden w-full min-h-[74px] sm:min-h-[80px] px-3.5 sm:px-4 py-3 flex items-center gap-3.5 text-left bg-background border border-border-strong hover:border-foreground hover:bg-popover transition-colors duration-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground"
      style={{
        backgroundImage: `linear-gradient(95deg, ${tierColor}14 0%, transparent 55%)`,
      }}
      title={`View ${unit.name} value history`}
    >
      {/* Portrait container (MUST stay relative for UnitAvatar absolute img) */}
      <div className="relative w-12 h-12 sm:w-14 sm:h-14 shrink-0 overflow-hidden border border-border-strong bg-muted">
        <UnitAvatar
          unitId={unit.id}
          unitName={unit.name}
          imageUrl={unit.imageUrl}
          fallbackClassName="absolute inset-0 flex items-center justify-center text-[11px] font-black text-white z-0"
        />
        {levelMeta && slot.levelTag && (
          <span
            className="absolute bottom-0.5 left-0.5 z-30 px-1 py-[0.5px] text-[9px] font-mono font-black leading-none border"
            style={{
              backgroundColor: levelMeta.bg,
              color: levelMeta.text,
              borderColor: levelMeta.border,
            }}
          >
            {slot.levelTag}
          </span>
        )}
        {slot.qty > 1 && (
          <span className="absolute top-0.5 right-0.5 z-30 px-1.5 py-[1px] bg-black/85 text-white font-mono text-[10px] font-black leading-none border border-white/25 tabular-nums">
            ×{slot.qty}
          </span>
        )}
      </div>

      <div className="flex-1 min-w-0 flex flex-col justify-center gap-1.5">
        {/* Top Row: Name | Tier | Original Status Tag */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
          <span className="text-[14.5px] sm:text-[16px] font-black italic uppercase tracking-tight text-foreground truncate max-w-full leading-none">
            {unit.name}
          </span>
          <span className="text-[10.5px] font-mono font-black uppercase px-1.5 py-[2px] bg-muted text-foreground shrink-0 leading-none">
            {tier}
          </span>
          {statusCfg && (
            <span
              className="game-skew inline-flex items-center px-1.5 py-[2px] border shrink-0"
              style={{
                background: statusCfg.bg,
                borderColor: statusCfg.border,
              }}
            >
              <span className="game-unskew game-text-outline text-[9px] font-black uppercase tracking-wider text-white leading-none">
                {statusCfg.label}
              </span>
            </span>
          )}
          {isWishlisted && (
            <Star
              className="w-3.5 h-3.5 shrink-0 fill-current text-[#d97706]"
              aria-label="Wishlisted"
            />
          )}
        </div>

        {/* Bottom Row: Clean Rarity + Demand (single value lives on the right) */}
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11.5px] sm:text-[12.5px] font-mono tabular-nums leading-none text-muted-foreground">
          <span className="flex items-baseline gap-1 shrink-0">
            <span className="text-[10px] uppercase">Rarity</span>
            <strong className="font-black text-foreground">
              {unit.rarity > 0 ? unit.rarity : "-"}
            </strong>
          </span>

          <span className="opacity-40">·</span>
          <span className="flex items-center gap-1.5 shrink-0">
            <span className="text-[10px] uppercase">Demand</span>
            <span
              aria-hidden="true"
              className={`w-1.5 h-1.5 rotate-45 inline-block shrink-0 ${
                liqShort === "High"
                  ? "bg-success"
                  : liqShort === "Low"
                  ? "bg-destructive"
                  : "bg-muted-foreground/60"
              }`}
            />
            <strong
              className={`font-black uppercase ${
                liqShort === "High"
                  ? "text-success"
                  : liqShort === "Low"
                  ? "text-destructive"
                  : "text-foreground"
              }`}
            >
              {liqShort}
            </strong>
          </span>
        </div>
      </div>

      {/* Single Right-Side Value Callout (always visible on all screen sizes) */}
      <div className="flex flex-col items-end justify-center shrink-0 pl-2 font-mono tabular-nums">
        <span className="text-[15px] sm:text-[16.5px] font-black italic text-foreground leading-none">
          {isOC ? "O/C" : subtotal.toLocaleString()}
        </span>
        {slot.qty > 1 && !isOC && (
          <span className="text-[10px] text-muted-foreground mt-1">
            {val.toLocaleString()} ea
          </span>
        )}
      </div>

      {/* Fading tier underline matching Value List unit cards */}
      <span
        aria-hidden="true"
        className="absolute left-0 right-0 bottom-0 h-[2px] pointer-events-none"
        style={{
          background: `linear-gradient(90deg, ${tierColor} 0%, transparent 100%)`,
        }}
      />
    </button>
  );
}

export function VaultTradeFinderModal() {
  const prefersReduced = usePrefersReducedMotion();
  const { units: allUnits } = useUnits();

  const isOpen = useTradeFinderStore((s) => s.isOpen);
  const mode = useTradeFinderStore((s) => s.mode);
  const seedUnitIds = useTradeFinderStore((s) => s.seedUnitIds);
  const targetUser = useTradeFinderStore((s) => s.targetUser);
  const targetAdId = useTradeFinderStore((s) => s.targetAdId);
  const targetItems = useTradeFinderStore((s) => s.targetItems);
  const otherVaultItems = useTradeFinderStore((s) => s.otherVaultItems);
  const close = useTradeFinderStore((s) => s.close);

  const profile = useAuthStore((s) => s.profile);
  const loginWithDiscord = useAuthStore((s) => s.loginWithDiscord);

  const myVaultItems = useInventoryStore((s) => s.items);
  const myWishlistItems = useInventoryStore((s) => s.wishlistItems);
  const isInvLoading = useInventoryStore((s) => s.isLoading);
  const fetchInventory = useInventoryStore((s) => s.fetchInventory);
  const setViewingUser = useInventoryStore((s) => s.setViewingUser);

  const overwrite = useTradeStore((s) => s.overwrite);
  const setComposerOpen = useTradeStore((s) => s.setComposerOpen);
  const openHistoryModal = useHistoryModalStore((s) => s.openModal);
  const openAdContext = useAdInteractionStore((s) => s.openAdContext);
  const addToast = useToastStore((s) => s.addToast);

  // Stage 1 ("pick") vs Stage 2 ("results")
  const [stage, setStage] = useState<"pick" | "results">("pick");
  // Left selection: Your Offer (self_vault) OR Target units from another user's Vault (other_vault)
  const [selectedQtyById, setSelectedQtyById] = useState<
    Record<string, number>
  >({});
  // Right selection (self_vault only): Optional specific units the user WANTS to trade for!
  const [wantedQtyById, setWantedQtyById] = useState<Record<string, number>>(
    {}
  );
  // Optional anchored Vault unit(s) in counter_offer / other_vault mode ("Include my unit...")
  const [pinnedGiveIds, setPinnedGiveIds] = useState<string[]>([]);
  const [showIncludeBar, setShowIncludeBar] = useState(false);

  const [pickerQuery, setPickerQuery] = useState("");
  const [wantQuery, setWantQuery] = useState("");
  const [archetypeFilter, setArchetypeFilter] = useState<
    "all" | OfferArchetype
  >("all");
  const [hideDropping, setHideDropping] = useState(true);
  const [liquidOnly, setLiquidOnly] = useState(false);
  const [offerIndex, setOfferIndex] = useState(0);
  const [hasTriggeredInvSync, setHasTriggeredInvSync] = useState(false);

  const unitMap = useMemo(() => {
    const m = new Map<string, MasterUnit>();
    for (const u of allUnits) m.set(u.id, u);
    return m;
  }, [allUnits]);

  const wishlistIdSet = useMemo(
    () => new Set(myWishlistItems.map((w) => w.unit_id)),
    [myWishlistItems]
  );

  const tradableMarketUnits = useMemo(
    () =>
      allUnits
        .filter(isTradableMarketUnit)
        .sort(
          (a, b) =>
            getUnitConservativeValue(b) - getUnitConservativeValue(a)
        ),
    [allUnits]
  );

  useEffect(() => {
    if (!isOpen) {
      setHasTriggeredInvSync(false);
      return;
    }
    if (profile?.id && myVaultItems.length === 0 && !hasTriggeredInvSync) {
      setHasTriggeredInvSync(true);
      void fetchInventory(profile.id, false);
    }
  }, [
    isOpen,
    profile?.id,
    myVaultItems.length,
    hasTriggeredInvSync,
    fetchInventory,
  ]);

  const myResolved = useMemo(
    () => resolveInventoryList(myVaultItems, unitMap),
    [myVaultItems, unitMap]
  );

  const otherResolved = useMemo(
    () => resolveInventoryList(otherVaultItems, unitMap),
    [otherVaultItems, unitMap]
  );

  const pickerPool = mode === "other_vault" ? otherResolved : myResolved;

  useEffect(() => {
    if (!isOpen) return;
    setPickerQuery("");
    setWantQuery("");
    setWantedQtyById({});
    setPinnedGiveIds([]);
    setShowIncludeBar(false);
    setArchetypeFilter("all");
    setOfferIndex(0);
    setHideDropping(mode === "self_vault");
    setLiquidOnly(false);

    if (mode === "counter_offer") {
      setStage("results");
      setSelectedQtyById({});
      return;
    }

    const pool =
      mode === "other_vault" ? otherResolved.unlocked : myResolved.unlocked;
    const next: Record<string, number> = {};
    if (seedUnitIds.length > 0) {
      for (const id of seedUnitIds.slice(0, MAX_BLOCK_SLOTS)) {
        const found = pool.find((p) => p.unit_id === id);
        if (found) next[id] = 1;
      }
      setSelectedQtyById(next);
      setStage(Object.keys(next).length > 0 ? "results" : "pick");
    } else {
      if (pool.length >= 2 && mode === "self_vault") {
        next[pool[0].unit_id] = 1;
        next[pool[1].unit_id] = 1;
      } else if (pool.length >= 1) {
        next[pool[0].unit_id] = 1;
      }
      setSelectedQtyById(next);
      setStage("pick");
    }
  }, [isOpen, mode, seedUnitIds, myResolved.unlocked, otherResolved.unlocked]);

  const filteredPickerItems = useMemo(() => {
    const q = pickerQuery.trim();
    const list = pickerPool.unlocked.filter(
      (i) => !(mode === "self_vault" && (wantedQtyById[i.unit_id] || 0) > 0)
    );
    if (!q) return list;
    return list.filter((i) => matchesUnitSearch(i.master, q));
  }, [pickerPool.unlocked, pickerQuery, mode, wantedQtyById]);

  const pickedSlots = useMemo<FinderUnitSlot[]>(() => {
    const out: FinderUnitSlot[] = [];
    for (const item of pickerPool.unlocked) {
      const q = selectedQtyById[item.unit_id] || 0;
      if (q <= 0) continue;
      out.push({
        unit: item.master,
        qty: Math.min(q, item.quantity),
      });
    }
    return out;
  }, [pickerPool.unlocked, selectedQtyById]);

  const wantedSlots = useMemo<FinderUnitSlot[]>(() => {
    const out: FinderUnitSlot[] = [];
    for (const [id, qty] of Object.entries(wantedQtyById)) {
      if (qty <= 0) continue;
      const master = unitMap.get(id);
      if (!master) continue;
      out.push({ unit: master, qty });
    }
    return out.sort(
      (a, b) =>
        getUnitConservativeValue(b.unit) * b.qty -
        getUnitConservativeValue(a.unit) * a.qty
    );
  }, [wantedQtyById, unitMap]);

  // Searchable "Units You Want" list (excludes anything already picked in Your Offer)
  const wantSearchResults = useMemo(() => {
    const excluded = new Set(Object.keys(selectedQtyById));
    const q = wantQuery.trim();
    if (q) {
      return filterAndRankUnits(tradableMarketUnits, q)
        .filter((u) => !excluded.has(u.id))
        .slice(0, 24);
    }
    // Default browse: Wishlist units first, then top tradable units
    const wishUnits: MasterUnit[] = [];
    const rest: MasterUnit[] = [];
    for (const u of tradableMarketUnits) {
      if (excluded.has(u.id)) continue;
      if (wishlistIdSet.has(u.id)) wishUnits.push(u);
      else if (rest.length < 20) rest.push(u);
    }
    return [...wishUnits, ...rest].slice(0, 24);
  }, [tradableMarketUnits, wantQuery, selectedQtyById, wishlistIdSet]);

  const pickedSummary = useMemo(
    () => computeSlotsSummary(pickedSlots),
    [pickedSlots]
  );

  const wantedSummary = useMemo(
    () => computeSlotsSummary(wantedSlots),
    [wantedSlots]
  );

  const counterTargetSlots = useMemo<FinderUnitSlot[]>(() => {
    if (mode === "counter_offer") {
      return resolveTradeCardsToSlots(targetItems, allUnits);
    }
    if (mode === "other_vault") {
      return pickedSlots;
    }
    return [];
  }, [mode, targetItems, allUnits, pickedSlots]);

  const counterTargetIdSet = useMemo(
    () => new Set(counterTargetSlots.map((s) => s.unit.id)),
    [counterTargetSlots]
  );

  const eligibleIncludeUnits = useMemo(
    () =>
      myResolved.unlocked.filter((i) => !counterTargetIdSet.has(i.unit_id)),
    [myResolved.unlocked, counterTargetIdSet]
  );

  const pinnedCounterGiveSlots = useMemo<FinderUnitSlot[]>(() => {
    if (mode === "self_vault" || pinnedGiveIds.length === 0) return [];
    const out: FinderUnitSlot[] = [];
    for (const id of pinnedGiveIds) {
      if (counterTargetIdSet.has(id)) continue;
      const found = myResolved.unlocked.find((i) => i.unit_id === id);
      if (found) out.push({ unit: found.master, qty: 1 });
    }
    return out;
  }, [mode, pinnedGiveIds, counterTargetIdSet, myResolved.unlocked]);

  const engineResult = useMemo(() => {
    if (!isOpen) {
      return { offers: [], fallback: null, notice: null };
    }
    if (mode === "self_vault") {
      return generateTargetedTradeOffers({
        giveSlots: pickedSlots,
        wantSlots: wantedSlots,
        myVaultItems,
        allUnits,
        isSignedIn: Boolean(profile),
        wishlistIds: wishlistIdSet,
        hideDropping,
        liquidOnly,
        maxOffers: 20,
      });
    }
    return generateCounterOffersFromVault({
      targetSlots: counterTargetSlots,
      myVaultItems,
      allUnits,
      isSignedIn: Boolean(profile),
      wishlistIds: wishlistIdSet,
      pinnedGiveSlots: pinnedCounterGiveSlots,
      hideDropping,
      maxOffers: 18,
    });
  }, [
    isOpen,
    mode,
    pickedSlots,
    wantedSlots,
    myVaultItems,
    allUnits,
    profile,
    wishlistIdSet,
    hideDropping,
    liquidOnly,
    counterTargetSlots,
    pinnedCounterGiveSlots,
  ]);

  const archetypeCounts = useMemo(() => {
    const map = new Map<OfferArchetype, number>();
    for (const offer of engineResult.offers) {
      map.set(offer.archetype, (map.get(offer.archetype) || 0) + 1);
    }
    return Array.from(map.entries());
  }, [engineResult.offers]);

  const visibleOffers = useMemo(() => {
    if (archetypeFilter === "all") return engineResult.offers;
    return engineResult.offers.filter((o) => o.archetype === archetypeFilter);
  }, [engineResult.offers, archetypeFilter]);

  useEffect(() => {
    if (offerIndex >= visibleOffers.length) {
      setOfferIndex(0);
    }
  }, [visibleOffers.length, offerIndex]);

  const activeOffer: TradeFinderOffer | null =
    visibleOffers[offerIndex] || visibleOffers[0] || null;

  const stepOffer = useCallback(
    (delta: 1 | -1) => {
      if (visibleOffers.length <= 1) return;
      triggerHaptic("light");
      setOfferIndex(
        (prev) => (prev + delta + visibleOffers.length) % visibleOffers.length
      );
    },
    [visibleOffers.length]
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      if (e.key === "Escape") {
        e.preventDefault();
        close();
        return;
      }
      if (inInput || stage !== "results" || visibleOffers.length <= 1) return;

      if (e.key === "ArrowRight" || e.key === "e" || e.key === "E") {
        e.preventDefault();
        stepOffer(1);
      } else if (e.key === "ArrowLeft" || e.key === "q" || e.key === "Q") {
        e.preventDefault();
        stepOffer(-1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, close, stage, visibleOffers.length, stepOffer]);

  const selectedSlotCount = Object.keys(selectedQtyById).length;
  const wantedSlotCount = Object.keys(wantedQtyById).length;

  const togglePickUnit = (item: ResolvedPickerItem) => {
    triggerHaptic("light");
    setSelectedQtyById((prev) => {
      if ((prev[item.unit_id] || 0) > 0) {
        const copy = { ...prev };
        delete copy[item.unit_id];
        return copy;
      }
      if (Object.keys(prev).length >= MAX_BLOCK_SLOTS) {
        addToast(`You can select up to ${MAX_BLOCK_SLOTS} unit slots.`, "info");
        return prev;
      }
      return { ...prev, [item.unit_id]: 1 };
    });
  };

  const adjustPickQty = (item: ResolvedPickerItem, delta: number) => {
    triggerHaptic("light");
    setSelectedQtyById((prev) => {
      const current = prev[item.unit_id] || 0;
      if (
        current === 0 &&
        delta > 0 &&
        Object.keys(prev).length >= MAX_BLOCK_SLOTS
      ) {
        addToast(`You can select up to ${MAX_BLOCK_SLOTS} unit slots.`, "info");
        return prev;
      }
      const nextQty = Math.max(0, Math.min(item.quantity, current + delta));
      const copy = { ...prev };
      if (nextQty === 0) delete copy[item.unit_id];
      else copy[item.unit_id] = nextQty;
      return copy;
    });
  };

  const toggleWantUnit = (unit: MasterUnit) => {
    triggerHaptic("light");
    setWantedQtyById((prev) => {
      if ((prev[unit.id] || 0) > 0) {
        const copy = { ...prev };
        delete copy[unit.id];
        return copy;
      }
      if (Object.keys(prev).length >= MAX_BLOCK_SLOTS) {
        addToast(`You can target up to ${MAX_BLOCK_SLOTS} unit slots.`, "info");
        return prev;
      }
      return { ...prev, [unit.id]: 1 };
    });
  };

  const adjustWantQty = (unitId: string, delta: number) => {
    triggerHaptic("light");
    setWantedQtyById((prev) => {
      const current = prev[unitId] || 0;
      const nextQty = Math.max(0, Math.min(3, current + delta));
      const copy = { ...prev };
      if (nextQty === 0) delete copy[unitId];
      else copy[unitId] = nextQty;
      return copy;
    });
  };

  const toggleIncludeVaultUnit = (unitId: string) => {
    triggerHaptic("light");
    setOfferIndex(0);
    setArchetypeFilter("all");
    setPinnedGiveIds((prev) => {
      if (prev.includes(unitId)) return prev.filter((id) => id !== unitId);
      if (prev.length >= 3) {
        addToast("You can pin up to 3 units to include.", "info");
        return prev;
      }
      return [...prev, unitId];
    });
  };

  const quickPickTop = (count: number) => {
    triggerHaptic("light");
    const next: Record<string, number> = {};
    pickerPool.unlocked
      .filter((i) => !(wantedQtyById[i.unit_id] > 0))
      .slice(0, Math.min(count, MAX_BLOCK_SLOTS))
      .forEach((item) => {
        next[item.unit_id] = 1;
      });
    setSelectedQtyById(next);
  };

  const slotsToTradeCards = (slots: FinderUnitSlot[]): TradeCard[] =>
    slots.map((s) => ({
      id: s.unit.id,
      name: s.unit.name,
      subtitle: s.unit.subtitle,
      value: getUnitConservativeValue(s.unit),
      qty: s.qty,
      levelTag: s.levelTag,
    }));

  const handleLoadInAnalyzer = (
    give: FinderUnitSlot[],
    get: FinderUnitSlot[],
    add?: SuggestedAdd
  ) => {
    triggerHaptic("medium");
    overwrite(slotsToTradeCards(give), slotsToTradeCards(get));
    close();
    window.dispatchEvent(new Event("open-analyzer"));
    if (add) {
      addToast(
        add.side === "get"
          ? `Loaded in Analyzer. Ask them for ${add.label} on top.`
          : `Loaded in Analyzer. Include ${add.label} from your side.`,
        "success"
      );
    } else {
      addToast("Loaded offer into Trade Analyzer.", "success");
    }
  };

  const handlePostAsLfOffers = () => {
    const sourceGive =
      stage === "results" && activeOffer ? activeOffer.give : pickedSlots;
    if (sourceGive.length === 0) return;
    triggerHaptic("medium");
    overwrite(slotsToTradeCards(sourceGive), []);
    close();
    setComposerOpen(true, "lf_offers");
    addToast("Pre-filled Taking Offers listing from your offer.", "success");
  };

  const handleFindOnBoard = (unitName: string) => {
    triggerHaptic("light");
    close();
    window.document.dispatchEvent(
      new CustomEvent("navigate", {
        detail: { channel: "trading-ads", search: unitName },
      })
    );
  };

  const handleCopyAndDmOffer = async (offer: TradeFinderOffer) => {
    triggerHaptic("medium");
    const safeName = targetUser
      ? resolveSafeUsername(targetUser.username, {
          discordId: targetUser.discordId,
          userId: targetUser.id,
        })
      : undefined;
    const message = formatOfferForClipboard(offer, safeName);
    const copied = await copyTextWithFallback(message);

    if (targetUser?.discordId) {
      addToast(
        copied
          ? `Copied offer for @${safeName || "trader"} & opening Discord...`
          : `Opening Discord profile for @${safeName || "trader"}`,
        copied ? "success" : "info"
      );
      safeOpenExternal(`https://discord.com/users/${targetUser.discordId}`);
    } else {
      addToast(
        copied
          ? "Offer message copied to clipboard!"
          : "Could not copy offer automatically.",
        copied ? "success" : "error"
      );
    }
  };

  const handleDropInThread = async (offer: TradeFinderOffer) => {
    if (!targetAdId) return;
    triggerHaptic("medium");
    const safeName = targetUser
      ? resolveSafeUsername(targetUser.username, {
          discordId: targetUser.discordId,
          userId: targetUser.id,
        })
      : undefined;
    const message = formatOfferForClipboard(offer, safeName);
    const copied = await copyTextWithFallback(message);
    close();
    openAdContext(targetAdId, profile?.id);
    addToast(
      copied
        ? "Offer copied! Paste it in the listing thread."
        : "Opened listing thread.",
      "success"
    );
  };

  const handleOpenMyVault = () => {
    triggerHaptic("light");
    setViewingUser(null, null, null);
    close();
    window.document.dispatchEvent(
      new CustomEvent("navigate", { detail: "inventory" })
    );
  };

  const isOwnListingPreview =
    mode !== "self_vault" &&
    Boolean(profile?.id && targetUser?.id && profile.id === targetUser.id);

  const safeTargetName = targetUser
    ? resolveSafeUsername(targetUser.username, {
        discordId: targetUser.discordId,
        userId: targetUser.id,
      })
    : "Trader";

  const isWaitingForOwnVault =
    mode !== "self_vault" &&
    Boolean(profile?.id) &&
    isInvLoading &&
    myVaultItems.length === 0;

  const canProceedFromPick =
    mode === "self_vault"
      ? pickedSlots.length > 0 || wantedSlots.length > 0
      : pickedSlots.length > 0;

  const stage1Hint = useMemo(() => {
    if (mode === "other_vault") {
      return "Pick 1 to 5 units you want from their Vault to see offers you can make.";
    }
    if (pickedSlots.length > 0 && wantedSlots.length > 0) {
      const gap = Math.round(pickedSummary.total - wantedSummary.total);
      if (pickedSummary.hasOC || wantedSummary.hasOC) {
        return "Owner's Choice picked: we'll treat this as a base offer and note adds to discuss.";
      }
      if (gap >= 50) {
        const nice = roundNiceAddAmount(gap);
        return `Your offer is ${gap.toLocaleString()} higher. We'll suggest ~${nice.toLocaleString()} in adds and matching units.`;
      }
      if (gap <= -50) {
        const nice = roundNiceAddAmount(Math.abs(gap));
        return `Your offer is ${Math.abs(gap).toLocaleString()} lower. We'll check your Vault for adds or suggest ~${nice.toLocaleString()}.`;
      }
      return "Both sides are evenly matched right out of the box.";
    }
    if (pickedSlots.length > 0) {
      return "We'll look for wins, fair swaps, upgrades, splits, and +add trades.";
    }
    if (wantedSlots.length > 0) {
      return "Targets picked: we'll scan your Vault for matching offers or +Add options.";
    }
    return "Pick units you're offering, units you want, or both.";
  }, [
    mode,
    pickedSlots.length,
    wantedSlots.length,
    pickedSummary.total,
    pickedSummary.hasOC,
    wantedSummary.total,
    wantedSummary.hasOC,
  ]);

  const stage1CtaLabel = useMemo(() => {
    if (mode === "other_vault") return "See Offers From My Vault";
    if (pickedSlots.length > 0 && wantedSlots.length > 0) {
      return "Build This Trade";
    }
    if (wantedSlots.length > 0) return "Match From My Vault";
    return "Find Trade Offers";
  }, [mode, pickedSlots.length, wantedSlots.length]);

  const headerModeLabel =
    mode === "self_vault"
      ? ""
      : mode === "other_vault"
      ? `OFFER ON @${safeTargetName}`
      : isOwnListingPreview
      ? "PREVIEWING YOUR LISTING"
      : `MAKE AN OFFER · @${safeTargetName}`;

  const headerTitle =
    mode === "self_vault" ? "TRADE FINDER" : "OFFER FINDER";

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="trade-finder-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, pointerEvents: "auto" }}
          exit={{ opacity: 0, pointerEvents: "none" }}
          transition={{ duration: prefersReduced ? 0.01 : 0.1 }}
          role="dialog"
          aria-modal="true"
          aria-label="Trade Finder"
          className="fixed inset-0 z-[200000] flex items-center justify-center p-0 sm:p-4 lg:p-6 bg-black/84 select-none font-sans overflow-hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 4 }}
            transition={{
              duration: prefersReduced ? 0.01 : 0.12,
              ease: MOTION_EASING_ARRAY.easeOut,
            }}
            className="relative w-full h-[100dvh] sm:h-auto sm:w-[96vw] sm:max-w-[1320px] sm:max-h-[93dvh] flex flex-col"
          >
            {/* Single solid Persona offset depth frame on desktop */}
            <div
              aria-hidden="true"
              className="hidden lg:block pointer-events-none absolute inset-0 translate-x-[8px] translate-y-[8px] bg-card border border-border-strong"
            />

            <div className="relative bg-background sm:border-2 border-foreground flex flex-col h-full sm:h-auto sm:max-h-[93dvh] overflow-hidden shadow-2xl [contain:layout_style]">
              <BrandLogo className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[380px] h-[380px] text-foreground/[0.028] rotate-[10deg]" />

              {/* TOP HEADER */}
              <header className="relative z-20 px-5 sm:px-6 lg:px-7 py-4 bg-card border-b border-border-strong shrink-0">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex flex-col gap-1.5 min-w-0">
                    {headerModeLabel && (
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rotate-45 bg-[#FAA61A] inline-block shrink-0" />
                          {headerModeLabel}
                        </span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                      <h2 className="text-[22px] sm:text-[28px] font-black italic uppercase tracking-tight text-foreground leading-none">
                        {headerTitle}
                      </h2>

                      {mode !== "counter_offer" && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic("light");
                              setStage("pick");
                            }}
                            className={`p-skew px-3 py-1 text-[11px] font-mono font-black uppercase tracking-wider border cursor-pointer transition-colors duration-100 ${
                              stage === "pick"
                                ? "bg-foreground text-background border-foreground"
                                : "bg-background text-muted-foreground border-border-strong hover:text-foreground hover:border-foreground"
                            }`}
                          >
                            <span className="p-unskew block">1. Setup</span>
                          </button>
                          <button
                            type="button"
                            disabled={!canProceedFromPick}
                            onClick={() => {
                              if (!canProceedFromPick) return;
                              triggerHaptic("light");
                              setStage("results");
                            }}
                            className={`p-skew px-3 py-1 text-[11px] font-mono font-black uppercase tracking-wider border cursor-pointer transition-colors duration-100 disabled:opacity-40 disabled:cursor-not-allowed ${
                              stage === "results"
                                ? "bg-foreground text-background border-foreground"
                                : "bg-background text-muted-foreground border-border-strong hover:text-foreground hover:border-foreground"
                            }`}
                          >
                            <span className="p-unskew block">2. Offers</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right: Identity Plate + Crimson Diamond Close */}
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="hidden md:flex items-center gap-2.5 px-3.5 py-1.5 bg-background border border-foreground/70">
                      {mode === "self_vault" ? (
                        <>
                          <UserAvatar
                            avatarUrl={profile?.avatar_url}
                            username={profile?.username || "Trader"}
                            discordId={profile?.discord_id}
                            className="w-8 h-8"
                          />
                          <div className="flex flex-col leading-tight">
                            <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                              Unlocked Value
                            </span>
                            <span className="font-mono text-[13.5px] font-black text-foreground tabular-nums">
                              {myResolved.unlockedTotal.toLocaleString()}
                            </span>
                          </div>
                        </>
                      ) : (
                        <>
                          <UserAvatar
                            avatarUrl={targetUser?.avatarUrl}
                            username={safeTargetName}
                            discordId={targetUser?.discordId}
                            className="w-8 h-8"
                          />
                          <div className="flex flex-col leading-tight max-w-[170px]">
                            <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                              {isOwnListingPreview
                                ? "Your Listing"
                                : "Trading With"}
                            </span>
                            <span className="text-[13px] font-black italic uppercase text-foreground truncate">
                              @{safeTargetName}
                            </span>
                          </div>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={close}
                      aria-label="Close Trade Finder"
                      title="Close (Esc)"
                      className="game-diamond w-9 h-9 bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors duration-100"
                    >
                      <X className="w-4 h-4 game-undiamond" />
                    </button>
                  </div>
                </div>
              </header>

              {/* BODY */}
              <div className="relative z-10 flex-1 min-h-0 overflow-y-auto custom-scrollbar">
                {stage === "pick" && mode !== "counter_offer" ? (
                  /* ======================================================
                     STAGE 1: CLEAN 2-WAY TRADE SETUP
                     ====================================================== */
                  <div className="p-4 sm:p-6 lg:px-7 lg:py-6 flex flex-col gap-4 sm:gap-5">
                    <div
                      className={`grid grid-cols-1 ${
                        mode === "self_vault"
                          ? "lg:grid-cols-2"
                          : "lg:grid-cols-[1.15fr_0.85fr]"
                      } gap-4 sm:gap-5 items-start`}
                    >
                      {/* LEFT PANEL: YOUR OFFER (self_vault) OR TARGET UNITS (other_vault) */}
                      <section className="bg-card border border-border-strong p-4 sm:p-5 flex flex-col gap-3.5">
                        <div className="flex items-center justify-between gap-3 border-b border-border-strong pb-3">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="p-skew bg-foreground text-background px-2.5 py-0.5 text-[10.5px] font-mono font-black uppercase tracking-wider shrink-0">
                              <span className="p-unskew flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 bg-[#FAA61A] inline-block" />
                                {mode === "other_vault"
                                  ? `From @${safeTargetName}`
                                  : "Your Offer"}
                              </span>
                            </span>
                          </div>
                          <div className="flex items-baseline gap-2.5 font-mono shrink-0">
                            <span className="text-[10.5px] text-muted-foreground">
                              {selectedSlotCount}/{MAX_BLOCK_SLOTS}
                            </span>
                            <span className="text-[16px] font-black italic text-foreground tabular-nums">
                              {pickedSummary.total > 0
                                ? pickedSummary.total.toLocaleString()
                                : pickedSummary.hasOC
                                ? "O/C"
                                : "0"}
                            </span>
                          </div>
                        </div>

                        {/* Selected chips summary for quick removal */}
                        {pickedSlots.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {pickedSlots.map((slot) => (
                              <span
                                key={`chip-give-${slot.unit.id}`}
                                className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 bg-background text-foreground border border-border-strong text-[11.5px] font-bold"
                              >
                                <span className="truncate max-w-[140px]">
                                  {slot.qty > 1 ? `${slot.qty}× ` : ""}
                                  {slot.unit.name}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    triggerHaptic("light");
                                    setSelectedQtyById((prev) => {
                                      const copy = { ...prev };
                                      delete copy[slot.unit.id];
                                      return copy;
                                    });
                                  }}
                                  aria-label={`Remove ${slot.unit.name}`}
                                  className="w-4 h-4 flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}

                        {/* Search + Quick Picks */}
                        <div className="flex flex-col sm:flex-row gap-2">
                          <div className="relative flex-1">
                            <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="text"
                              value={pickerQuery}
                              onChange={(e) => setPickerQuery(e.target.value)}
                              placeholder={
                                mode === "other_vault"
                                  ? `Search @${safeTargetName}'s units...`
                                  : "Search your Vault units..."
                              }
                              className="w-full h-9 pl-8 pr-3 bg-background text-foreground text-[12.5px] border border-border-strong focus:border-foreground outline-none placeholder:text-muted-foreground/70"
                            />
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {[1, 2].map((n) => (
                              <button
                                key={n}
                                type="button"
                                disabled={pickerPool.unlocked.length < n}
                                onClick={() => quickPickTop(n)}
                                className="p-skew h-9 px-3 bg-background hover:bg-foreground hover:text-background text-foreground border border-border-strong hover:border-foreground text-[10px] font-mono font-black uppercase cursor-pointer transition-colors duration-100 disabled:opacity-35"
                              >
                                <span className="p-unskew block">Top {n}</span>
                              </button>
                            ))}
                            {selectedSlotCount > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  triggerHaptic("light");
                                  setSelectedQtyById({});
                                }}
                                className="p-skew h-9 px-3 bg-background hover:bg-[#b91c1c] hover:text-white text-muted-foreground border border-border-strong text-[10px] font-mono font-black uppercase cursor-pointer transition-colors duration-100"
                              >
                                <span className="p-unskew block">Clear</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {pickerPool.unlocked.length === 0 ? (
                          <div className="py-8 px-4 bg-background border border-border-strong text-center flex flex-col items-center gap-2">
                            <GiChest className="w-6 h-6 text-muted-foreground" />
                            <p className="text-[13px] font-black italic uppercase text-foreground">
                              {pickerPool.lockedCount > 0
                                ? "All Vault Units Are Locked"
                                : "No Unlocked Units Found"}
                            </p>
                            <p className="text-[12px] text-muted-foreground max-w-[300px]">
                              {pickerPool.lockedCount > 0
                                ? `Unlock units in your Vault to offer them.`
                                : mode === "other_vault"
                                ? "This Vault has no unlocked units right now."
                                : "Add units to My Vault first, or pick units you want on the right."}
                            </p>
                          </div>
                        ) : (
                          <div className="flex flex-col gap-2 max-h-[38vh] lg:max-h-[430px] overflow-y-auto custom-scrollbar pr-1">
                            {filteredPickerItems.map((item) => {
                              const qty = selectedQtyById[item.unit_id] || 0;
                              const isSelected = qty > 0;
                              const tier = getTier(item.master);
                              const tierColor =
                                TIER_CONFIG[tier]?.badgeColor || "#71717a";
                              const statusCfg = item.master.status
                                ? GRID_STATUS_CFG[
                                    item.master.status as keyof typeof GRID_STATUS_CFG
                                  ]
                                : undefined;

                              return (
                                <div
                                  key={item.unit_id}
                                  className={`relative shrink-0 overflow-hidden flex items-center gap-3 px-3 sm:px-3.5 py-2.5 sm:py-3 border transition-colors duration-100 ${
                                    isSelected
                                      ? "bg-popover text-foreground border-foreground"
                                      : "bg-background text-foreground border-border-strong hover:border-foreground"
                                  }`}
                                  style={{
                                    backgroundImage: `linear-gradient(95deg, ${tierColor}12 0%, transparent 50%)`,
                                  }}
                                >
                                  <button
                                    type="button"
                                    onClick={() => togglePickUnit(item)}
                                    className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer"
                                  >
                                    <div className="relative w-11 h-11 shrink-0 overflow-hidden border border-border-strong bg-muted">
                                      <UnitAvatar
                                        unitId={item.master.id}
                                        unitName={item.master.name}
                                        imageUrl={item.master.imageUrl}
                                        fallbackClassName="absolute inset-0 flex items-center justify-center text-[10px] font-black text-white z-0"
                                      />
                                    </div>
                                    <div className="min-w-0 flex-1 flex flex-col gap-1">
                                      <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                                        <span className="text-[13.5px] sm:text-[14.5px] font-black italic uppercase tracking-tight truncate leading-none">
                                          {item.master.name}
                                        </span>
                                        {statusCfg && (
                                          <span
                                            className="game-skew inline-flex items-center px-1.5 py-[1px] border shrink-0"
                                            style={{
                                              background: statusCfg.bg,
                                              borderColor: statusCfg.border,
                                            }}
                                          >
                                            <span className="game-unskew game-text-outline text-[8.5px] font-black uppercase text-white leading-none">
                                              {statusCfg.label}
                                            </span>
                                          </span>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-2 text-[11.5px] sm:text-[12px] font-mono tabular-nums text-muted-foreground leading-none">
                                        <strong className="text-foreground font-black">
                                          {isOwnerChoiceUnit(item.master)
                                            ? "O/C"
                                            : item.val.toLocaleString()}
                                        </strong>
                                        <span>·</span>
                                        <span>Own ×{item.quantity}</span>
                                        <span>·</span>
                                        <span>
                                          {getLiqShort(item.master.liquidity)}
                                        </span>
                                      </div>
                                    </div>
                                  </button>

                                  <div className="flex items-center gap-1 shrink-0">
                                    {isSelected && item.quantity > 1 ? (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            adjustPickQty(item, -1)
                                          }
                                          aria-label={`Decrease ${item.master.name}`}
                                          className="w-7 h-7 bg-background hover:bg-foreground hover:text-background text-foreground border border-border-strong flex items-center justify-center cursor-pointer"
                                        >
                                          <Minus className="w-3.5 h-3.5" />
                                        </button>
                                        <span className="font-mono text-[12px] font-black w-5 text-center tabular-nums">
                                          {qty}
                                        </span>
                                        <button
                                          type="button"
                                          disabled={qty >= item.quantity}
                                          onClick={() => adjustPickQty(item, 1)}
                                          aria-label={`Increase ${item.master.name}`}
                                          className="w-7 h-7 bg-background hover:bg-foreground hover:text-background text-foreground border border-border-strong flex items-center justify-center cursor-pointer disabled:opacity-35"
                                        >
                                          <Plus className="w-3.5 h-3.5" />
                                        </button>
                                      </>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => togglePickUnit(item)}
                                        className={`p-skew px-3 h-7 text-[10px] font-mono font-black uppercase border cursor-pointer transition-colors duration-100 ${
                                          isSelected
                                            ? "bg-foreground text-background border-foreground"
                                            : "bg-card text-foreground border-border-strong hover:bg-foreground hover:text-background"
                                        }`}
                                      >
                                        <span className="p-unskew block">
                                          {isSelected ? "Picked" : "Add"}
                                        </span>
                                      </button>
                                    )}
                                  </div>

                                  <span
                                    aria-hidden="true"
                                    className="absolute left-0 right-0 bottom-0 h-[2px] pointer-events-none"
                                    style={{
                                      background: `linear-gradient(90deg, ${tierColor} 0%, transparent 100%)`,
                                    }}
                                  />
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {pickerPool.lockedCount > 0 && (
                          <div className="flex items-center gap-1.5 text-[10.5px] font-mono text-muted-foreground pt-2 border-t border-border">
                            <Lock className="w-3 h-3 shrink-0" />
                            <span>
                              {pickerPool.lockedCount} locked{" "}
                              {pickerPool.lockedCount === 1 ? "unit" : "units"}{" "}
                              excluded
                            </span>
                          </div>
                        )}
                      </section>

                      {/* RIGHT PANEL: UNITS YOU WANT (self_vault) OR PREVIEW (other_vault) */}
                      {mode === "self_vault" ? (
                        <section className="bg-card border border-border-strong p-4 sm:p-5 flex flex-col gap-3.5">
                          <div className="flex items-center justify-between gap-3 border-b border-border-strong pb-3">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="p-skew bg-background text-foreground border border-border-strong px-2.5 py-0.5 text-[10.5px] font-mono font-black uppercase tracking-wider shrink-0">
                                <span className="p-unskew block">
                                  Units You Want
                                </span>
                              </span>
                              <span className="text-[11px] text-muted-foreground truncate">
                                Optional
                              </span>
                            </div>
                            <div className="flex items-baseline gap-2.5 font-mono shrink-0">
                              <span className="text-[10.5px] text-muted-foreground">
                                {wantedSlotCount}/{MAX_BLOCK_SLOTS}
                              </span>
                              <span className="text-[16px] font-black italic text-foreground tabular-nums">
                                {wantedSummary.total > 0
                                  ? wantedSummary.total.toLocaleString()
                                  : wantedSummary.hasOC
                                  ? "O/C"
                                  : "Any"}
                              </span>
                            </div>
                          </div>

                          {/* Picked Want chips */}
                          {wantedSlots.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {wantedSlots.map((slot) => (
                                <span
                                  key={`chip-want-${slot.unit.id}`}
                                  className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 bg-background text-foreground border border-border-strong text-[11.5px] font-bold"
                                >
                                  <span className="truncate max-w-[140px]">
                                    {slot.qty > 1 ? `${slot.qty}× ` : ""}
                                    {slot.unit.name}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      triggerHaptic("light");
                                      setWantedQtyById((prev) => {
                                        const copy = { ...prev };
                                        delete copy[slot.unit.id];
                                        return copy;
                                      });
                                    }}
                                    aria-label={`Remove ${slot.unit.name}`}
                                    className="w-4 h-4 flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Search any unit in the game */}
                          <div className="flex gap-2">
                            <div className="relative flex-1">
                              <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                type="text"
                                value={wantQuery}
                                onChange={(e) => setWantQuery(e.target.value)}
                                placeholder="Search any unit you want (name or anime)..."
                                className="w-full h-9 pl-8 pr-3 bg-background text-foreground text-[12.5px] border border-border-strong focus:border-foreground outline-none placeholder:text-muted-foreground/70"
                              />
                            </div>
                            {wantedSlotCount > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  triggerHaptic("light");
                                  setWantedQtyById({});
                                }}
                                className="p-skew h-9 px-3 bg-background hover:bg-[#b91c1c] hover:text-white text-muted-foreground border border-border-strong text-[10px] font-mono font-black uppercase cursor-pointer transition-colors duration-100 shrink-0"
                              >
                                <span className="p-unskew block">Clear</span>
                              </button>
                            )}
                          </div>

                          <div className="flex flex-col gap-2 max-h-[38vh] lg:max-h-[430px] overflow-y-auto custom-scrollbar pr-1">
                            {wantSearchResults.map((unit) => {
                              const qty = wantedQtyById[unit.id] || 0;
                              const isSelected = qty > 0;
                              const val = getUnitConservativeValue(unit);
                              const tier = getTier(unit);
                              const tierColor =
                                TIER_CONFIG[tier]?.badgeColor || "#71717a";
                              const statusCfg = unit.status
                                ? GRID_STATUS_CFG[
                                    unit.status as keyof typeof GRID_STATUS_CFG
                                  ]
                                : undefined;
                              const isWish = wishlistIdSet.has(unit.id);

                              return (
                                <div
                                  key={unit.id}
                                  className={`relative shrink-0 overflow-hidden flex items-center gap-3 px-3 sm:px-3.5 py-2.5 sm:py-3 border transition-colors duration-100 ${
                                    isSelected
                                      ? "bg-popover text-foreground border-foreground"
                                      : "bg-background text-foreground border-border-strong hover:border-foreground"
                                  }`}
                                  style={{
                                    backgroundImage: `linear-gradient(95deg, ${tierColor}12 0%, transparent 50%)`,
                                  }}
                                >
                                  <button
                                    type="button"
                                    onClick={() => toggleWantUnit(unit)}
                                    className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer"
                                  >
                                    <div className="relative w-11 h-11 shrink-0 overflow-hidden border border-border-strong bg-muted">
                                      <UnitAvatar
                                        unitId={unit.id}
                                        unitName={unit.name}
                                        imageUrl={unit.imageUrl}
                                        fallbackClassName="absolute inset-0 flex items-center justify-center text-[10px] font-black text-white z-0"
                                      />
                                    </div>
                                    <div className="min-w-0 flex-1 flex flex-col gap-1">
                                      <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                                        <span className="text-[13.5px] sm:text-[14.5px] font-black italic uppercase tracking-tight truncate leading-none">
                                          {unit.name}
                                        </span>
                                        {isWish && (
                                          <Star className="w-3.5 h-3.5 shrink-0 fill-current text-[#d97706]" />
                                        )}
                                        {statusCfg && (
                                          <span
                                            className="game-skew inline-flex items-center px-1.5 py-[1px] border shrink-0"
                                            style={{
                                              background: statusCfg.bg,
                                              borderColor: statusCfg.border,
                                            }}
                                          >
                                            <span className="game-unskew game-text-outline text-[8.5px] font-black uppercase text-white leading-none">
                                              {statusCfg.label}
                                            </span>
                                          </span>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-2 text-[11.5px] sm:text-[12px] font-mono tabular-nums text-muted-foreground leading-none">
                                        <strong className="text-foreground font-black">
                                          {val.toLocaleString()}
                                        </strong>
                                        <span>·</span>
                                        <span>{tier} Tier</span>
                                        <span>·</span>
                                        <span>
                                          {getLiqShort(unit.liquidity)}
                                        </span>
                                      </div>
                                    </div>
                                  </button>

                                  <div className="flex items-center gap-1 shrink-0">
                                    {isSelected ? (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            adjustWantQty(unit.id, -1)
                                          }
                                          aria-label={`Decrease ${unit.name}`}
                                          className="w-7 h-7 bg-background hover:bg-foreground hover:text-background text-foreground border border-border-strong flex items-center justify-center cursor-pointer"
                                        >
                                          <Minus className="w-3.5 h-3.5" />
                                        </button>
                                        <span className="font-mono text-[12px] font-black w-5 text-center tabular-nums">
                                          {qty}
                                        </span>
                                        <button
                                          type="button"
                                          disabled={qty >= 3}
                                          onClick={() =>
                                            adjustWantQty(unit.id, 1)
                                          }
                                          aria-label={`Increase ${unit.name}`}
                                          className="w-7 h-7 bg-background hover:bg-foreground hover:text-background text-foreground border border-border-strong flex items-center justify-center cursor-pointer disabled:opacity-35"
                                        >
                                          <Plus className="w-3.5 h-3.5" />
                                        </button>
                                      </>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => toggleWantUnit(unit)}
                                        className="p-skew px-3 h-7 text-[10px] font-mono font-black uppercase border bg-card text-foreground border-border-strong hover:bg-foreground hover:text-background cursor-pointer transition-colors duration-100"
                                      >
                                        <span className="p-unskew block">
                                          Want
                                        </span>
                                      </button>
                                    )}
                                  </div>

                                  <span
                                    aria-hidden="true"
                                    className="absolute left-0 right-0 bottom-0 h-[2px] pointer-events-none"
                                    style={{
                                      background: `linear-gradient(90deg, ${tierColor} 0%, transparent 100%)`,
                                    }}
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </section>
                      ) : (
                        /* OTHER_VAULT RIGHT PREVIEW */
                        <section className="bg-card border border-border-strong p-4 sm:p-5 flex flex-col gap-3.5">
                          <div className="flex items-center justify-between gap-2 border-b border-border-strong pb-3">
                            <span className="p-skew bg-foreground text-background px-2.5 py-0.5 text-[10px] font-mono font-black uppercase tracking-wider">
                              <span className="p-unskew block">
                                Units You Want
                              </span>
                            </span>
                            <span className="font-mono text-[16px] font-black italic text-foreground tabular-nums">
                              {pickedSummary.total > 0
                                ? pickedSummary.total.toLocaleString()
                                : pickedSummary.hasOC
                                ? "O/C"
                                : "0"}
                            </span>
                          </div>

                          <div className="flex flex-col gap-2">
                            {pickedSlots.length === 0 ? (
                              <div className="py-10 px-4 border border-dashed border-border-strong text-center text-[13px] text-muted-foreground">
                                Pick units on the left to build your offer.
                              </div>
                            ) : (
                              pickedSlots.map((slot, i) => (
                                <AssetRowBar
                                  key={`other-preview-${slot.unit.id}`}
                                  slot={slot}
                                  isLead={i === 0}
                                  isWishlisted={wishlistIdSet.has(slot.unit.id)}
                                  onInspect={(id) =>
                                    openHistoryModal(id, "value")
                                  }
                                />
                              ))
                            )}
                          </div>
                        </section>
                      )}
                    </div>

                    {/* STAGE 1 CLEAR ACTION BAR */}
                    <div className="bg-card border border-border-strong px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-[12.5px] text-foreground/90">
                        {stage1Hint}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {mode === "self_vault" &&
                          pickedSlots.length > 0 &&
                          wantedSlots.length === 0 && (
                            <button
                              type="button"
                              onClick={handlePostAsLfOffers}
                              className="p-skew h-9 px-3.5 bg-background hover:bg-foreground hover:text-background text-foreground border border-border-strong hover:border-foreground text-[11px] font-black italic uppercase tracking-wider flex items-center justify-center cursor-pointer transition-colors duration-100"
                            >
                              <span className="p-unskew flex items-center gap-1.5">
                                <GiMegaphone className="w-3.5 h-3.5" />
                                <span>Post Taking Offers</span>
                              </span>
                            </button>
                          )}

                        <button
                          type="button"
                          disabled={!canProceedFromPick}
                          onClick={() => {
                            triggerHaptic("medium");
                            setOfferIndex(0);
                            setArchetypeFilter("all");
                            setStage("results");
                          }}
                          className="p-skew h-9 px-5 bg-foreground hover:opacity-90 text-background border border-foreground text-[12px] font-black italic uppercase tracking-[0.06em] flex items-center justify-center cursor-pointer transition-opacity duration-100 disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <span className="p-unskew flex items-center gap-1.5">
                            <GiUpgrade className="w-4 h-4" />
                            <span>{stage1CtaLabel}</span>
                            <ChevronRight className="w-4 h-4" />
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : isWaitingForOwnVault ? (
                  <div className="py-20 px-6 flex flex-col items-center justify-center gap-4 text-center">
                    <div className="w-12 h-12 game-diamond bg-foreground text-background flex items-center justify-center">
                      <GiChest className="w-5 h-5 game-undiamond" />
                    </div>
                    <div className="flex flex-col gap-1">
                      <h3 className="text-[16px] font-black italic uppercase tracking-wide text-foreground">
                        Scanning Your Unlocked Vault...
                      </h3>
                      <p className="text-[12.5px] text-muted-foreground">
                        Checking your units to build matching offers.
                      </p>
                    </div>
                  </div>
                ) : engineResult.fallback &&
                  engineResult.offers.length === 0 ? (
                  /* FALLBACK VIEW */
                  <div className="p-4 sm:p-6 flex flex-col gap-4 max-w-[820px] mx-auto">
                    {counterTargetSlots.length > 0 && (
                      <div className="bg-card border border-border-strong p-3.5">
                        <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-border">
                          <span className="p-skew bg-foreground text-background px-2 py-0.5 text-[9.5px] font-mono font-black uppercase tracking-wider">
                            <span className="p-unskew block">
                              @{safeTargetName}&apos;s Offer
                            </span>
                          </span>
                          <span className="font-mono text-[13px] font-black tabular-nums text-foreground">
                            {engineResult.fallback.targetTotal
                              ? engineResult.fallback.targetTotal.toLocaleString()
                              : "O/C"}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {counterTargetSlots.map((slot) => (
                            <button
                              key={slot.unit.id}
                              type="button"
                              onClick={() =>
                                openHistoryModal(slot.unit.id, "value")
                              }
                              className="flex items-center gap-2 px-2 py-1 bg-background border border-border-strong hover:border-foreground cursor-pointer transition-colors duration-100"
                            >
                              <div className="relative w-7 h-7 overflow-hidden bg-muted shrink-0">
                                <UnitAvatar
                                  unitId={slot.unit.id}
                                  unitName={slot.unit.name}
                                  imageUrl={slot.unit.imageUrl}
                                  fallbackClassName="absolute inset-0 flex items-center justify-center text-[8.5px] font-black text-white z-0"
                                />
                              </div>
                              <span className="text-[11px] font-black italic uppercase text-foreground">
                                {slot.qty > 1 ? `${slot.qty}× ` : ""}
                                {slot.unit.name}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="relative bg-card border-2 border-foreground p-5 sm:p-6 overflow-hidden">
                      <BrandLogo className="pointer-events-none absolute -right-10 -bottom-12 w-44 h-44 text-foreground/[0.035] -rotate-[12deg]" />

                      <div className="relative z-10 flex flex-col gap-4">
                        <div className="flex items-start gap-3">
                          <span className="w-10 h-10 game-diamond bg-foreground text-background flex items-center justify-center shrink-0 mt-0.5">
                            {engineResult.fallback.code === "all_locked" ? (
                              <Lock className="w-4 h-4 game-undiamond" />
                            ) : (
                              <GiChest className="w-4 h-4 game-undiamond" />
                            )}
                          </span>
                          <div className="flex flex-col gap-1 min-w-0">
                            <span className="font-mono text-[10px] font-black uppercase tracking-[0.14em] text-muted-foreground">
                              {isOwnListingPreview
                                ? "Listing Preview"
                                : "Can't Match Yet"}
                            </span>
                            <h3 className="text-[18px] sm:text-[21px] font-black italic uppercase tracking-tight text-foreground leading-tight">
                              {engineResult.fallback.title}
                            </h3>
                            <p className="text-[13px] text-muted-foreground leading-relaxed max-w-[600px]">
                              {engineResult.fallback.message}
                            </p>
                          </div>
                        </div>

                        {(typeof engineResult.fallback.unlockedTotal ===
                          "number" ||
                          typeof engineResult.fallback.shortfall === "number" ||
                          typeof engineResult.fallback.smallestUnitValue ===
                            "number") && (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                            <div className="bg-background border border-border-strong p-3 flex flex-col">
                              <span className="font-mono text-[9.5px] uppercase tracking-wider text-muted-foreground">
                                Your Unlocked Value
                              </span>
                              <span className="font-mono text-[17px] font-black italic tabular-nums text-foreground">
                                {(
                                  engineResult.fallback.unlockedTotal || 0
                                ).toLocaleString()}
                              </span>
                            </div>

                            <div className="bg-background border border-border-strong p-3 flex flex-col">
                              <span className="font-mono text-[9.5px] uppercase tracking-wider text-muted-foreground">
                                Target Value
                              </span>
                              <span className="font-mono text-[17px] font-black italic tabular-nums text-foreground">
                                {(
                                  engineResult.fallback.targetTotal || 0
                                ).toLocaleString()}
                              </span>
                            </div>

                            <div className="bg-background border border-border-strong p-3 flex flex-col">
                              <span className="font-mono text-[9.5px] uppercase tracking-wider text-muted-foreground">
                                {engineResult.fallback.smallestUnitValue
                                  ? "Smallest Unlocked Unit"
                                  : engineResult.fallback.shortfall
                                  ? "Missing"
                                  : "Locked Value"}
                              </span>
                              <span className="font-mono text-[17px] font-black italic tabular-nums text-[#FAA61A]">
                                {engineResult.fallback.smallestUnitValue
                                  ? engineResult.fallback.smallestUnitValue.toLocaleString()
                                  : engineResult.fallback.shortfall
                                  ? `-${engineResult.fallback.shortfall.toLocaleString()}`
                                  : (
                                      engineResult.fallback.lockedTotal || 0
                                    ).toLocaleString()}
                              </span>
                            </div>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-border-strong">
                          {pinnedGiveIds.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic("light");
                                setPinnedGiveIds([]);
                              }}
                              className="p-skew h-9 px-4 bg-foreground hover:opacity-90 text-background border border-foreground text-[11px] font-black italic uppercase tracking-wider cursor-pointer"
                            >
                              <span className="p-unskew block">
                                Clear Included Units
                              </span>
                            </button>
                          )}

                          {engineResult.fallback.code === "guest" && (
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic("medium");
                                loginWithDiscord();
                              }}
                              className="p-skew h-9 px-4 bg-foreground hover:opacity-90 text-background border border-foreground text-[11.5px] font-black italic uppercase tracking-wider cursor-pointer"
                            >
                              <span className="p-unskew flex items-center gap-2">
                                Sign In With Discord
                                <ChevronRight className="w-3.5 h-3.5" />
                              </span>
                            </button>
                          )}

                          {(engineResult.fallback.code === "empty_vault" ||
                            engineResult.fallback.code === "all_locked" ||
                            engineResult.fallback.code === "same_units_only" ||
                            engineResult.fallback.code ===
                              "insufficient_value") && (
                            <button
                              type="button"
                              onClick={handleOpenMyVault}
                              className="p-skew h-9 px-4 bg-foreground hover:opacity-90 text-background border border-foreground text-[11.5px] font-black italic uppercase tracking-wider cursor-pointer"
                            >
                              <span className="p-unskew flex items-center gap-2">
                                <GiChest className="w-3.5 h-3.5" />
                                <span>
                                  {engineResult.fallback.code === "all_locked"
                                    ? "Unlock Units In My Vault"
                                    : "Go To My Vault"}
                                </span>
                              </span>
                            </button>
                          )}

                          {engineResult.closestOffer && (
                            <button
                              type="button"
                              onClick={() =>
                                handleLoadInAnalyzer(
                                  engineResult.closestOffer!.give,
                                  engineResult.closestOffer!.get,
                                  engineResult.closestOffer!.suggestedAdd
                                )
                              }
                              className="p-skew h-9 px-4 bg-foreground hover:opacity-90 text-background border border-foreground text-[11.5px] font-black italic uppercase tracking-wider cursor-pointer"
                            >
                              <span className="p-unskew flex items-center gap-2">
                                <GiAbacus className="w-3.5 h-3.5" />
                                <span>Load Closest In Analyzer</span>
                              </span>
                            </button>
                          )}

                          {mode === "self_vault" && (
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic("light");
                                setStage("pick");
                              }}
                              className="p-skew h-9 px-4 bg-background hover:bg-foreground hover:text-background text-foreground border border-border-strong hover:border-foreground text-[11px] font-black italic uppercase tracking-wider cursor-pointer transition-colors duration-100"
                            >
                              <span className="p-unskew block">
                                Edit Setup
                              </span>
                            </button>
                          )}

                          {(counterTargetSlots.length > 0 ||
                            pickedSlots.length > 0 ||
                            wantedSlots.length > 0) && (
                            <button
                              type="button"
                              onClick={() =>
                                handleLoadInAnalyzer(
                                  mode === "self_vault" ? pickedSlots : [],
                                  mode === "self_vault"
                                    ? wantedSlots
                                    : counterTargetSlots
                                )
                              }
                              className="p-skew h-9 px-4 bg-background hover:bg-foreground hover:text-background text-foreground border border-border-strong hover:border-foreground text-[11px] font-black italic uppercase tracking-wider cursor-pointer transition-colors duration-100"
                            >
                              <span className="p-unskew flex items-center gap-1.5">
                                <GiAbacus className="w-3.5 h-3.5" />
                                <span>Open In Analyzer</span>
                              </span>
                            </button>
                          )}

                          {mode !== "self_vault" && !isOwnListingPreview && (
                            <button
                              type="button"
                              onClick={() => {
                                if (mode === "other_vault") {
                                  setStage("pick");
                                } else if (targetUser?.discordId) {
                                  safeOpenExternal(
                                    `https://discord.com/users/${targetUser.discordId}`
                                  );
                                }
                              }}
                              className="p-skew h-9 px-4 bg-background hover:bg-foreground hover:text-background text-foreground border border-border-strong hover:border-foreground text-[11px] font-black italic uppercase tracking-wider cursor-pointer transition-colors duration-100"
                            >
                              <span className="p-unskew flex items-center gap-1.5">
                                <GiChatBubble className="w-3.5 h-3.5" />
                                <span>
                                  {mode === "other_vault"
                                    ? "Pick Different Units"
                                    : "Message On Discord"}
                                </span>
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : activeOffer ? (
                  /* ======================================================
                     STAGE 2: SPACIOUS, READABLE 3-COLUMN PERSONA DECK
                     ====================================================== */
                  <div className="p-4 sm:p-6 lg:px-7 lg:py-5 flex flex-col gap-4">
                    {/* Single Clean Filter & Toggle Row */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                      <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar py-0.5 px-0.5">
                        {archetypeCounts.length > 1 && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic("light");
                                setArchetypeFilter("all");
                                setOfferIndex(0);
                              }}
                              className={`p-skew shrink-0 px-3 py-1.5 text-[11px] font-mono font-black uppercase tracking-wider border cursor-pointer transition-colors duration-100 ${
                                archetypeFilter === "all"
                                  ? "bg-foreground text-background border-foreground"
                                  : "bg-card text-foreground border-border-strong hover:border-foreground"
                              }`}
                            >
                              <span className="p-unskew block">
                                All ({engineResult.offers.length})
                              </span>
                            </button>

                            {archetypeCounts.map(([arch, count]) => {
                              const active = archetypeFilter === arch;
                              return (
                                <button
                                  key={arch}
                                  type="button"
                                  onClick={() => {
                                    triggerHaptic("light");
                                    setArchetypeFilter(arch);
                                    setOfferIndex(0);
                                  }}
                                  className={`p-skew shrink-0 px-3 py-1.5 text-[11px] font-mono font-black uppercase tracking-wider border cursor-pointer transition-colors duration-100 ${
                                    active
                                      ? "bg-foreground text-background border-foreground"
                                      : "bg-card text-foreground border-border-strong hover:border-foreground"
                                  }`}
                                >
                                  <span className="p-unskew flex items-center gap-1.5">
                                    {arch === "wishlist" && (
                                      <Star className="w-3 h-3 fill-current text-[#d97706]" />
                                    )}
                                    <span>
                                      {ARCHETYPE_LABELS[arch]} ({count})
                                    </span>
                                  </span>
                                </button>
                              );
                            })}
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-2 flex-wrap shrink-0">
                        {mode !== "self_vault" &&
                          eligibleIncludeUnits.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic("light");
                                setShowIncludeBar((v) => !v);
                              }}
                              className={`p-skew px-3 py-1.5 text-[11px] font-mono font-black uppercase tracking-wider border cursor-pointer transition-colors duration-100 ${
                                showIncludeBar || pinnedGiveIds.length > 0
                                  ? "bg-foreground text-background border-foreground"
                                  : "bg-card text-foreground border-border-strong hover:border-foreground"
                              }`}
                              title="Pick a unit from your Vault that must be included in your offer"
                            >
                              <span className="p-unskew block">
                                {pinnedGiveIds.length > 0
                                  ? `Including (${pinnedGiveIds.length})`
                                  : "+ Include My Unit"}
                              </span>
                            </button>
                          )}

                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic("light");
                            setHideDropping((v) => !v);
                          }}
                          className={`p-skew px-3 py-1.5 text-[11px] font-mono font-black uppercase tracking-wider border cursor-pointer transition-colors duration-100 ${
                            hideDropping
                              ? "bg-card text-foreground border-foreground"
                              : "bg-background text-muted-foreground border-border-strong hover:text-foreground"
                          }`}
                          title="Skip units tagged Dropping, Inflated, or Manipulated"
                        >
                          <span className="p-unskew flex items-center gap-1.5">
                            <span
                              aria-hidden="true"
                              className={`w-2 h-2 inline-block ${
                                hideDropping
                                  ? "bg-success"
                                  : "bg-muted-foreground/40"
                              }`}
                            />
                            <span>
                              Safe Units: {hideDropping ? "ON" : "OFF"}
                            </span>
                          </span>
                        </button>

                        {mode === "self_vault" && (
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic("light");
                              setLiquidOnly((v) => !v);
                            }}
                            className={`p-skew px-3 py-1.5 text-[11px] font-mono font-black uppercase tracking-wider border cursor-pointer transition-colors duration-100 ${
                              liquidOnly
                                ? "bg-card text-foreground border-foreground"
                                : "bg-background text-muted-foreground border-border-strong hover:text-foreground"
                            }`}
                            title="Only include Average or High demand units"
                          >
                            <span className="p-unskew flex items-center gap-1.5">
                              <span
                                aria-hidden="true"
                                className={`w-2 h-2 inline-block ${
                                  liquidOnly
                                    ? "bg-success"
                                    : "bg-muted-foreground/40"
                                }`}
                              />
                              <span>
                                Good Demand: {liquidOnly ? "ON" : "OFF"}
                              </span>
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Optional Include-My-Unit Quick Chip Bar (Counter-Offer Mode) */}
                    {mode !== "self_vault" && showIncludeBar && (
                      <div className="bg-card border border-border-strong p-3 flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12px] font-bold text-foreground">
                            Pick unit(s) from your Vault to build offers around:
                          </span>
                          {pinnedGiveIds.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setPinnedGiveIds([])}
                              className="text-[11px] font-mono font-bold uppercase text-muted-foreground hover:text-foreground cursor-pointer"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5 max-h-[96px] overflow-y-auto custom-scrollbar">
                          {eligibleIncludeUnits.slice(0, 20).map((item) => {
                            const active = pinnedGiveIds.includes(item.unit_id);
                            return (
                              <button
                                key={item.unit_id}
                                type="button"
                                onClick={() =>
                                  toggleIncludeVaultUnit(item.unit_id)
                                }
                                className={`px-2.5 py-1 text-[11.5px] font-bold border cursor-pointer transition-colors duration-100 flex items-center gap-1.5 ${
                                  active
                                    ? "bg-foreground text-background border-foreground"
                                    : "bg-background text-foreground border-border-strong hover:border-foreground"
                                }`}
                              >
                                <span>{item.master.name}</span>
                                <span
                                  className={`font-mono text-[10.5px] ${
                                    active
                                      ? "text-background/75"
                                      : "text-muted-foreground"
                                  }`}
                                >
                                  {item.val.toLocaleString()}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Optional O/C or Soft Notice */}
                    {(engineResult.fallback?.code === "owner_choice" ||
                      engineResult.notice) && (
                      <div className="px-4 py-3 bg-card border border-border-strong text-[12.5px] text-foreground flex items-center gap-2.5">
                        <span className="w-2 h-2 rotate-45 bg-[#FAA61A] shrink-0" />
                        <span>
                          {engineResult.fallback?.code === "owner_choice"
                            ? engineResult.fallback.message
                            : engineResult.notice}
                        </span>
                      </div>
                    )}

                    {/* 3-COLUMN HEAD-TO-HEAD OFFER DECK */}
                    <div className="grid grid-cols-1 lg:grid-cols-[1fr_112px_1fr] gap-4 items-stretch py-1">
                      {/* LEFT COLUMN: YOU GIVE */}
                      <div className="relative bg-card border border-border-strong p-4 sm:p-5 flex flex-col gap-3">
                        <div className="flex items-end justify-between gap-3 pb-3 mb-0.5 border-b border-border-strong">
                          <div className="flex flex-col gap-1.5 min-w-0">
                            <span className="p-skew self-start bg-foreground text-background px-2.5 py-0.5 text-[10.5px] font-mono font-black uppercase tracking-wider">
                              <span className="p-unskew flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 bg-[#FAA61A] inline-block" />
                                {mode === "self_vault"
                                  ? "You Give"
                                  : "Your Offer"}
                              </span>
                            </span>
                            <span className="font-mono text-[11px] uppercase text-muted-foreground">
                              {activeOffer.giveLiq} Demand
                            </span>
                          </div>
                          <div className="flex flex-col items-end shrink-0 font-mono tabular-nums">
                            <span className="text-[24px] sm:text-[28px] font-black italic text-foreground leading-none">
                              {activeOffer.giveTotal.toLocaleString()}
                            </span>
                            {activeOffer.suggestedAdd?.side === "give" && (
                              <span className="text-[11px] font-bold text-[#FAA61A] mt-1">
                                ~{(
                                  activeOffer.giveTotal +
                                  activeOffer.suggestedAdd.amount
                                ).toLocaleString()}{" "}
                                w/ add
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col gap-2.5">
                          {activeOffer.give.map((slot, i) => (
                            <AssetRowBar
                              key={`give-${slot.unit.id}-${i}`}
                              slot={slot}
                              isWishlisted={false}
                              onInspect={(id) => openHistoryModal(id, "value")}
                            />
                          ))}
                          {activeOffer.suggestedAdd?.side === "give" && (
                            <SuggestedAddRow
                              add={activeOffer.suggestedAdd}
                              onInspect={(id) => openHistoryModal(id, "value")}
                            />
                          )}
                        </div>
                      </div>

                      {/* CENTER COLUMN (Dedicated space on desktop; slim bar on mobile/tablet) */}
                      <div className="flex lg:flex-col items-center justify-center gap-2.5 lg:gap-3 py-0.5 lg:py-4">
                        <div className="h-px flex-1 lg:hidden bg-border-strong" />
                        <span className="w-10 h-10 lg:w-12 lg:h-12 game-diamond bg-foreground text-background flex items-center justify-center shrink-0">
                          <ArrowLeftRight className="w-4 h-4 lg:w-5 lg:h-5 game-undiamond" />
                        </span>
                        <span
                          className={`p-skew px-3 py-1 border font-mono text-[11px] lg:text-[11.5px] font-black tabular-nums whitespace-nowrap ${
                            activeOffer.suggestedAdd?.side === "get" ||
                            (!activeOffer.suggestedAdd && activeOffer.diff > 0)
                              ? "bg-card border-border-strong text-success"
                              : activeOffer.suggestedAdd?.side === "give" ||
                                activeOffer.diff < 0
                              ? "bg-card border-border-strong text-[#FAA61A]"
                              : "bg-foreground border-foreground text-background"
                          }`}
                        >
                          <span className="p-unskew block">
                            {formatShortVerdict(activeOffer)}
                          </span>
                        </span>
                        <div className="h-px flex-1 lg:hidden bg-border-strong" />
                      </div>

                      {/* RIGHT COLUMN: YOU GET */}
                      <div className="relative bg-card border border-border-strong p-4 sm:p-5 flex flex-col gap-3">
                        <div className="flex items-end justify-between gap-3 pb-3 mb-0.5 border-b border-border-strong">
                          <div className="flex flex-col gap-1.5 min-w-0">
                            <span className="p-skew self-start bg-background text-foreground border border-border-strong px-2.5 py-0.5 text-[10.5px] font-mono font-black uppercase tracking-wider">
                              <span className="p-unskew block">
                                {mode === "self_vault"
                                  ? "You Get"
                                  : `@${safeTargetName} Gives`}
                              </span>
                            </span>
                            <span className="font-mono text-[11px] uppercase text-muted-foreground">
                              {activeOffer.getLiq} Demand
                            </span>
                          </div>
                          <div className="flex flex-col items-end shrink-0 font-mono tabular-nums">
                            <span className="text-[24px] sm:text-[28px] font-black italic text-foreground leading-none">
                              {activeOffer.getTotal > 0
                                ? activeOffer.getTotal.toLocaleString()
                                : "O/C"}
                            </span>
                            {activeOffer.suggestedAdd?.side === "get" && (
                              <span className="text-[11px] font-bold text-[#10b981] mt-1">
                                ~{(
                                  activeOffer.getTotal +
                                  activeOffer.suggestedAdd.amount
                                ).toLocaleString()}{" "}
                                w/ add
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col gap-2.5">
                          {activeOffer.get.map((slot, i) => (
                            <AssetRowBar
                              key={`get-${slot.unit.id}-${i}`}
                              slot={slot}
                              isWishlisted={wishlistIdSet.has(slot.unit.id)}
                              onInspect={(id) => openHistoryModal(id, "value")}
                            />
                          ))}
                          {activeOffer.suggestedAdd?.side === "get" && (
                            <SuggestedAddRow
                              add={activeOffer.suggestedAdd}
                              onInspect={(id) => openHistoryModal(id, "value")}
                            />
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Deal Summary & Single Clean Pager */}
                    <div className="bg-card border border-border-strong px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                        <span
                          className={`p-skew px-2.5 py-0.5 text-[10.5px] font-mono font-black uppercase tracking-wider shrink-0 border ${
                            activeOffer.suggestedAdd ||
                            activeOffer.diff > 0 ||
                            activeOffer.hasWishlist
                              ? "bg-background text-foreground border-border-strong"
                              : "bg-foreground text-background border-foreground"
                          }`}
                        >
                          <span className="p-unskew flex items-center gap-1.5">
                            {!activeOffer.hasWishlist &&
                              (activeOffer.suggestedAdd ||
                                activeOffer.diff > 0) && (
                                <span
                                  aria-hidden="true"
                                  className={`w-1.5 h-1.5 inline-block shrink-0 ${
                                    activeOffer.suggestedAdd
                                      ? "bg-[#FAA61A]"
                                      : "bg-success"
                                  }`}
                                />
                              )}
                            {activeOffer.hasWishlist && (
                              <Star className="w-3 h-3 fill-current text-[#FAA61A]" />
                            )}
                            {activeOffer.archetypeLabel}
                          </span>
                        </span>
                        <span className="text-[13px] sm:text-[13.5px] font-medium text-foreground">
                          {activeOffer.tagline}
                        </span>
                        <span className="hidden xl:inline text-border-strong">
                          ·
                        </span>
                        <span className="hidden xl:inline font-mono text-[11.5px] text-muted-foreground tabular-nums">
                          {!activeOffer.suggestedAdd && (
                            <>
                              {formatSpreadText(
                                activeOffer.diff,
                                activeOffer.pctDiff
                              )}{" "}
                              ·{" "}
                            </>
                          )}
                          {activeOffer.giveLiq} → {activeOffer.getLiq}
                        </span>
                      </div>

                      {visibleOffers.length > 1 && (
                        <div className="flex items-center gap-1.5 shrink-0 self-start sm:self-center">
                          <button
                            type="button"
                            onClick={() => stepOffer(-1)}
                            aria-label="Previous offer (Q or Left Arrow)"
                            title="Previous offer (Q or Left Arrow)"
                            className="p-skew h-8 px-2.5 bg-background hover:bg-foreground hover:text-background text-foreground border-2 border-foreground/80 hover:border-foreground flex items-center cursor-pointer transition-colors duration-100 group"
                          >
                            <span className="p-unskew flex items-center gap-1.5">
                              <kbd className="hidden sm:inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 bg-foreground text-background group-hover:bg-background group-hover:text-foreground font-mono text-[10px] font-black leading-none">
                                Q
                              </kbd>
                              <ChevronLeft className="w-4 h-4" />
                            </span>
                          </button>

                          <div className="p-skew bg-foreground text-background px-3 h-8 flex items-center border-2 border-foreground">
                            <span className="p-unskew font-mono text-[12px] font-black tracking-[0.06em] tabular-nums whitespace-nowrap">
                              {String(offerIndex + 1).padStart(2, "0")} /{" "}
                              {String(visibleOffers.length).padStart(2, "0")}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => stepOffer(1)}
                            aria-label="Next offer (E or Right Arrow)"
                            title="Next offer (E or Right Arrow)"
                            className="p-skew h-8 px-2.5 bg-background hover:bg-foreground hover:text-background text-foreground border-2 border-foreground/80 hover:border-foreground flex items-center cursor-pointer transition-colors duration-100 group"
                          >
                            <span className="p-unskew flex items-center gap-1.5">
                              <ChevronRight className="w-4 h-4" />
                              <kbd className="hidden sm:inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 bg-foreground text-background group-hover:bg-background group-hover:text-foreground font-mono text-[10px] font-black leading-none">
                                E
                              </kbd>
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ) : null}
              </div>

              {/* BOTTOM COMMAND FOOTER (only render during Stage 2 offers view) */}
              {stage === "results" && activeOffer && (
              <footer className="relative z-20 px-5 sm:px-6 lg:px-7 py-3.5 bg-card border-t border-border-strong flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="flex flex-wrap items-center gap-2">
                  {mode !== "counter_offer" && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic("light");
                        setStage("pick");
                      }}
                      className="p-skew h-9 px-3.5 bg-background hover:bg-foreground hover:text-background text-foreground border border-border-strong hover:border-foreground text-[11.5px] font-black italic uppercase tracking-wider cursor-pointer transition-colors duration-100"
                    >
                      <span className="p-unskew block">Change Units</span>
                    </button>
                  )}

                  {mode === "self_vault" ? (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          handleLoadInAnalyzer(
                            activeOffer.give,
                            activeOffer.get,
                            activeOffer.suggestedAdd
                          )
                        }
                        className="p-skew h-9 px-4 bg-foreground hover:opacity-90 text-background border border-foreground text-[11.5px] font-black italic uppercase tracking-wider cursor-pointer transition-opacity duration-100"
                      >
                        <span className="p-unskew flex items-center gap-1.5">
                          <GiAbacus className="w-3.5 h-3.5" />
                          <span>Edit In Analyzer</span>
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={handlePostAsLfOffers}
                        className="p-skew h-9 px-3.5 bg-background hover:bg-foreground hover:text-background text-foreground border border-border-strong hover:border-foreground text-[11.5px] font-black italic uppercase tracking-wider cursor-pointer transition-colors duration-100"
                      >
                        <span className="p-unskew flex items-center gap-1.5">
                          <GiMegaphone className="w-3.5 h-3.5" />
                          <span>Post Taking Offers</span>
                        </span>
                      </button>

                      {activeOffer.get[0] && (
                        <button
                          type="button"
                          onClick={() =>
                            handleFindOnBoard(activeOffer.get[0].unit.name)
                          }
                          className="p-skew h-9 px-3.5 bg-background hover:bg-foreground hover:text-background text-foreground border border-border-strong hover:border-foreground text-[11.5px] font-black italic uppercase tracking-wider cursor-pointer transition-colors duration-100"
                        >
                          <span className="p-unskew block">
                            Search Trade Board
                          </span>
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleCopyAndDmOffer(activeOffer)}
                        className="p-skew h-9 px-4 bg-foreground hover:opacity-90 text-background border border-foreground text-[11.5px] font-black italic uppercase tracking-wider cursor-pointer transition-opacity duration-100"
                      >
                        <span className="p-unskew flex items-center gap-1.5">
                          <GiChatBubble className="w-3.5 h-3.5" />
                          <span>Send On Discord</span>
                        </span>
                      </button>

                      {targetAdId && (
                        <button
                          type="button"
                          onClick={() => void handleDropInThread(activeOffer)}
                          className="p-skew h-9 px-3.5 bg-background hover:bg-foreground hover:text-background text-foreground border border-border-strong hover:border-foreground text-[11.5px] font-black italic uppercase tracking-wider cursor-pointer transition-colors duration-100"
                        >
                          <span className="p-unskew block">
                            Reply In Thread
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          handleLoadInAnalyzer(
                            activeOffer.give,
                            activeOffer.get,
                            activeOffer.suggestedAdd
                          )
                        }
                        className="p-skew h-9 px-3.5 bg-background hover:bg-foreground hover:text-background text-foreground border border-border-strong hover:border-foreground text-[11.5px] font-black italic uppercase tracking-wider cursor-pointer transition-colors duration-100"
                      >
                        <span className="p-unskew flex items-center gap-1.5">
                          <GiAbacus className="w-3.5 h-3.5" />
                          <span>Edit In Analyzer</span>
                        </span>
                      </button>
                    </>
                  )}
                </div>

                <span className="hidden sm:inline font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  Click any unit for chart
                </span>
              </footer>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
