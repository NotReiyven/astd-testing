import { MasterUnit, TradeCard, UnitLevelTag } from "../types";
import { getTier } from "../data";
import { getUnitConservativeValue } from "../app/components/InventoryChannel/inventoryUtils";
import { InventoryItem } from "../store/useInventoryStore";

export interface FinderUnitSlot {
  unit: MasterUnit;
  qty: number;
  levelTag?: UnitLevelTag;
}

export type OfferArchetype =
  | "wishlist"
  | "win_deal"
  | "upgrade"
  | "exact_match"
  | "liquid_offer"
  | "demand_upgrade"
  | "swap"
  | "split"
  | "multiples"
  | "value_bundle"
  | "with_adds";

export interface SuggestedAdd {
  /** Which side needs an extra filler add to balance the trade */
  side: "give" | "get";
  /** Clean rounded value traders actually ask for (e.g. 500, 1000, 2500) */
  amount: number;
  /** Exact raw gap before rounding (giveTotal - getTotal, or getTotal - giveTotal) */
  rawGap: number;
  /** Concise display label, e.g. "+500 add" or "+2,500 adds" */
  label: string;
  /** Short plain-English instruction */
  hint: string;
  /** Up to 2 real market unit examples close to the add amount */
  examples: MasterUnit[];
}

export interface TradeFinderOffer {
  id: string;
  give: FinderUnitSlot[];
  get: FinderUnitSlot[];
  giveTotal: number;
  getTotal: number;
  /** getTotal - giveTotal (positive = you receive more listed value / WIN) */
  diff: number;
  /** ((getTotal - giveTotal) / giveTotal) * 100 */
  pctDiff: number;
  archetype: OfferArchetype;
  archetypeLabel: string;
  tagline: string;
  hasWishlist: boolean;
  giveLiq: "High" | "Avg" | "Low" | "-";
  getLiq: "High" | "Avg" | "Low" | "-";
  score: number;
  /** Optional flexible filler add when unit values leave a clean gap (e.g. +500 add) */
  suggestedAdd?: SuggestedAdd;
}

export type TradeFinderFallbackCode =
  | "guest"
  | "empty_vault"
  | "all_locked"
  | "same_units_only"
  | "insufficient_value"
  | "oversized_units"
  | "owner_choice"
  | "no_matches";

export interface TradeFinderFallback {
  code: TradeFinderFallbackCode;
  title: string;
  message: string;
  unlockedTotal?: number;
  lockedTotal?: number;
  lockedCount?: number;
  targetTotal?: number;
  shortfall?: number;
  smallestUnitValue?: number;
  smallestUnitName?: string;
}

export interface VaultSnapshotSummary {
  totalUnique: number;
  unlockedUnique: number;
  unlockedQty: number;
  lockedUnique: number;
  unlockedTotal: number;
  lockedTotal: number;
}

export interface TradeFinderResult {
  offers: TradeFinderOffer[];
  fallback: TradeFinderFallback | null;
  notice: string | null;
  vaultSummary?: VaultSnapshotSummary;
  closestOffer?: TradeFinderOffer | null;
}

export const ARCHETYPE_LABELS: Record<OfferArchetype, string> = {
  wishlist: "Wishlist",
  win_deal: "Win",
  upgrade: "Upgrade",
  exact_match: "Fair",
  liquid_offer: "Easy to Trade",
  demand_upgrade: "Better Demand",
  swap: "1 for 1",
  split: "Split",
  multiples: "Copies",
  value_bundle: "Bundle",
  with_adds: "With Adds",
};

/**
 * Snap a raw value gap to a realistic number traders actually say in chat:
 * e.g. 473 -> 500, 1180 -> 1,250, 2390 -> 2,500, 11400 -> 11,000.
 */
export function roundNiceAddAmount(rawGap: number): number {
  const abs = Math.abs(rawGap);
  if (abs < 25) return 0;
  if (abs < 100) return Math.max(25, Math.round(abs / 25) * 25);
  if (abs < 375) return Math.round(abs / 50) * 50;
  if (abs < 2500) return Math.round(abs / 250) * 250;
  if (abs < 10000) return Math.round(abs / 500) * 500;
  return Math.round(abs / 1000) * 1000;
}

/**
 * Pick up to 2 realistic market unit examples close to a suggested filler add amount.
 */
export function pickExampleUnitsForAdd(
  amount: number,
  allUnits: MasterUnit[],
  excludedIds: Set<string>,
  hideDropping = true
): MasterUnit[] {
  if (amount <= 0) return [];
  const lo = amount * 0.65;
  const hi = amount * 1.35;
  const scored: { unit: MasterUnit; score: number }[] = [];

  for (const u of allUnits) {
    if (!isTradableMarketUnit(u)) continue;
    if (excludedIds.has(u.id)) continue;
    if (hideDropping && isRiskyStatus(u.status)) continue;
    const v = getUnitConservativeValue(u);
    if (v < lo || v > hi) continue;
    const distRatio = Math.abs(v - amount) / amount;
    const score = getLiqScore(u.liquidity) * 6 - distRatio * 20;
    scored.push({ unit: u, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 2).map((s) => s.unit);
}

/**
 * Build a flexible filler add note (e.g. "+500 add" / "+2,500 adds") when one side
 * is worth less than the other and a small add balances the trade.
 */
export function buildSuggestedAdd(
  side: "give" | "get",
  rawGap: number,
  allUnits: MasterUnit[],
  excludedIds: Set<string>,
  hideDropping = true
): SuggestedAdd | undefined {
  const absGap = Math.abs(Math.round(rawGap));
  if (absGap < 50) return undefined;
  const niceAmount = roundNiceAddAmount(absGap);
  if (niceAmount <= 0) return undefined;
  const examples = pickExampleUnitsForAdd(
    niceAmount,
    allUnits,
    excludedIds,
    hideDropping
  );
  const label = `+${niceAmount.toLocaleString()} ${
    niceAmount >= 2500 ? "adds" : "add"
  }`;
  const hint =
    side === "get"
      ? `Ask them to add about ${niceAmount.toLocaleString()} in small units or dupes`
      : `Add about ${niceAmount.toLocaleString()} from your side`;
  return {
    side,
    amount: niceAmount,
    rawGap: absGap,
    label,
    hint,
    examples,
  };
}

const WEAK_STATUSES = new Set([
  "dropping",
  "deflated",
  "lowballed",
  "inflated",
  "manipulated",
]);

const PREMIUM_STATUSES = new Set([
  "rising",
  "hyped",
  "gatekept",
  "highballed",
]);

export function isOwnerChoiceUnit(unit?: MasterUnit | null): boolean {
  if (!unit) return false;
  return (
    unit.value === "owner" ||
    unit.valueDisplay === "Owner's Choice" ||
    unit.valueDisplay === "O/C"
  );
}

export function getLiqScore(liq?: string): number {
  const s = String(liq || "Average").toLowerCase();
  if (s.includes("high")) return 3;
  if (s.includes("low")) return 1;
  return 2;
}

export function getLiqShort(liq?: string): "High" | "Avg" | "Low" {
  const s = String(liq || "Average").toLowerCase();
  if (s.includes("high")) return "High";
  if (s.includes("low")) return "Low";
  return "Avg";
}

export function isRiskyStatus(status?: string): boolean {
  return (
    status === "dropping" ||
    status === "inflated" ||
    status === "manipulated"
  );
}

export function isWeakMarketUnit(unit: MasterUnit): boolean {
  return WEAK_STATUSES.has(unit.status || "") || getLiqScore(unit.liquidity) === 1;
}

export function isTradableMarketUnit(u: MasterUnit): boolean {
  const val = getUnitConservativeValue(u);
  if (val <= 0) return false;
  const tier = getTier(u);
  if (tier === "Untiered") return false;
  const sub = (u.subCategory || "").toLowerCase();
  if (sub.includes("gamepass") || sub.includes("bundle")) return false;
  return true;
}

export function computeSlotsSummary(slots: FinderUnitSlot[]): {
  total: number;
  totalQty: number;
  maxUnitVal: number;
  liqScore: number;
  liqLabel: "High" | "Avg" | "Low" | "-";
  hasOC: boolean;
  hasWeak: boolean;
  weakShare: number;
  premiumShare: number;
  leadIsWeak: boolean;
} {
  let total = 0;
  let totalQty = 0;
  let maxUnitVal = 0;
  let weightedLiq = 0;
  let weakVal = 0;
  let premiumVal = 0;
  let hasOC = false;
  let hasWeak = false;
  let leadIsWeak = false;

  for (const s of slots) {
    if (isOwnerChoiceUnit(s.unit)) hasOC = true;
    const weak = isWeakMarketUnit(s.unit);
    if (weak) hasWeak = true;
    const val = getUnitConservativeValue(s.unit);
    const sub = val * s.qty;
    if (val > maxUnitVal) {
      maxUnitVal = val;
      leadIsWeak = weak;
    }
    if (weak) weakVal += sub;
    if (PREMIUM_STATUSES.has(s.unit.status || "")) premiumVal += sub;
    total += sub;
    totalQty += s.qty;
    weightedLiq += getLiqScore(s.unit.liquidity) * Math.max(sub, 1);
  }

  const denom = total > 0 ? total : totalQty;
  const liqScore = denom > 0 ? weightedLiq / denom : 0;
  const liqLabel =
    totalQty <= 0
      ? "-"
      : liqScore >= 2.45
      ? "High"
      : liqScore <= 1.55
      ? "Low"
      : "Avg";

  const weakShare = total > 0 ? weakVal / total : 0;
  const premiumShare = total > 0 ? premiumVal / total : 0;

  return {
    total,
    totalQty,
    maxUnitVal,
    liqScore,
    liqLabel,
    hasOC,
    hasWeak,
    weakShare,
    premiumShare,
    leadIsWeak,
  };
}

export function resolveTradeCardsToSlots(
  cards: TradeCard[],
  allUnits: MasterUnit[]
): FinderUnitSlot[] {
  const unitMap = new Map<string, MasterUnit>();
  for (const u of allUnits) unitMap.set(u.id, u);

  const merged = new Map<string, FinderUnitSlot>();
  for (const card of cards) {
    const master =
      unitMap.get(card.id) ||
      ({
        id: card.id,
        name: card.name,
        subtitle: card.subtitle || "",
        value: card.value || 0,
        rarity: 0,
        liquidity: "Average",
      } as MasterUnit);

    const existing = merged.get(card.id);
    if (existing) {
      existing.qty += Math.max(1, card.qty || 1);
    } else {
      merged.set(card.id, {
        unit: master,
        qty: Math.max(1, card.qty || 1),
        levelTag: card.levelTag,
      });
    }
  }

  return Array.from(merged.values()).sort(
    (a, b) =>
      getUnitConservativeValue(b.unit) * b.qty -
      getUnitConservativeValue(a.unit) * a.qty
  );
}

function canonicalSignature(slots: FinderUnitSlot[]): string {
  return [...slots]
    .sort((a, b) => a.unit.id.localeCompare(b.unit.id))
    .map((s) => `${s.unit.id}:${s.qty}`)
    .join("|");
}

function sortSlotsByValue(slots: FinderUnitSlot[]): FinderUnitSlot[] {
  return [...slots].sort(
    (a, b) =>
      getUnitConservativeValue(b.unit) * b.qty -
      getUnitConservativeValue(a.unit) * a.qty
  );
}

function hasDustSlot(slots: FinderUnitSlot[], total: number): boolean {
  if (slots.length < 2 || total < 1000) return false;
  for (const s of slots) {
    const sub = getUnitConservativeValue(s.unit) * s.qty;
    if (sub / total < 0.05) return true;
  }
  return false;
}

function hasSameUnitOverlap(
  give: FinderUnitSlot[],
  get: FinderUnitSlot[]
): boolean {
  const giveIds = new Set(give.map((s) => s.unit.id));
  for (const s of get) {
    if (giveIds.has(s.unit.id)) return true;
  }
  return false;
}

interface EconomicAssessment {
  allowed: boolean;
  overpayPct: number;
  winPct: number;
  isTrueUpgrade: boolean;
  isDowngrade: boolean;
  isDemandUpgrade: boolean;
  hasWishlist: boolean;
}

/**
 * Shared economic gate derived from 2,400+ simulated trading dilemmas:
 * - Zero same-unit overlap
 * - Never overpay on downgrades
 * - Never overpay into weak/low-demand units from clean units
 * - Tight overpay caps: <= 2% default, <= 5.5% true upgrade / demand escape, <= 7.5% wishlist hit
 * - Realistic wins: <= 14% standard, <= 18% downgrade or weak-target compensation
 */
function assessOfferEconomics(
  give: FinderUnitSlot[],
  get: FinderUnitSlot[],
  wishlistIds: Set<string>,
  checkDustSide: "give" | "get" | "none"
): EconomicAssessment {
  const reject: EconomicAssessment = {
    allowed: false,
    overpayPct: 0,
    winPct: 0,
    isTrueUpgrade: false,
    isDowngrade: false,
    isDemandUpgrade: false,
    hasWishlist: false,
  };

  if (give.length === 0 || get.length === 0 || give.length > 5 || get.length > 5) {
    return reject;
  }
  if (hasSameUnitOverlap(give, get)) return reject;

  const gSum = computeSlotsSummary(give);
  const rSum = computeSlotsSummary(get);
  if (gSum.total <= 0 || rSum.total <= 0) return reject;

  if (checkDustSide === "give" && hasDustSlot(give, gSum.total)) return reject;
  if (checkDustSide === "get" && hasDustSlot(get, rSum.total)) return reject;

  const overpayPct = ((gSum.total - rSum.total) / rSum.total) * 100;
  const winPct = ((rSum.total - gSum.total) / gSum.total) * 100;

  const isTrueUpgrade = rSum.totalQty === 1 && rSum.maxUnitVal > gSum.maxUnitVal;
  const isDowngrade =
    (gSum.totalQty < rSum.totalQty && gSum.maxUnitVal > rSum.maxUnitVal) ||
    (gSum.maxUnitVal > rSum.maxUnitVal * 1.1 && give.length <= get.length);
  const hasWishlist = get.some((s) => wishlistIds.has(s.unit.id));
  const isDemandUpgrade =
    !rSum.hasWeak &&
    (gSum.weakShare >= 0.45 || (gSum.liqScore <= 1.6 && rSum.liqScore >= 2.5));

  // Rule 1: Never overpay when downgrading
  if (isDowngrade && overpayPct > 0) return reject;

  // Rule 2: Never take a value loss to receive weak/low-demand lead or mostly weak units
  // when your side is clean (or significantly cleaner), unless wishlisted
  const targetNotablyWeaker =
    (rSum.hasWeak && !gSum.hasWeak) ||
    ((rSum.leadIsWeak || rSum.weakShare >= 0.5) && gSum.weakShare < 0.35);
  if (targetNotablyWeaker && overpayPct > 0 && !hasWishlist) {
    return reject;
  }

  // Rule 2b: Never overpay when giving away a mostly premium-tagged high-demand lead
  // for non-premium average/low demand targets unless wishlisted or true bigger-lead upgrade
  const givingPremiumForPlain =
    gSum.premiumShare >= 0.6 &&
    gSum.liqScore >= 2.5 &&
    rSum.premiumShare < 0.3 &&
    rSum.liqScore < 2.4;
  if (givingPremiumForPlain && overpayPct > 0 && !hasWishlist && !isTrueUpgrade) {
    return reject;
  }

  // Rule 3: Hard overpay ceiling
  const maxOverpay = hasWishlist
    ? 7.5
    : isTrueUpgrade || isDemandUpgrade
    ? 5.5
    : 2.0;
  if (overpayPct > maxOverpay) return reject;

  // Rule 4: Realistic win ceiling (keep wins achievable, never +50% fantasy lowballs)
  const maxWin = isDowngrade || rSum.hasWeak ? 18.0 : 14.0;
  if (winPct > maxWin) return reject;

  return {
    allowed: true,
    overpayPct,
    winPct,
    isTrueUpgrade,
    isDowngrade,
    isDemandUpgrade,
    hasWishlist,
  };
}

/**
 * Human trader scoring curve:
 * - Rewards realistic small-to-solid Wins (+2% to +11%) highest
 * - Rewards Fair / Even deals (-1.5% to +2%) right alongside Wins
 * - Rewards Wishlist hits strongly
 * - Penalizes overpays sharply so clean Wins/Fair trades always rank first
 */
function scoreOfferQuality(
  give: FinderUnitSlot[],
  get: FinderUnitSlot[],
  econ: EconomicAssessment,
  mode: "self" | "counter"
): number {
  const gSum = computeSlotsSummary(give);
  const rSum = computeSlotsSummary(get);

  let valueScore = 0;
  if (econ.winPct >= 2 && econ.winPct <= 11) {
    // Sweet-spot win: +4%..+9% peaks highest
    valueScore = 44 - Math.abs(econ.winPct - 6.5) * 2.2;
  } else if (econ.winPct > 11) {
    // Bigger win (still realistic, slightly harder to get accepted)
    valueScore = 30 - (econ.winPct - 11) * 1.4;
  } else if (econ.overpayPct <= 1.5) {
    // Fair / Even trade
    valueScore = 38 - Math.abs(econ.overpayPct) * 3;
  } else {
    // Controlled slight overpay (only allowed on true upgrade / demand upgrade / wishlist)
    valueScore = 18 - econ.overpayPct * 3.4;
  }

  const wishlistBonus = econ.hasWishlist ? 36 : 0;
  const upgradeBonus = econ.isTrueUpgrade ? 10 : 0;
  const demandDelta = rSum.liqScore - gSum.liqScore;
  const demandScore =
    mode === "self"
      ? rSum.liqScore * 7 + demandDelta * 5
      : gSum.liqScore * 5 + demandDelta * 4;
  const momentumBonus = get.some(
    (s) => s.unit.status === "rising" || s.unit.status === "hyped"
  )
    ? 7
    : 0;
  const cleanSlotBonus =
    mode === "counter"
      ? -Math.max(0, give.length - 2) * 3.5
      : -Math.max(0, get.length - 2) * 2;
  const riskyPenalty =
    mode === "counter" && give.some((s) => isRiskyStatus(s.unit.status))
      ? 6
      : 0;

  return (
    100 +
    valueScore +
    wishlistBonus +
    upgradeBonus +
    demandScore +
    momentumBonus +
    cleanSlotBonus -
    riskyPenalty
  );
}

function makeOffer(
  id: string,
  give: FinderUnitSlot[],
  get: FinderUnitSlot[],
  archetype: OfferArchetype,
  tagline: string,
  hasWishlist: boolean,
  score: number,
  suggestedAdd?: SuggestedAdd
): TradeFinderOffer {
  const sortedGive = sortSlotsByValue(give);
  const sortedGet = sortSlotsByValue(get);
  const gSum = computeSlotsSummary(sortedGive);
  const rSum = computeSlotsSummary(sortedGet);
  const diff = rSum.total - gSum.total;
  const base = gSum.total > 0 ? gSum.total : rSum.total > 0 ? rSum.total : 1;
  const pctDiff = (diff / base) * 100;

  return {
    id,
    give: sortedGive,
    get: sortedGet,
    giveTotal: gSum.total,
    getTotal: rSum.total,
    diff,
    pctDiff,
    archetype,
    archetypeLabel: ARCHETYPE_LABELS[archetype],
    tagline,
    hasWishlist,
    giveLiq: gSum.liqLabel,
    getLiq: rSum.liqLabel,
    score,
    suggestedAdd,
  };
}

/**
 * Interleave top offers across archetypes while guaranteeing Offer #1 respects
 * win-first preference (never putting an overpay first when a clean Win/Fair deal exists).
 */
function interleaveByArchetype(
  candidates: TradeFinderOffer[],
  priorityOrder: OfferArchetype[],
  perBucketCap: number,
  maxTotal: number
): TradeFinderOffer[] {
  const buckets = new Map<OfferArchetype, TradeFinderOffer[]>();
  for (const arch of priorityOrder) buckets.set(arch, []);

  for (const offer of candidates) {
    const arr = buckets.get(offer.archetype);
    if (!arr) continue;
    arr.push(offer);
  }

  for (const arr of buckets.values()) {
    arr.sort((a, b) => b.score - a.score);
  }

  const picked: TradeFinderOffer[] = [];
  const usedIds = new Set<string>();
  const cursors = new Map<OfferArchetype, number>();
  for (const arch of priorityOrder) cursors.set(arch, 0);

  let madeProgress = true;
  while (picked.length < maxTotal && madeProgress) {
    madeProgress = false;
    for (const arch of priorityOrder) {
      if (picked.length >= maxTotal) break;
      const arr = buckets.get(arch) || [];
      const cur = cursors.get(arch) || 0;
      if (cur >= arr.length || cur >= perBucketCap) continue;
      const next = arr[cur];
      cursors.set(arch, cur + 1);
      if (usedIds.has(next.id)) continue;
      usedIds.add(next.id);
      picked.push(next);
      madeProgress = true;
    }
  }

  // Ensure Offer #1 is never an uncompensated overpay (>2.5%) if a clean Win/Fair/Wishlist/With-Adds offer exists
  if (picked.length >= 2) {
    const top = picked[0];
    const topOverpay =
      top.getTotal > 0 ? ((top.giveTotal - top.getTotal) / top.getTotal) * 100 : 0;
    if (
      topOverpay > 2.5 &&
      !top.hasWishlist &&
      top.suggestedAdd?.side !== "get"
    ) {
      const bestCleanIdx = picked.findIndex(
        (o) =>
          o.diff >= 0 || o.hasWishlist || o.suggestedAdd?.side === "get"
      );
      if (bestCleanIdx > 0) {
        const [clean] = picked.splice(bestCleanIdx, 1);
        picked.unshift(clean);
      }
    }
  }

  return picked;
}

export interface SelfVaultOffersOptions {
  offerSlots: FinderUnitSlot[];
  allUnits: MasterUnit[];
  wishlistIds?: Set<string>;
  hideDropping?: boolean;
  liquidOnly?: boolean;
  maxOffers?: number;
}

/**
 * Mode A: Given 1-5 units you put up from your Vault, build realistic market
 * packages biased toward Wins, Fair trades, true Upgrades, clean Splits, and Wishlist hits.
 */
export function generateSelfVaultOffers({
  offerSlots,
  allUnits,
  wishlistIds = new Set<string>(),
  hideDropping = true,
  liquidOnly = false,
  maxOffers = 20,
}: SelfVaultOffersOptions): TradeFinderResult {
  const cleanOffer = sortSlotsByValue(offerSlots.filter((s) => s.qty > 0));
  if (cleanOffer.length === 0) {
    return { offers: [], fallback: null, notice: null };
  }

  const offerSummary = computeSlotsSummary(cleanOffer);
  if (offerSummary.total <= 0) {
    if (offerSummary.hasOC) {
      return {
        offers: [],
        fallback: {
          code: "owner_choice",
          title: "Owner's Choice Units",
          message:
            "The units you picked are Owner's Choice (O/C), so they don't have a fixed listed value. Post them as Looking For Offers to collect live bids from traders.",
        },
        notice: null,
      };
    }
    return { offers: [], fallback: null, notice: null };
  }

  const offerTotal = offerSummary.total;
  const offerCount = offerSummary.totalQty;
  const offeredIds = new Set(cleanOffer.map((s) => s.unit.id));
  const maxSingleOffered = offerSummary.maxUnitVal;

  const pool = allUnits.filter((u) => {
    if (!isTradableMarketUnit(u)) return false;
    if (offeredIds.has(u.id)) return false;
    if (liquidOnly && getLiqScore(u.liquidity) < 2) return false;
    if (hideDropping && isRiskyStatus(u.status)) return false;
    return true;
  });

  const seenSig = new Set<string>();
  const allCandidates: TradeFinderOffer[] = [];

  const tryPush = (
    targets: FinderUnitSlot[],
    preferredArchetype: OfferArchetype,
    tagline: string
  ) => {
    const sig = canonicalSignature(targets);
    if (seenSig.has(sig)) return;

    const econ = assessOfferEconomics(cleanOffer, targets, wishlistIds, "get");
    if (!econ.allowed) return;

    seenSig.add(sig);

    // Ensure archetype label matches actual economics honestly
    let archetype = preferredArchetype;
    let finalTagline = tagline;

    if (econ.hasWishlist) {
      archetype = "wishlist";
      finalTagline =
        econ.winPct >= 2
          ? `Hits your Wishlist at a +${econ.winPct.toFixed(1)}% value win`
          : econ.overpayPct > 1.5
          ? `Slight ${econ.overpayPct.toFixed(1)}% add to land your Wishlist target`
          : "Fair trade right into your Wishlist target";
    } else if (preferredArchetype === "upgrade" && !econ.isTrueUpgrade) {
      archetype = econ.winPct >= 2.5 ? "win_deal" : "exact_match";
    } else if (
      preferredArchetype === "swap" &&
      econ.winPct >= 2.5
    ) {
      archetype = "win_deal";
      finalTagline = `Solid +${econ.winPct.toFixed(1)}% value win in one clean unit`;
    } else if (
      preferredArchetype === "swap" &&
      Math.abs(econ.overpayPct) <= 2.5
    ) {
      archetype = "exact_match";
    }

    const score = scoreOfferQuality(cleanOffer, targets, econ, "self");
    allCandidates.push(
      makeOffer(
        `${archetype}-${sig}`,
        cleanOffer,
        targets,
        archetype,
        finalTagline,
        econ.hasWishlist,
        score
      )
    );
  };

  // 1. WISHLIST HITS (single unit or wishlist unit + meaningful add)
  const wishlistPool = pool.filter((u) => wishlistIds.has(u.id));
  for (const wu of wishlistPool) {
    const wVal = getUnitConservativeValue(wu);
    if (wVal >= offerTotal * 0.92 && wVal <= offerTotal * 1.15) {
      tryPush(
        [{ unit: wu, qty: 1 }],
        "wishlist",
        "Direct trade into your Wishlist target"
      );
    } else if (wVal >= offerTotal * 0.3 && wVal <= offerTotal * 0.92) {
      const targetSum = offerTotal * 1.03; // aim slightly favorable
      const remainder = targetSum - wVal;
      let bestAdd: MasterUnit | null = null;
      let bestScore = -Infinity;
      for (const add of pool) {
        if (add.id === wu.id) continue;
        const aVal = getUnitConservativeValue(add);
        if (aVal < offerTotal * 0.06) continue;
        if (aVal < remainder * 0.85 || aVal > remainder * 1.15) continue;
        const s =
          getLiqScore(add.liquidity) * 10 -
          (Math.abs(aVal - remainder) / Math.max(1, remainder)) * 30;
        if (s > bestScore) {
          bestScore = s;
          bestAdd = add;
        }
      }
      if (bestAdd) {
        tryPush(
          [
            { unit: wu, qty: 1 },
            { unit: bestAdd, qty: 1 },
          ],
          "wishlist",
          "Hits your Wishlist target plus a balanced add"
        );
      } else {
        // Flexible filler add when no single market unit fits the remaining gap cleanly
        const rawGap = Math.round(offerTotal - wVal);
        const excluded = new Set([...offeredIds, wu.id]);
        const suggestedAdd = buildSuggestedAdd(
          "get",
          rawGap,
          allUnits,
          excluded,
          hideDropping
        );
        if (suggestedAdd) {
          const sig = `wadd-${wu.id}`;
          if (!seenSig.has(sig)) {
            seenSig.add(sig);
            allCandidates.push(
              makeOffer(
                sig,
                cleanOffer,
                [{ unit: wu, qty: 1 }],
                "wishlist",
                `Hits your Wishlist plus ${suggestedAdd.label}`,
                true,
                148 + getLiqScore(wu.liquidity) * 4,
                suggestedAdd
              )
            );
          }
        }
      }
    }
  }

  // 2. TRUE UPGRADES (strictly higher single lead unit)
  const upgradeMin = offerTotal * 0.945;
  const upgradeMax = offerTotal * 1.14;
  for (const u of pool) {
    const val = getUnitConservativeValue(u);
    if (val <= maxSingleOffered) continue;
    if (val < upgradeMin || val > upgradeMax) continue;
    tryPush(
      [{ unit: u, qty: 1 }],
      "upgrade",
      val >= offerTotal
        ? offerCount >= 2
          ? "Consolidate your bundle into 1 stronger lead at a win"
          : "Step up to a higher-value lead unit"
        : "Consolidate your bundle into 1 cleaner lead unit"
    );
  }

  // 3. VALUE WINS & FAIR SWAPS (single unit around same or slightly higher value)
  for (const u of pool) {
    const val = getUnitConservativeValue(u);
    if (val < offerTotal * 0.98 || val > offerTotal * 1.14) continue;
    const isWin = val >= offerTotal * 1.025;
    const liqBoost = getLiqScore(u.liquidity) - offerSummary.liqScore;
    tryPush(
      [{ unit: u, qty: 1 }],
      isWin ? "win_deal" : "swap",
      isWin
        ? `Clean +${(((val - offerTotal) / offerTotal) * 100).toFixed(1)}% value win`
        : liqBoost >= 0.5
        ? "Fair swap into faster-moving demand"
        : "Even value trade in the same bracket"
    );
  }

  // 4. MULTIPLES (2x or 3x clean copies at Even or Win, never at a loss)
  for (const u of pool) {
    const val = getUnitConservativeValue(u);
    for (const mult of [2, 3] as const) {
      const sum = val * mult;
      if (sum < offerTotal || sum > offerTotal * 1.16) continue;
      tryPush(
        [{ unit: u, qty: mult }],
        "multiples",
        sum > offerTotal * 1.02
          ? `Break into ${mult} clean copies with +${(
              ((sum - offerTotal) / offerTotal) *
              100
            ).toFixed(1)}% extra value`
          : `Break into ${mult} clean copies for easier adds`
      );
    }
  }

  // 5. 2-UNIT & 3-UNIT SPLITS (Even or Downgrade Win, meaningful pieces only, zero dust)
  const minSplitPiece = Math.max(offerTotal * 0.12, 1);
  const splitCandidates = pool
    .filter((u) => {
      const v = getUnitConservativeValue(u);
      return v >= minSplitPiece && v <= offerTotal * 0.85;
    })
    .sort(
      (a, b) =>
        Number(wishlistIds.has(b.id)) - Number(wishlistIds.has(a.id)) ||
        getLiqScore(b.liquidity) - getLiqScore(a.liquidity) ||
        getUnitConservativeValue(b) - getUnitConservativeValue(a)
    )
    .slice(0, 60);

  for (let i = 0; i < splitCandidates.length; i++) {
    const u1 = splitCandidates[i];
    const v1 = getUnitConservativeValue(u1);
    for (let j = i + 1; j < splitCandidates.length; j++) {
      const u2 = splitCandidates[j];
      const v2 = getUnitConservativeValue(u2);
      const sum = v1 + v2;
      if (sum < offerTotal || sum > offerTotal * 1.16) continue;
      const winPct = ((sum - offerTotal) / offerTotal) * 100;
      tryPush(
        [
          { unit: u1, qty: 1 },
          { unit: u2, qty: 1 },
        ],
        "split",
        winPct >= 2.5
          ? `Downgrade split with a +${winPct.toFixed(1)}% value win`
          : "Even 2-unit split into flexible pieces"
      );
    }
  }

  // 3-unit splits for high-value blocks
  if (offerTotal >= 2000 && splitCandidates.length >= 3) {
    const topFor3 = splitCandidates.slice(0, 26);
    let found3 = 0;
    for (let i = 0; i < topFor3.length && found3 < 8; i++) {
      const u1 = topFor3[i];
      const v1 = getUnitConservativeValue(u1);
      if (v1 > offerTotal * 0.68 || v1 < offerTotal * 0.34) continue;
      for (let j = i + 1; j < topFor3.length && found3 < 8; j++) {
        const u2 = topFor3[j];
        const v2 = getUnitConservativeValue(u2);
        if (v1 + v2 >= offerTotal * 0.94) continue;
        const minNeeded = Math.max(offerTotal - (v1 + v2), offerTotal * 0.08);
        const maxNeeded = offerTotal * 1.16 - (v1 + v2);
        for (let k = j + 1; k < topFor3.length; k++) {
          const u3 = topFor3[k];
          const v3 = getUnitConservativeValue(u3);
          if (v3 < minNeeded || v3 > maxNeeded) continue;
          const sum = v1 + v2 + v3;
          const winPct = ((sum - offerTotal) / offerTotal) * 100;
          tryPush(
            [
              { unit: u1, qty: 1 },
              { unit: u2, qty: 1 },
              { unit: u3, qty: 1 },
            ],
            "split",
            winPct >= 2.5
              ? `3-unit downgrade win (+${winPct.toFixed(1)}% value)`
              : "3-unit split with balanced adds"
          );
          found3++;
          break;
        }
      }
    }
  }

  // 6. WITH ADDS (single desirable unit slightly below your offer + clean filler add, e.g. +500 add)
  const withAddCandidates = pool
    .filter((u) => {
      const v = getUnitConservativeValue(u);
      const rawGap = offerTotal - v;
      return rawGap >= 50 && rawGap <= offerTotal * 0.32 && v >= offerTotal * 0.68;
    })
    .sort((a, b) => {
      const ga = offerTotal - getUnitConservativeValue(a);
      const gb = offerTotal - getUnitConservativeValue(b);
      return (
        Number(wishlistIds.has(b.id)) - Number(wishlistIds.has(a.id)) ||
        getLiqScore(b.liquidity) - getLiqScore(a.liquidity) ||
        ga - gb
      );
    })
    .slice(0, 6);

  for (const u of withAddCandidates) {
    const v = getUnitConservativeValue(u);
    const rawGap = Math.round(offerTotal - v);
    const excluded = new Set([...offeredIds, u.id]);
    const suggestedAdd = buildSuggestedAdd(
      "get",
      rawGap,
      allUnits,
      excluded,
      hideDropping
    );
    if (!suggestedAdd) continue;
    const isWish = wishlistIds.has(u.id);
    const sig = `add-${u.id}`;
    if (seenSig.has(sig)) continue;
    seenSig.add(sig);
    const gapPct = rawGap / Math.max(1, offerTotal);
    const score =
      122 +
      (isWish ? 34 : 0) +
      getLiqScore(u.liquidity) * 7 -
      gapPct * 24 +
      (u.status === "rising" || u.status === "hyped" ? 6 : 0);
    allCandidates.push(
      makeOffer(
        `with_adds-${sig}`,
        cleanOffer,
        [{ unit: u, qty: 1 }],
        isWish ? "wishlist" : "with_adds",
        `Ask them for ${suggestedAdd.label} on top of ${u.name}`,
        isWish,
        score,
        suggestedAdd
      )
    );
  }

  const priorityOrder: OfferArchetype[] =
    offerCount >= 2
      ? [
          "wishlist",
          "win_deal",
          "upgrade",
          "exact_match",
          "with_adds",
          "split",
          "multiples",
        ]
      : [
          "wishlist",
          "win_deal",
          "exact_match",
          "with_adds",
          "split",
          "upgrade",
          "multiples",
        ];

  const offers = interleaveByArchetype(
    allCandidates,
    priorityOrder,
    5,
    maxOffers
  );

  if (offers.length === 0) {
    return {
      offers: [],
      fallback: {
        code: "no_matches",
        title: "No Matches With Those Filters",
        message:
          "Try turning off Good Demand or Safe Units, or pick different units to offer.",
        targetTotal: offerTotal,
      },
      notice: null,
    };
  }

  const notice = offerSummary.hasOC
    ? "Owner's Choice units aren't counted in the total value."
    : null;

  return { offers, fallback: null, notice };
}

export interface CounterOfferOptions {
  targetSlots: FinderUnitSlot[];
  myVaultItems: InventoryItem[];
  allUnits: MasterUnit[];
  isSignedIn: boolean;
  wishlistIds?: Set<string>;
  pinnedGiveSlots?: FinderUnitSlot[];
  hideDropping?: boolean;
  maxOffers?: number;
}

interface ResolvedOwnedEntry {
  unit: MasterUnit;
  val: number;
  ownedQty: number;
  liqScore: number;
  isRisky: boolean;
}

/**
 * Mode B: Given another player's "Looking For Offers" listing (or units picked
 * from their Vault), search YOUR unlocked Vault for realistic 1-to-5-slot offers:
 * - Hard-excludes every unit already on the target listing (zero overlap!)
 * - Eliminates bloated adds (stops adding once at/above target + Pareto pruning)
 * - Eliminates dust padding (<5% slot share on >=1,000 deals)
 * - Ranks Wins and Fair deals first; allows slight overpay ONLY for true upgrades or Wishlist hits
 */
export function generateCounterOffersFromVault({
  targetSlots,
  myVaultItems,
  allUnits,
  isSignedIn,
  wishlistIds = new Set<string>(),
  pinnedGiveSlots = [],
  hideDropping = false,
  maxOffers = 18,
}: CounterOfferOptions): TradeFinderResult {
  const cleanTargets = sortSlotsByValue(targetSlots.filter((s) => s.qty > 0));
  const cleanPinnedGive = sortSlotsByValue(
    pinnedGiveSlots.filter((s) => s.qty > 0)
  );
  const targetSummary = computeSlotsSummary(cleanTargets);

  if (!isSignedIn) {
    return {
      offers: [],
      fallback: {
        code: "guest",
        title: "Sign In To Match Your Vault",
        message:
          "Log in with Discord so Offer Finder can scan your unlocked Vault and build offers you can actually send.",
        targetTotal: targetSummary.total,
      },
      notice: null,
    };
  }

  const unitMap = new Map<string, MasterUnit>();
  for (const u of allUnits) unitMap.set(u.id, u);

  const targetIdSet = new Set(cleanTargets.map((t) => t.unit.id));

  // Reject if a user-pinned give unit overlaps the target listing
  if (cleanPinnedGive.some((p) => targetIdSet.has(p.unit.id))) {
    return {
      offers: [],
      fallback: {
        code: "same_units_only",
        title: "Same Unit On Both Sides",
        message:
          "Remove units from your included offer that are already on their listing.",
        targetTotal: targetSummary.total,
      },
      notice: null,
    };
  }

  const pinnedQtyById = new Map<string, number>();
  for (const p of cleanPinnedGive) {
    pinnedQtyById.set(p.unit.id, (pinnedQtyById.get(p.unit.id) || 0) + p.qty);
  }
  const pinnedGiveSummary = computeSlotsSummary(cleanPinnedGive);

  let unlockedTotalAll = 0;
  let unlockedTotalEligible = 0;
  let overlapTotal = 0;
  let overlapUnique = 0;
  let lockedTotal = 0;
  let lockedUnique = 0;
  let unlockedQty = 0;
  const eligibleEntries: ResolvedOwnedEntry[] = [];
  const ocUnlockedEntries: { unit: MasterUnit; ownedQty: number }[] = [];

  for (const item of myVaultItems) {
    if (item.quantity <= 0) continue;
    const master = unitMap.get(item.unit_id);
    if (!master) continue;
    const val = getUnitConservativeValue(master);

    if (item.is_pinned) {
      lockedUnique += 1;
      lockedTotal += val * item.quantity;
      continue;
    }

    if (isOwnerChoiceUnit(master)) {
      if (!targetIdSet.has(master.id)) {
        ocUnlockedEntries.push({ unit: master, ownedQty: item.quantity });
      }
      unlockedQty += item.quantity;
      continue;
    }

    if (val <= 0) continue;
    const sub = val * item.quantity;
    unlockedTotalAll += sub;
    unlockedQty += item.quantity;

    // HARD INVARIANT: Never offer units that are already on their listing!
    if (targetIdSet.has(master.id)) {
      overlapUnique += 1;
      overlapTotal += sub;
      continue;
    }

    unlockedTotalEligible += sub;

    // Subtract quantity already committed in cleanPinnedGive so we never double-count owned copies
    const alreadyPinned = pinnedQtyById.get(master.id) || 0;
    const remainingQty = Math.max(0, item.quantity - alreadyPinned);
    if (remainingQty <= 0) continue;

    eligibleEntries.push({
      unit: master,
      val,
      ownedQty: remainingQty,
      liqScore: getLiqScore(master.liquidity),
      isRisky: isRiskyStatus(master.status),
    });
  }

  const vaultSummary: VaultSnapshotSummary = {
    totalUnique:
      eligibleEntries.length +
      overlapUnique +
      ocUnlockedEntries.length +
      lockedUnique,
    unlockedUnique:
      eligibleEntries.length + overlapUnique + ocUnlockedEntries.length,
    unlockedQty,
    lockedUnique,
    unlockedTotal: unlockedTotalAll,
    lockedTotal,
  };

  if (myVaultItems.length === 0 || vaultSummary.totalUnique === 0) {
    return {
      offers: [],
      fallback: {
        code: "empty_vault",
        title: "Your Vault Is Empty",
        message:
          "Add your units to My Vault first so Offer Finder can build real trades for you automatically.",
        unlockedTotal: 0,
        targetTotal: targetSummary.total,
      },
      notice: null,
      vaultSummary,
    };
  }

  if (
    eligibleEntries.length === 0 &&
    cleanPinnedGive.length === 0 &&
    ocUnlockedEntries.length === 0 &&
    overlapUnique === 0
  ) {
    return {
      offers: [],
      fallback: {
        code: "all_locked",
        title: "All Vault Units Are Locked",
        message: `You have ${lockedUnique} locked ${
          lockedUnique === 1 ? "unit" : "units"
        } (${lockedTotal.toLocaleString()} value) protected in your Vault. Unlock the ones you're willing to trade to see offers.`,
        unlockedTotal: 0,
        lockedTotal,
        lockedCount: lockedUnique,
        targetTotal: targetSummary.total,
      },
      notice: null,
      vaultSummary,
    };
  }

  // Pure Owner's Choice target
  if (targetSummary.total <= 0) {
    if (targetSummary.hasOC) {
      const sortedTop = [...eligibleEntries].sort((a, b) => b.val - a.val);
      const starterOffers: TradeFinderOffer[] = [];
      if (sortedTop.length >= 1) {
        starterOffers.push(
          makeOffer(
            `oc-lead-${sortedTop[0].unit.id}`,
            [{ unit: sortedTop[0].unit, qty: 1 }],
            cleanTargets,
            "swap",
            "Starter pitch using your top unlocked unit",
            wishlistIds.has(cleanTargets[0]?.unit.id || ""),
            100
          )
        );
      }
      if (sortedTop.length >= 2) {
        starterOffers.push(
          makeOffer(
            `oc-pair-${sortedTop[0].unit.id}-${sortedTop[1].unit.id}`,
            [
              { unit: sortedTop[0].unit, qty: 1 },
              { unit: sortedTop[1].unit, qty: 1 },
            ],
            cleanTargets,
            "value_bundle",
            "Stronger 2-unit opening offer from your Vault",
            wishlistIds.has(cleanTargets[0]?.unit.id || ""),
            95
          )
        );
      }
      return {
        offers: starterOffers,
        fallback: {
          code: "owner_choice",
          title: "Owner's Choice Listing",
          message:
            "Everything on this listing is Owner's Choice, so there's no fixed value. Use your best unlocked units as a starting offer or message them directly.",
          unlockedTotal: unlockedTotalEligible,
          targetTotal: 0,
        },
        notice: null,
        vaultSummary,
      };
    }

    return {
      offers: [],
      fallback: {
        code: "no_matches",
        title: "No Valued Units Yet",
        message:
          "This listing doesn't have listed values yet. Open it in the Analyzer to make your own offer.",
        unlockedTotal: unlockedTotalEligible,
        targetTotal: 0,
      },
      notice: null,
      vaultSummary,
    };
  }

  const targetTotal = targetSummary.total;
  const targetHasWish = cleanTargets.some((t) => wishlistIds.has(t.unit.id));
  const minFeasibleGive = targetTotal * 0.84;

  // Fallback: Excluding units already on the listing left too little value
  if (unlockedTotalEligible < minFeasibleGive) {
    if (
      overlapUnique > 0 &&
      unlockedTotalEligible + overlapTotal >= minFeasibleGive
    ) {
      return {
        offers: [],
        fallback: {
          code: "same_units_only",
          title: "No Other Units Left To Offer",
          message:
            "We skipped units already on their listing so you aren't offering the same thing back. Add or unlock other units in your Vault to see offers.",
          unlockedTotal: unlockedTotalEligible,
          lockedTotal,
          lockedCount: lockedUnique,
          targetTotal,
          shortfall: Math.max(0, Math.round(targetTotal - unlockedTotalEligible)),
        },
        notice: null,
        vaultSummary,
      };
    }

    const shortfall = Math.max(
      0,
      Math.round(targetTotal - unlockedTotalEligible)
    );
    return {
      offers: [],
      fallback: {
        code: "insufficient_value",
        title: "Not Enough Unlocked Value",
        message:
          lockedTotal > 0 &&
          unlockedTotalEligible + lockedTotal >= minFeasibleGive
            ? `Your unlocked units are short by ${shortfall.toLocaleString()}. You have ${lockedTotal.toLocaleString()} locked in your Vault if you want to unlock some.`
            : `Your unlocked units (${unlockedTotalEligible.toLocaleString()}) are short by ${shortfall.toLocaleString()} for this ${targetTotal.toLocaleString()} listing.`,
        unlockedTotal: unlockedTotalEligible,
        lockedTotal,
        lockedCount: lockedUnique,
        targetTotal,
        shortfall,
      },
      notice: null,
      vaultSummary,
    };
  }

  // Determine exact max allowed give total from economic rules
  const maxPossibleOverpayRatio = targetHasWish ? 1.075 : 1.055;
  const maxFeasibleGive = targetTotal * maxPossibleOverpayRatio;

  // Fallback: Smallest eligible unlocked unit far exceeds target (>2.5x)
  const ascending = [...eligibleEntries].sort((a, b) => a.val - b.val);
  const smallest = ascending[0];
  if (cleanPinnedGive.length === 0 && smallest && smallest.val > maxFeasibleGive) {
    const rawGap = Math.round(smallest.val - targetTotal);
    const excluded = new Set([...targetIdSet, smallest.unit.id]);
    const suggestedAdd = buildSuggestedAdd(
      "get",
      rawGap,
      allUnits,
      excluded,
      hideDropping
    );
    const closestOffer = makeOffer(
      `oversized-${smallest.unit.id}`,
      [{ unit: smallest.unit, qty: 1 }],
      cleanTargets,
      "with_adds",
      suggestedAdd
        ? `Ask them to add ${suggestedAdd.label} on top`
        : "Your smallest unlocked unit (ask them for adds)",
      targetHasWish,
      50,
      suggestedAdd
    );

    // If moderately above target (up to 2.25x, e.g. 10,500 vs 10,000 -> +500 add, or 25k vs 20k -> +5k add),
    // return real actionable "With Adds" offers instead of a dead empty fallback!
    if (smallest.val <= targetTotal * 2.25 && suggestedAdd) {
      const addOffers: TradeFinderOffer[] = ascending
        .filter((e) => e.val <= targetTotal * 2.25 && e.val > maxFeasibleGive)
        .slice(0, 4)
        .map((e) => {
          const g = Math.round(e.val - targetTotal);
          const sAdd = buildSuggestedAdd(
            "get",
            g,
            allUnits,
            new Set([...targetIdSet, e.unit.id]),
            hideDropping
          );
          return makeOffer(
            `co-add-${e.unit.id}`,
            [{ unit: e.unit, qty: 1 }],
            cleanTargets,
            "with_adds",
            sAdd
              ? `Your ${e.unit.name} is higher: ask for ${sAdd.label}`
              : "Ask them to add on top",
            targetHasWish,
            115 - (g / targetTotal) * 20,
            sAdd
          );
        });
      return {
        offers: addOffers,
        fallback: null,
        notice: `Your unlocked units are worth more than this ${targetTotal.toLocaleString()} listing. Ask them for the listed adds on top.`,
        vaultSummary,
        closestOffer,
      };
    }

    return {
      offers: [],
      fallback: {
        code: "oversized_units",
        title: "Your Units Are Worth Way More",
        message: `Your smallest unlocked unit is ${smallest.unit.name} (${smallest.val.toLocaleString()}), which is much higher than their ${targetTotal.toLocaleString()} listing. Open it in the Analyzer and ask them to add about ${rawGap.toLocaleString()}.`,
        unlockedTotal: unlockedTotalEligible,
        targetTotal,
        smallestUnitValue: smallest.val,
        smallestUnitName: smallest.unit.name,
      },
      notice: null,
      vaultSummary,
      closestOffer,
    };
  }

  // Apply hideDropping only when enough clean value remains
  const cleanPool = hideDropping
    ? eligibleEntries.filter((e) => !e.isRisky)
    : eligibleEntries;
  const cleanPoolTotal = cleanPool.reduce(
    (sum, e) => sum + e.val * e.ownedQty,
    0
  );
  const activeEntries =
    cleanPoolTotal >= minFeasibleGive ? cleanPool : eligibleEntries;

  // Exclude dust units (cannot even reach 5% of trade value with usable qty) and oversized units
  const minSlotShareVal = targetTotal >= 1000 ? targetTotal * 0.05 : 1;
  const maxAddBudget = Math.max(0, maxFeasibleGive - pinnedGiveSummary.total);
  const usableDesc = [...activeEntries]
    .filter((e) => {
      if (e.val > maxAddBudget) return false;
      const maxContrib = e.val * Math.min(e.ownedQty, 3);
      return maxContrib >= minSlotShareVal;
    })
    .sort((a, b) => b.val - a.val);

  // Stratified pool of up to 34 best entries so mid-tier bridge units are never dropped in large vaults
  let pool: ResolvedOwnedEntry[];
  if (usableDesc.length <= 34) {
    pool = usableDesc;
  } else {
    const highSlice = usableDesc.filter((e) => e.val >= targetTotal * 0.45).slice(0, 12);
    const midSlice = usableDesc
      .filter((e) => e.val >= targetTotal * 0.15 && e.val < targetTotal * 0.45)
      .sort((a, b) => b.liqScore - a.liqScore || b.val - a.val)
      .slice(0, 12);
    const smallSlice = usableDesc
      .filter((e) => e.val < targetTotal * 0.15)
      .sort((a, b) => b.liqScore - a.liqScore || b.val - a.val)
      .slice(0, 10);
    const picked = new Map<string, ResolvedOwnedEntry>();
    for (const e of [...highSlice, ...midSlice, ...smallSlice, ...usableDesc]) {
      if (picked.size >= 34) break;
      picked.set(e.unit.id, e);
    }
    pool = Array.from(picked.values()).sort((a, b) => b.val - a.val);
  }

  const seenOfferSigs = new Set<string>();
  const collected: TradeFinderOffer[] = [];

  const mergeWithPinned = (added: FinderUnitSlot[]): FinderUnitSlot[] => {
    if (cleanPinnedGive.length === 0) return added;
    const byId = new Map<string, FinderUnitSlot>();
    for (const p of cleanPinnedGive) {
      byId.set(p.unit.id, { ...p });
    }
    for (const a of added) {
      const ex = byId.get(a.unit.id);
      if (ex) {
        ex.qty += a.qty;
      } else {
        byId.set(a.unit.id, { ...a });
      }
    }
    return sortSlotsByValue(Array.from(byId.values()));
  };

  const classifyAndCollect = (addedSlots: FinderUnitSlot[]) => {
    const slots = mergeWithPinned(addedSlots);
    const sig = canonicalSignature(slots);
    if (seenOfferSigs.has(sig)) return;

    // Only enforce dust rule on engine-chosen slots (allow user's pinned anchor as-is)
    const dustMode = cleanPinnedGive.length === 0 ? "give" : "none";
    const econ = assessOfferEconomics(slots, cleanTargets, wishlistIds, dustMode);
    if (!econ.allowed) return;

    const gSum = computeSlotsSummary(slots);

    // Ensure every engine-added slot is meaningful (>= 5% of total on >= 1000 deals)
    if (cleanPinnedGive.length > 0 && gSum.total >= 1000) {
      for (const a of addedSlots) {
        const sub = getUnitConservativeValue(a.unit) * a.qty;
        if (sub / gSum.total < 0.05) return;
      }
    }

    // PARETO BLOAT GUARD: if we're overpaying, check if dropping 1 copy of ANY non-pinned added unit
    // still produces a valid offer closer to fair value (or a clean win). If so, prune!
    if (gSum.total > targetTotal) {
      const droppable = cleanPinnedGive.length > 0 ? addedSlots : slots;
      for (const s of droppable) {
        const unitVal = getUnitConservativeValue(s.unit);
        if (slots.length > 1 || s.qty > 1) {
          const reducedGive = gSum.total - unitVal;
          if (
            reducedGive >= targetTotal * 0.88 &&
            Math.abs(reducedGive - targetTotal) < Math.abs(gSum.total - targetTotal)
          ) {
            return;
          }
        }
      }
    }

    seenOfferSigs.add(sig);

    let archetype: OfferArchetype;
    let tagline: string;

    if (targetSummary.hasOC) {
      // Mixed O/C + numeric target: never claim a false "Win" when O/C is unpriced
      archetype = slots.length === 1 && slots[0].qty === 1 ? "swap" : "value_bundle";
      tagline = "Matches the listed value. Talk through extra adds for O/C.";
    } else if (econ.hasWishlist) {
      archetype = "wishlist";
      tagline =
        econ.winPct >= 2
          ? `Gets your Wishlist unit at a +${econ.winPct.toFixed(1)}% win`
          : econ.overpayPct > 1.5
          ? `Small ${econ.overpayPct.toFixed(1)}% add for your Wishlist unit`
          : "Fair offer for your Wishlist unit";
    } else if (econ.winPct >= 2.5) {
      archetype = "win_deal";
      tagline = econ.isDowngrade
        ? `Downgrade with a +${econ.winPct.toFixed(1)}% win`
        : `Nice +${econ.winPct.toFixed(1)}% win using your units`;
    } else if (econ.isTrueUpgrade) {
      archetype = "upgrade";
      tagline =
        econ.overpayPct > 1.5
          ? `Upgrade into a bigger unit (+${econ.overpayPct.toFixed(1)}% small add)`
          : "Upgrade into a stronger unit";
    } else if (econ.isDemandUpgrade && econ.overpayPct > 1.5) {
      archetype = "demand_upgrade";
      tagline = "Swap slower units for ones that trade faster";
    } else if (Math.abs(econ.overpayPct) <= 2.5 && slots.length <= 3) {
      if (gSum.liqScore >= 2.5 && !gSum.hasWeak) {
        archetype = "liquid_offer";
        tagline = "Fair offer using units that trade fast";
      } else {
        archetype = "exact_match";
        tagline =
          slots.length === 1
            ? "Fair 1 for 1 right around the same value"
            : `Fair ${slots.length}-unit offer right around the same value`;
      }
    } else if (slots.length === 1 && slots[0].qty === 1) {
      archetype = "swap";
      tagline = "One of your units for their listing";
    } else {
      archetype = "value_bundle";
      tagline = `${slots.length} of your units matching their listing`;
    }

    const score = scoreOfferQuality(slots, cleanTargets, econ, "counter");
    collected.push(
      makeOffer(
        `co-${sig}`,
        slots,
        cleanTargets,
        archetype,
        tagline,
        econ.hasWishlist,
        score
      )
    );
  };

  // Precompute suffix max sums for fast branch-and-bound pruning
  const suffixMax = new Array<number>(pool.length + 1).fill(0);
  for (let i = pool.length - 1; i >= 0; i--) {
    const capQty = Math.min(pool[i].ownedQty, 3);
    suffixMax[i] = suffixMax[i + 1] + pool[i].val * capQty;
  }

  // Min total gives realistic wins up to +18% (targetTotal / 1.18 ≈ 0.847)
  const searchMin = targetTotal * 0.845;
  const searchMax = maxFeasibleGive;
  let visited = 0;
  const MAX_NODES = 2800;
  const current: FinderUnitSlot[] = [];

  const dfs = (idx: number, currentSum: number, distinctUsed: number) => {
    if (visited >= MAX_NODES || collected.length >= 90) return;
    visited++;

    if (
      (current.length > 0 || cleanPinnedGive.length > 0) &&
      currentSum >= searchMin &&
      currentSum <= searchMax
    ) {
      classifyAndCollect([...current]);
      // Once we hit or exceed targetTotal, NEVER pile more units on top (prevents bloated overpay!)
      if (currentSum >= targetTotal) return;
    }

    if (idx >= pool.length) return;
    if (currentSum >= searchMax) return;
    if (currentSum + suffixMax[idx] < searchMin) return;

    const entry = pool[idx];
    const isAlreadyRow = pinnedQtyById.has(entry.unit.id);
    if (!isAlreadyRow && distinctUsed >= 5) {
      dfs(idx + 1, currentSum, distinctUsed);
      return;
    }

    const maxUsefulQty = Math.min(
      entry.ownedQty,
      3,
      Math.floor((searchMax - currentSum) / entry.val)
    );

    // Prefer smaller quantities first when near target so clean combos are explored before spam
    for (let q = 1; q <= maxUsefulQty; q++) {
      const slotSub = entry.val * q;
      if (
        (current.length > 0 || cleanPinnedGive.length > 0) &&
        targetTotal >= 1000 &&
        slotSub < minSlotShareVal
      ) {
        continue;
      }
      current.push({ unit: entry.unit, qty: q });
      dfs(idx + 1, currentSum + slotSub, distinctUsed + (isAlreadyRow ? 0 : 1));
      current.pop();
      if (visited >= MAX_NODES || collected.length >= 90) return;
    }

    dfs(idx + 1, currentSum, distinctUsed);
  };

  dfs(0, pinnedGiveSummary.total, cleanPinnedGive.length);

  // Also add up to 2 single-unit "ask them to add" options when a clean unlocked unit sits above target
  if (cleanPinnedGive.length === 0 && !targetSummary.hasOC) {
    const slightlyAbove = activeEntries
      .filter((e) => e.val >= targetTotal + 50 && e.val <= targetTotal * 1.38)
      .sort((a, b) => a.val - b.val)
      .slice(0, 2);
    for (const e of slightlyAbove) {
      const rawGap = Math.round(e.val - targetTotal);
      const sAdd = buildSuggestedAdd(
        "get",
        rawGap,
        allUnits,
        new Set([...targetIdSet, e.unit.id]),
        hideDropping
      );
      if (!sAdd) continue;
      const sig = `askgap-${e.unit.id}`;
      if (seenOfferSigs.has(sig)) continue;
      seenOfferSigs.add(sig);
      collected.push(
        makeOffer(
          `co-${sig}`,
          [{ unit: e.unit, qty: 1 }],
          cleanTargets,
          "with_adds",
          `Offer ${e.unit.name} and ask for ${sAdd.label} on top`,
          targetHasWish,
          118 - (rawGap / targetTotal) * 28,
          sAdd
        )
      );
    }
  }

  // If no zero-add offer cleared, check for a modest shortfall where YOU add a small filler (+X add on your side)
  if (collected.length === 0 && !targetSummary.hasOC) {
    const bestFit = [...usableDesc].slice(0, 12);
    const greedy: FinderUnitSlot[] = [...cleanPinnedGive];
    let acc = pinnedGiveSummary.total;
    const usedIds = new Set(greedy.map((g) => g.unit.id));
    for (const entry of bestFit) {
      if (greedy.length >= 5 || usedIds.has(entry.unit.id)) continue;
      if (acc + entry.val <= targetTotal * 0.99) {
        greedy.push({ unit: entry.unit, qty: 1 });
        usedIds.add(entry.unit.id);
        acc += entry.val;
      }
    }
    const rawGap = Math.round(targetTotal - acc);
    if (greedy.length > 0 && rawGap >= 50 && rawGap <= targetTotal * 0.25) {
      const sAdd = buildSuggestedAdd(
        "give",
        rawGap,
        allUnits,
        new Set([...targetIdSet, ...usedIds]),
        hideDropping
      );
      if (sAdd) {
        collected.push(
          makeOffer(
            `co-giveadd-${canonicalSignature(greedy)}`,
            greedy,
            cleanTargets,
            "with_adds",
            `Close match: add ${sAdd.label} from your side`,
            targetHasWish,
            96 - (rawGap / targetTotal) * 25,
            sAdd
          )
        );
      }
    }
  }

  const offers = interleaveByArchetype(
    collected,
    [
      "wishlist",
      "win_deal",
      "exact_match",
      "liquid_offer",
      "upgrade",
      "demand_upgrade",
      "with_adds",
      "swap",
      "value_bundle",
    ],
    5,
    maxOffers
  );

  if (offers.length === 0) {
    // Build closest non-overlapping Vault preview so user still has a 1-click Analyzer path
    const greedySlots: FinderUnitSlot[] = [];
    let acc = 0;
    for (const entry of usableDesc) {
      if (greedySlots.length >= 5) break;
      if (acc + entry.val <= targetTotal * 1.15) {
        const take = Math.min(
          entry.ownedQty,
          3,
          Math.max(1, Math.floor((targetTotal - acc) / entry.val))
        );
        if (acc + entry.val * take <= targetTotal * 1.15) {
          greedySlots.push({ unit: entry.unit, qty: take });
          acc += entry.val * take;
        }
      }
      if (acc >= targetTotal * 0.88) break;
    }
    const closestOffer =
      greedySlots.length > 0
        ? makeOffer(
            `closest-${canonicalSignature(greedySlots)}`,
            greedySlots,
            cleanTargets,
            "value_bundle",
            "Closest combination currently in your Vault",
            targetHasWish,
            10
          )
        : null;

    return {
      offers: [],
      fallback: {
        code: "no_matches",
        title: "No Fair Combination Found",
        message:
          "Your unlocked Vault has enough total value, but your current unit sizes don't line up without a big overpay or tiny junk adds. Open in the Analyzer to plan adds.",
        unlockedTotal: unlockedTotalEligible,
        lockedTotal,
        targetTotal,
      },
      notice: null,
      vaultSummary,
      closestOffer,
    };
  }

  const notices: string[] = [];
  if (targetSummary.hasOC) {
    notices.push(
      "Their listing also includes Owner's Choice units. Treat this as a base offer and negotiate adds."
    );
  } else if (vaultSummary.unlockedQty <= 2) {
    notices.push(
      "You only have a couple of unlocked units in your Vault. Add more units to unlock extra offer options."
    );
  }

  return {
    offers,
    fallback: null,
    notice: notices.length > 0 ? notices[0] : null,
    vaultSummary,
  };
}

export interface TargetedTradeOptions {
  /** Units the user locked onto their Offering side (0..5) */
  giveSlots: FinderUnitSlot[];
  /** Units the user locked onto their Want side (0..5) */
  wantSlots: FinderUnitSlot[];
  /** User's own Vault inventory (used to fill Give adds or full Give packages) */
  myVaultItems: InventoryItem[];
  allUnits: MasterUnit[];
  isSignedIn: boolean;
  wishlistIds?: Set<string>;
  hideDropping?: boolean;
  liquidOnly?: boolean;
  maxOffers?: number;
}

/**
 * Unified 2-Way NBA 2K-style Trade Finder:
 * - Offering only -> discovers realistic Wins, Fair Swaps, Upgrades, Splits, Wishlist hits
 * - Want only -> scans your unlocked Vault for real offers to land those target units
 * - BOTH Offering + Want -> locks both sides and automatically fills fair adds on whichever
 *   side needs them (your Vault adds when Offering < Want, or market adds to ask for when Offering >= Want).
 */
export function generateTargetedTradeOffers({
  giveSlots,
  wantSlots,
  myVaultItems,
  allUnits,
  isSignedIn,
  wishlistIds = new Set<string>(),
  hideDropping = true,
  liquidOnly = false,
  maxOffers = 20,
}: TargetedTradeOptions): TradeFinderResult {
  const cleanGive = sortSlotsByValue(giveSlots.filter((s) => s.qty > 0));
  const cleanWant = sortSlotsByValue(wantSlots.filter((s) => s.qty > 0));

  if (cleanGive.length === 0 && cleanWant.length === 0) {
    return { offers: [], fallback: null, notice: null };
  }

  // Case 1: Offering only -> Self-Vault discovery
  if (cleanGive.length > 0 && cleanWant.length === 0) {
    return generateSelfVaultOffers({
      offerSlots: cleanGive,
      allUnits,
      wishlistIds,
      hideDropping,
      liquidOnly,
      maxOffers,
    });
  }

  // Treat explicitly chosen Want units as high-desire targets (same cap as Wishlist)
  const effectiveWishlist = new Set<string>(wishlistIds);
  for (const w of cleanWant) effectiveWishlist.add(w.unit.id);

  // Case 2: Want only -> Match directly from user's unlocked Vault
  if (cleanGive.length === 0 && cleanWant.length > 0) {
    return generateCounterOffersFromVault({
      targetSlots: cleanWant,
      myVaultItems,
      allUnits,
      isSignedIn,
      wishlistIds: effectiveWishlist,
      hideDropping,
      maxOffers,
    });
  }

  // Case 3: BOTH Offering and Want locked!
  if (hasSameUnitOverlap(cleanGive, cleanWant)) {
    return {
      offers: [],
      fallback: {
        code: "same_units_only",
        title: "Same Unit On Both Sides",
        message:
          "You put the same unit on both Offering and Want. Remove the duplicate from one side so we can build real adds.",
      },
      notice: null,
    };
  }

  const giveSum = computeSlotsSummary(cleanGive);
  const wantSum = computeSlotsSummary(cleanWant);

  if (giveSum.total <= 0 && wantSum.total <= 0) {
    return {
      offers: [],
      fallback: {
        code: "owner_choice",
        title: "Owner's Choice Trade",
        message:
          "Both sides are Owner's Choice (O/C) with no fixed value. Open this pair in the Analyzer or negotiate directly.",
      },
      notice: null,
    };
  }

  // Pure O/C on one side -> show direct trade with clear O/C notice
  if (giveSum.total <= 0 || wantSum.total <= 0) {
    const direct = makeOffer(
      `targeted-oc-${canonicalSignature(cleanGive)}=${canonicalSignature(cleanWant)}`,
      cleanGive,
      cleanWant,
      "swap",
      "Direct trade involving Owner's Choice (negotiate adds as needed)",
      cleanWant.some((w) => wishlistIds.has(w.unit.id)),
      80
    );
    return {
      offers: [direct],
      fallback: null,
      notice:
        "One side includes Owner's Choice units with no fixed listed value. Use this as a starting offer.",
    };
  }

  const collected: TradeFinderOffer[] = [];
  const seenPairs = new Set<string>();
  const giveIds = new Set(cleanGive.map((s) => s.unit.id));
  const wantIds = new Set(cleanWant.map((s) => s.unit.id));

  const addCandidate = (offer: TradeFinderOffer) => {
    const addTag = offer.suggestedAdd
      ? `+${offer.suggestedAdd.side}:${offer.suggestedAdd.amount}`
      : "";
    const key = `${canonicalSignature(offer.give)}=>${canonicalSignature(offer.get)}${addTag}`;
    if (seenPairs.has(key)) return;
    seenPairs.add(key);
    collected.push(offer);
  };

  // Path A: Check if the direct user-locked pair ALREADY passes economic rules
  const directEcon = assessOfferEconomics(
    cleanGive,
    cleanWant,
    effectiveWishlist,
    "none"
  );
  if (directEcon.allowed) {
    const isRealWishlist = cleanWant.some((w) => wishlistIds.has(w.unit.id));
    let arch: OfferArchetype = "swap";
    let tagline = "Direct trade works right as picked";
    if (wantSum.hasOC || giveSum.hasOC) {
      arch = "swap";
      tagline = "Direct base offer (negotiate adds for O/C)";
    } else if (isRealWishlist) {
      arch = "wishlist";
      tagline =
        directEcon.winPct >= 2
          ? `Direct trade lands your Wishlist at a +${directEcon.winPct.toFixed(1)}% win`
          : directEcon.overpayPct > 1.5
          ? `Direct slight ${directEcon.overpayPct.toFixed(1)}% add for your Wishlist`
          : "Direct fair trade into your Wishlist";
    } else if (directEcon.winPct >= 2.5) {
      arch = "win_deal";
      tagline = `Direct +${directEcon.winPct.toFixed(1)}% value win with no extra adds needed`;
    } else if (directEcon.isTrueUpgrade) {
      arch = "upgrade";
      tagline = "Direct upgrade into your chosen target";
    } else if (Math.abs(directEcon.overpayPct) <= 2.5) {
      arch = "exact_match";
      tagline = "Direct fair trade right on listed value";
    }

    const score =
      scoreOfferQuality(cleanGive, cleanWant, directEcon, "counter") + 6;
    addCandidate(
      makeOffer(
        `direct-${canonicalSignature(cleanGive)}-${canonicalSignature(cleanWant)}`,
        cleanGive,
        cleanWant,
        arch,
        tagline,
        isRealWishlist,
        score
      )
    );
  }

  let vaultFallback: TradeFinderFallback | null = null;
  let vaultSummary: VaultSnapshotSummary | undefined;

  // Path B: Offering < Want -> fill remaining Give slots using user's OTHER unlocked Vault units
  // AND include a clean flexible "+X add" option when the gap is reasonable!
  if (giveSum.total < wantSum.total * 0.99) {
    const rawGap = Math.round(wantSum.total - giveSum.total);
    const vaultRes = generateCounterOffersFromVault({
      targetSlots: cleanWant,
      myVaultItems,
      allUnits,
      isSignedIn,
      wishlistIds: effectiveWishlist,
      pinnedGiveSlots: cleanGive,
      hideDropping,
      maxOffers: 14,
    });
    vaultSummary = vaultRes.vaultSummary;
    if (vaultRes.offers.length > 0) {
      for (const o of vaultRes.offers) {
        const addedCount =
          o.give.reduce((s, x) => s + x.qty, 0) - giveSum.totalQty;
        const suffix =
          addedCount > 0 && !o.suggestedAdd
            ? ` (adds ${addedCount} from your Vault)`
            : "";
        addCandidate({
          ...o,
          hasWishlist: cleanWant.some((w) => wishlistIds.has(w.unit.id)),
          tagline: `${o.tagline}${suffix}`,
        });
      }
    } else {
      vaultFallback = vaultRes.fallback;
    }

    // Always offer a clean flexible "+X add" pitch on your side when the gap is modest (<= 35%)
    if (rawGap >= 50 && rawGap <= wantSum.total * 0.35 && !wantSum.hasOC && !giveSum.hasOC) {
      const sAdd = buildSuggestedAdd(
        "give",
        rawGap,
        allUnits,
        new Set([...giveIds, ...wantIds]),
        hideDropping
      );
      if (sAdd) {
        const isRealWish = cleanWant.some((w) => wishlistIds.has(w.unit.id));
        addCandidate(
          makeOffer(
            `give-add-${canonicalSignature(cleanGive)}-${canonicalSignature(cleanWant)}`,
            cleanGive,
            cleanWant,
            isRealWish ? "wishlist" : "with_adds",
            `You're a bit short. Add about ${sAdd.amount.toLocaleString()} on your side.`,
            isRealWish,
            104 - (rawGap / wantSum.total) * 20,
            sAdd
          )
        );
      }
    }
  }

  // Path C: Offering >= Want * 0.95 -> ask for realistic 1-to-2-unit market adds AND/OR a flexible "+X add"!
  const freeGetSlots = 5 - cleanWant.length;
  const directAskGap = Math.round(giveSum.total - wantSum.total);
  if (directAskGap >= 50 && !wantSum.hasOC && !giveSum.hasOC) {
    const sAdd = buildSuggestedAdd(
      "get",
      directAskGap,
      allUnits,
      new Set([...giveIds, ...wantIds]),
      hideDropping
    );
    if (sAdd) {
      const isRealWish = cleanWant.some((w) => wishlistIds.has(w.unit.id));
      addCandidate(
        makeOffer(
          `ask-flex-${canonicalSignature(cleanGive)}-${canonicalSignature(cleanWant)}`,
          cleanGive,
          cleanWant,
          "with_adds",
          `Your offer is ${directAskGap.toLocaleString()} higher. Ask for about ${sAdd.amount.toLocaleString()} on top.`,
          isRealWish,
          136 - Math.min(20, (directAskGap / Math.max(1, giveSum.total)) * 18),
          sAdd
        )
      );
    }
  }

  if (giveSum.total >= wantSum.total * 0.95 && freeGetSlots > 0) {
    const marketPool = allUnits.filter((u) => {
      if (!isTradableMarketUnit(u)) return false;
      if (giveIds.has(u.id) || wantIds.has(u.id)) return false;
      if (liquidOnly && getLiqScore(u.liquidity) < 2) return false;
      if (hideDropping && isRiskyStatus(u.status)) return false;
      return true;
    });

    const minFinalGet = giveSum.total; // Always Fair or Win when asking them to add!
    const maxFinalGet = giveSum.total * 1.16;
    const minAddPiece = giveSum.total >= 1000 ? giveSum.total * 0.05 : 1;

    const tryAskForAdds = (addedSlots: FinderUnitSlot[]) => {
      const mergedGet = sortSlotsByValue([...cleanWant, ...addedSlots]);
      const getTotal = computeSlotsSummary(mergedGet).total;
      if (getTotal >= 1000) {
        for (const a of addedSlots) {
          const sub = getUnitConservativeValue(a.unit) * a.qty;
          if (sub / getTotal < 0.05) return;
        }
      }

      const econ = assessOfferEconomics(
        cleanGive,
        mergedGet,
        effectiveWishlist,
        "none"
      );
      if (!econ.allowed) return;

      const isRealWish = mergedGet.some((s) => wishlistIds.has(s.unit.id));
      let arch: OfferArchetype;
      let tagline: string;

      if (wantSum.hasOC || giveSum.hasOC) {
        arch = "split";
        tagline = `Ask for ${addedSlots.length} extra ${
          addedSlots.length === 1 ? "add" : "adds"
        } on top`;
      } else if (isRealWish) {
        arch = "wishlist";
        tagline =
          econ.winPct >= 2
            ? `Gets your Wishlist plus adds (+${econ.winPct.toFixed(1)}% win)`
            : "Gets your Wishlist plus balanced adds";
      } else if (econ.winPct >= 2.5) {
        arch = "win_deal";
        tagline = `Ask for ${addedSlots.length} ${
          addedSlots.length === 1 ? "add" : "adds"
        } on top (+${econ.winPct.toFixed(1)}% win)`;
      } else {
        arch = "exact_match";
        tagline = `Ask for ${addedSlots.length} fair ${
          addedSlots.length === 1 ? "add" : "adds"
        } to balance the trade`;
      }

      const score = scoreOfferQuality(cleanGive, mergedGet, econ, "self");
      addCandidate(
        makeOffer(
          `ask-${canonicalSignature(cleanGive)}-${canonicalSignature(mergedGet)}`,
          cleanGive,
          mergedGet,
          arch,
          tagline,
          isRealWish,
          score
        )
      );
    };

    // 1-unit market add (qty 1..3) + hybrid 1-unit + small "+X add" when a close remainder remains
    for (const u of marketPool) {
      const v = getUnitConservativeValue(u);
      for (const q of [1, 2, 3] as const) {
        const sub = v * q;
        if (sub < minAddPiece) continue;
        const totalGet = wantSum.total + sub;
        if (totalGet >= minFinalGet && totalGet <= maxFinalGet) {
          tryAskForAdds([{ unit: u, qty: q }]);
        } else if (
          q === 1 &&
          totalGet < giveSum.total &&
          !wantSum.hasOC &&
          !giveSum.hasOC
        ) {
          const remGap = Math.round(giveSum.total - totalGet);
          if (remGap >= 50 && remGap <= giveSum.total * 0.16 && remGap < sub) {
            const sAdd = buildSuggestedAdd(
              "get",
              remGap,
              allUnits,
              new Set([...giveIds, ...wantIds, u.id]),
              hideDropping
            );
            if (sAdd) {
              const mergedGet = sortSlotsByValue([
                ...cleanWant,
                { unit: u, qty: 1 },
              ]);
              const isRealWish = mergedGet.some((s) =>
                wishlistIds.has(s.unit.id)
              );
              addCandidate(
                makeOffer(
                  `ask-hyb-${canonicalSignature(cleanGive)}-${canonicalSignature(mergedGet)}`,
                  cleanGive,
                  mergedGet,
                  "with_adds",
                  `Ask for ${u.name} plus ${sAdd.label} on top`,
                  isRealWish,
                  112 - (remGap / Math.max(1, giveSum.total)) * 20,
                  sAdd
                )
              );
            }
          }
        }
      }
    }

    // 2-unit market adds when >= 2 Get slots are open
    if (freeGetSlots >= 2) {
      const gapNeed = Math.max(0, maxFinalGet - wantSum.total);
      const pairPool = marketPool
        .filter((u) => {
          const v = getUnitConservativeValue(u);
          return v >= minAddPiece && v <= gapNeed * 0.92;
        })
        .sort(
          (a, b) =>
            Number(wishlistIds.has(b.id)) - Number(wishlistIds.has(a.id)) ||
            getLiqScore(b.liquidity) - getLiqScore(a.liquidity) ||
            getUnitConservativeValue(b) - getUnitConservativeValue(a)
        )
        .slice(0, 48);

      for (let i = 0; i < pairPool.length; i++) {
        const u1 = pairPool[i];
        const v1 = getUnitConservativeValue(u1);
        for (let j = i + 1; j < pairPool.length; j++) {
          const u2 = pairPool[j];
          const v2 = getUnitConservativeValue(u2);
          const totalGet = wantSum.total + v1 + v2;
          if (totalGet < minFinalGet || totalGet > maxFinalGet) continue;
          tryAskForAdds([
            { unit: u1, qty: 1 },
            { unit: u2, qty: 1 },
          ]);
        }
      }
    }
  }

  const offers = interleaveByArchetype(
    collected,
    [
      "wishlist",
      "win_deal",
      "exact_match",
      "with_adds",
      "upgrade",
      "liquid_offer",
      "demand_upgrade",
      "swap",
      "split",
      "value_bundle",
    ],
    5,
    maxOffers
  );

  if (offers.length === 0) {
    if (vaultFallback) {
      return {
        offers: [],
        fallback: vaultFallback,
        notice: null,
        vaultSummary,
      };
    }

    const gap = Math.round(wantSum.total - giveSum.total);
    return {
      offers: [],
      fallback: {
        code: "no_matches",
        title: "No Good Match Found",
        message:
          gap > 0
            ? `Your offer is ${gap.toLocaleString()} under what you want, and none of your unlocked units fill that gap well. Try changing units or opening it in the Analyzer.`
            : `Your offer is ${Math.abs(gap).toLocaleString()} over what you want, and nothing fits neatly into the extra slots. Open it in the Analyzer to tweak it.`,
        unlockedTotal: vaultSummary?.unlockedTotal,
        targetTotal: wantSum.total,
        shortfall: gap > 0 ? gap : undefined,
      },
      notice: null,
      vaultSummary,
    };
  }

  const notice =
    giveSum.hasOC || wantSum.hasOC
      ? "Owner's Choice units aren't counted in the total. Ask for extra adds if needed."
      : null;

  return {
    offers,
    fallback: null,
    notice,
    vaultSummary,
  };
}

export function formatOfferForClipboard(
  offer: TradeFinderOffer,
  recipientName?: string
): string {
  const fmt = (slots: FinderUnitSlot[]) =>
    slots
      .map(
        (s) =>
          `${s.qty > 1 ? `${s.qty}x ` : ""}${
            s.levelTag ? `[${s.levelTag}] ` : ""
          }${s.unit.name}`
      )
      .join(", ");

  const greeting = recipientName ? `Hey @${recipientName}! ` : "Hey! ";
  const giveAdd =
    offer.suggestedAdd?.side === "give"
      ? ` + ~${offer.suggestedAdd.amount.toLocaleString()} add`
      : "";
  const getAdd =
    offer.suggestedAdd?.side === "get"
      ? ` + ~${offer.suggestedAdd.amount.toLocaleString()} add`
      : "";
  const giveEst =
    offer.suggestedAdd?.side === "give"
      ? offer.giveTotal + offer.suggestedAdd.amount
      : offer.giveTotal;
  const getEst =
    offer.suggestedAdd?.side === "get"
      ? offer.getTotal + offer.suggestedAdd.amount
      : offer.getTotal;
  return `${greeting}I found a trade idea on ASTD Value List:\n• My Offer: ${fmt(
    offer.give
  )}${giveAdd} (${giveEst.toLocaleString()})\n• For Your: ${fmt(
    offer.get
  )}${getAdd} (${getEst.toLocaleString()})\nInterested in trading?`;
}
