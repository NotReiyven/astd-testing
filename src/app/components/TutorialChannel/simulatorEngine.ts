import { MasterUnit, TradeCard } from "../../../types";
import { getTier, TIER_CONFIG } from "../../../data";
import { getTradeForecast } from "../TradeAnalyzer/summaryUtils";

export type Verdict = "WIN" | "LOSS" | "SCAM";
export type TierFocus = "all" | "top";

export interface TradeSlot {
  unit: MasterUnit;
  qty: number;
}

export type Scenario = {
  id: number;
  title: string;
  desc: string;
  archetype: string;
  tierKey: string;
  tierLabel: string;
  tierColor: string;
  give: TradeSlot;
  giveAdds: TradeSlot[];
  get: TradeSlot;
  getAdds: TradeSlot[];
  correct: Verdict;
  forecast: { st: number; lt: number };
  explanation: string;
};

// ---------------------------------------------------------------------------
// MULTI-TIER WEIGHTED GENERATOR + LOWER-TIER ADDS SOLVER
// ---------------------------------------------------------------------------

const CLEAN_TAGS = new Set([
  "stable",
  "rising",
  "deflated",
  "collectible",
  "highballed",
]);
const STRONG_TAGS = new Set(["rising", "deflated", "highballed"]);
const BAIT_TAGS = new Set(["manipulated", "inflated"]);
const WEAK_TAGS = new Set([
  "dropping",
  "unstable",
  "lowballed",
  "black-marketed",
]);
const BAD_TAGS = new Set([...BAIT_TAGS, ...WEAK_TAGS]);

const ALL_TIER_WEIGHTS: Record<string, number> = {
  S: 34,
  A: 30,
  B: 19,
  C: 11,
  Oddities: 4,
  Pure: 2,
  New: 4,
};

const TOP_TIER_WEIGHTS: Record<string, number> = {
  S: 58,
  A: 42,
};

const TRADE_TITLES = [
  "Lobby Offer",
  "Vault Trade",
  "Quick Flip Bid",
  "Counter-Offer",
  "Market Check",
  "Adds On Table",
  "Collector Offer",
  "Trade Request",
  "Direct Swap",
  "Deal Or Pass",
];

const statusOf = (u: MasterUnit) => (u.status || "stable").toLowerCase();
const liqOf = (u: MasterUnit) => (u.liquidity || "Average").toLowerCase();
const liqRank = (u: MasterUnit) => {
  const l = liqOf(u);
  if (l === "high") return 2;
  if (l === "low") return 0;
  return 1;
};
const liqLabel = (u: MasterUnit) => {
  const l = liqOf(u);
  if (l === "high") return "High";
  if (l === "low") return "Low";
  return "Avg";
};

function sideTotal(lead: TradeSlot, adds: TradeSlot[]): number {
  let sum = (lead.unit.value as number) * lead.qty;
  for (const a of adds) {
    sum += (a.unit.value as number) * a.qty;
  }
  return sum;
}

function sideToCards(lead: TradeSlot, adds: TradeSlot[]): TradeCard[] {
  return [lead, ...adds].map((s) => ({
    id: s.unit.id,
    name: s.unit.name,
    subtitle: s.unit.subtitle,
    value: s.unit.value as number,
    qty: s.qty,
  }));
}

function fmtSigned(n: number): string {
  return n >= 0 ? `+${n.toLocaleString()}` : n.toLocaleString();
}

function fmtPct(ratio: number): string {
  const pct = (ratio - 1) * 100;
  return `${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%`;
}

function isValidSimUnit(u: MasterUnit): boolean {
  const tier = getTier(u);
  if (tier === "Untiered") return false;
  return (
    typeof u.value === "number" &&
    u.value >= 100 &&
    !(u.notice || "").toLowerCase().includes("leaderboard") &&
    !(u.subCategory || "").toLowerCase().includes("leaderboard")
  );
}

function pickRandom<T>(arr: T[]): T | null {
  if (arr.length === 0) return null;
  return arr[Math.floor(Math.random() * arr.length)];
}

function pickWeightedTier(
  tierPools: Map<string, MasterUnit[]>,
  tierFocus: TierFocus
): string {
  const table = tierFocus === "top" ? TOP_TIER_WEIGHTS : ALL_TIER_WEIGHTS;
  const available: { tier: string; weight: number }[] = [];

  for (const [tier, units] of tierPools.entries()) {
    if (units.length < 3) continue;
    const w = table[tier];
    if (w && w > 0) {
      available.push({ tier, weight: w });
    }
  }

  if (available.length === 0) {
    let bestTier = "S";
    let bestCount = 0;
    for (const [tier, units] of tierPools.entries()) {
      if (units.length > bestCount) {
        bestCount = units.length;
        bestTier = tier;
      }
    }
    return bestTier;
  }

  const totalW = available.reduce((s, x) => s + x.weight, 0);
  let r = Math.random() * totalW;
  for (const item of available) {
    r -= item.weight;
    if (r <= 0) return item.tier;
  }
  return available[0].tier;
}

function solveLowerTierAdds(
  allUnits: MasterUnit[],
  side: "give" | "get",
  vGiveBase: number,
  vGetBase: number,
  leadValCap: number,
  minRatio: number,
  maxRatio: number,
  excludedIds: Set<string>,
  addCond: (u: MasterUnit) => boolean
): TradeSlot[] | null {
  const targetRatio = minRatio + Math.random() * (maxRatio - minRatio);
  const neededGap =
    side === "give"
      ? vGetBase / targetRatio - vGiveBase
      : vGiveBase * targetRatio - vGetBase;

  if (neededGap <= 0) return [];

  const cap = Math.max(200, leadValCap * 0.68);
  const pool = allUnits.filter((u) => {
    const val = u.value as number;
    return (
      !excludedIds.has(u.id) &&
      val <= cap &&
      val >= Math.max(100, neededGap * 0.12) &&
      val <= neededGap * 1.45 &&
      addCond(u)
    );
  });

  if (pool.length === 0) return null;

  const checkRatio = (addSum: number) => {
    const g = side === "give" ? vGiveBase + addSum : vGiveBase;
    const r = side === "get" ? vGetBase + addSum : vGetBase;
    return r / g;
  };

  const oneAddHits: { slot: TradeSlot; dist: number }[] = [];
  for (const u of pool) {
    const val = u.value as number;
    for (let qty = 1; qty <= 3; qty++) {
      const ratio = checkRatio(val * qty);
      if (ratio >= minRatio && ratio <= maxRatio) {
        oneAddHits.push({
          slot: { unit: u, qty },
          dist: Math.abs(ratio - targetRatio),
        });
      }
    }
  }

  const twoAddHits: { slots: TradeSlot[]; dist: number }[] = [];
  if (oneAddHits.length < 4 || Math.random() < 0.35) {
    const sample =
      pool.length > 26
        ? [...pool].sort(() => Math.random() - 0.5).slice(0, 26)
        : pool;
    for (let i = 0; i < sample.length; i++) {
      const u1 = sample[i];
      const v1 = u1.value as number;
      for (let j = i + 1; j < sample.length; j++) {
        const u2 = sample[j];
        const v2 = u2.value as number;
        for (let q1 = 1; q1 <= 2; q1++) {
          for (let q2 = 1; q2 <= 2; q2++) {
            const ratio = checkRatio(v1 * q1 + v2 * q2);
            if (ratio >= minRatio && ratio <= maxRatio) {
              twoAddHits.push({
                slots: [
                  { unit: u1, qty: q1 },
                  { unit: u2, qty: q2 },
                ],
                dist: Math.abs(ratio - targetRatio),
              });
            }
          }
        }
      }
    }
  }

  if (
    twoAddHits.length > 0 &&
    (oneAddHits.length === 0 || Math.random() < 0.42)
  ) {
    twoAddHits.sort((a, b) => a.dist - b.dist);
    const pick =
      twoAddHits[Math.floor(Math.random() * Math.min(5, twoAddHits.length))];
    return pick.slots;
  }

  if (oneAddHits.length > 0) {
    oneAddHits.sort((a, b) => a.dist - b.dist);
    const pick =
      oneAddHits[Math.floor(Math.random() * Math.min(6, oneAddHits.length))];
    return [pick.slot];
  }

  return null;
}

function findLeadPair(
  pool: MasterUnit[],
  g1: MasterUnit,
  q1: number,
  g2Cond: (u: MasterUnit) => boolean,
  looseMin: number,
  looseMax: number,
  q2Min = 1,
  q2Max = 3,
  usedPairs?: Set<string>
): { unit: MasterUnit; q2: number } | null {
  const v1 = (g1.value as number) * q1;
  const candidates: { unit: MasterUnit; q2: number }[] = [];

  for (const u of pool) {
    if (u.id === g1.id || !g2Cond(u)) continue;
    if (usedPairs?.has(`${g1.id}->${u.id}`)) continue;
    const uv = u.value as number;
    for (let q2 = q2Min; q2 <= q2Max; q2++) {
      const ratio = (uv * q2) / v1;
      if (ratio >= looseMin && ratio <= looseMax) {
        candidates.push({ unit: u, q2 });
      }
    }
  }

  return pickRandom(candidates);
}

function passesSanityGuard(
  give: TradeSlot,
  giveAdds: TradeSlot[],
  get: TradeSlot,
  getAdds: TradeSlot[],
  verdict: Verdict
): boolean {
  const v1 = sideTotal(give, giveAdds);
  const v2 = sideTotal(get, getAdds);
  if (v1 <= 0 || v2 <= 0) return false;

  const ratio = v2 / v1;
  const s2Lead = statusOf(get.unit);
  const ld = liqRank(get.unit) - liqRank(give.unit);
  const rd = (get.unit.rarity ?? 10) - (give.unit.rarity ?? 10);

  if (verdict === "WIN") {
    if (BAD_TAGS.has(s2Lead)) return false;
    if (getAdds.some((a) => BAD_TAGS.has(statusOf(a.unit)))) return false;
    if (ratio < 0.97 || ratio > 1.12) return false;
    if (ratio < 1.0) {
      const genuineUpgrade =
        (liqRank(give.unit) === 0 && liqRank(get.unit) >= 1) ||
        (STRONG_TAGS.has(s2Lead) && !STRONG_TAGS.has(statusOf(give.unit)));
      if (!genuineUpgrade || rd < -4) return false;
    }
    return true;
  }

  if (verdict === "LOSS") {
    if (ratio >= 1.06 && CLEAN_TAGS.has(s2Lead) && ld >= 0) return false;
    if (ratio < 0.84) return false;
    return true;
  }

  const isBaitOverpay = BAIT_TAGS.has(s2Lead) && ratio >= 1.06 && ratio <= 1.26;
  const isSevereLowball = ratio >= 0.6 && ratio <= 0.82;
  const totalGetQty =
    get.qty + getAdds.reduce((acc, a) => acc + a.qty, 0);
  const isBulkJunk =
    totalGetQty >= 3 &&
    give.qty === 1 &&
    giveAdds.length === 0 &&
    ratio >= 0.74 &&
    ratio <= 0.92 &&
    (BAD_TAGS.has(s2Lead) || liqRank(get.unit) === 0);

  return isBaitOverpay || isSevereLowball || isBulkJunk;
}

/**
 * Generates a realistic mock trade scenario across weighted tiers,
 * using lower-tier companion adds to keep value spreads tight and fair to evaluate.
 */
export function generateMockTrade(
  ALL_UNITS: MasterUnit[],
  tradeNum: number,
  usedPairs: Set<string>,
  recentVerdicts: Verdict[] = [],
  tierFocus: TierFocus = "all"
): Scenario | null {
  const allValid = ALL_UNITS.filter(isValidSimUnit);
  if (allValid.length < 15) return null;

  const tierPools = new Map<string, MasterUnit[]>();
  for (const u of allValid) {
    const t = getTier(u);
    const list = tierPools.get(t) || [];
    list.push(u);
    tierPools.set(t, list);
  }

  const lastTwoSame =
    recentVerdicts.length >= 2 &&
    recentVerdicts[recentVerdicts.length - 1] ===
      recentVerdicts[recentVerdicts.length - 2];
  const bannedVerdict = lastTwoSame
    ? recentVerdicts[recentVerdicts.length - 1]
    : null;

  const allVerdictWeights: { v: Verdict; w: number }[] = [
    { v: "WIN", w: 38 },
    { v: "LOSS", w: 34 },
    { v: "SCAM", w: 28 },
  ];
  const verdictWeights = allVerdictWeights.filter(
    (x) => x.v !== bannedVerdict
  );

  const pickTargetVerdict = (): Verdict => {
    const totalW = verdictWeights.reduce((s, x) => s + x.w, 0);
    let r = Math.random() * totalW;
    for (const item of verdictWeights) {
      r -= item.w;
      if (r <= 0) return item.v;
    }
    return verdictWeights[0].v;
  };

  for (let attempt = 0; attempt < 260; attempt++) {
    const targetVerdict: Verdict =
      attempt < 180
        ? pickTargetVerdict()
        : (["WIN", "LOSS", "SCAM"] as Verdict[])[attempt % 3];

    const chosenTier = pickWeightedTier(tierPools, tierFocus);
    const tierUnits = tierPools.get(chosenTier) || allValid;
    const leadPool = tierUnits.length >= 8 ? tierUnits : allValid;

    const q1 = Math.random() < 0.72 ? 1 : 2;

    let g1: MasterUnit | null = null;
    let match: { unit: MasterUnit; q2: number } | null = null;
    let archetype = "";
    let minR = 1.03;
    let maxR = 1.1;
    let addCondGet: (u: MasterUnit) => boolean = (u) =>
      CLEAN_TAGS.has(statusOf(u));
    let forceBulkAdds = false;

    if (targetVerdict === "WIN") {
      const sub = attempt % 3;
      if (sub === 0) {
        g1 = pickRandom(leadPool.filter((u) => statusOf(u) !== "rising"));
        if (g1) {
          const g1Rank = liqRank(g1);
          match = findLeadPair(
            leadPool,
            g1,
            q1,
            (u) => CLEAN_TAGS.has(statusOf(u)) && liqRank(u) >= g1Rank,
            0.65,
            1.42,
            1,
            2,
            usedPairs
          );
          archetype = "clean_gain";
          minR = 1.03;
          maxR = 1.1;
        }
      } else if (sub === 1) {
        g1 = pickRandom(
          leadPool.filter((u) => statusOf(u) === "stable" || liqRank(u) <= 1)
        );
        if (g1) {
          const g1Rank = liqRank(g1);
          match = findLeadPair(
            leadPool,
            g1,
            q1,
            (u) => STRONG_TAGS.has(statusOf(u)) && liqRank(u) >= g1Rank,
            0.65,
            1.38,
            1,
            2,
            usedPairs
          );
          archetype = "demand_upgrade";
          minR = 0.98;
          maxR = 1.07;
        }
      } else {
        g1 = pickRandom(
          leadPool.filter(
            (u) =>
              liqRank(u) === 0 ||
              statusOf(u) === "dropping" ||
              statusOf(u) === "lowballed"
          )
        );
        if (g1) {
          match = findLeadPair(
            leadPool,
            g1,
            q1,
            (u) => CLEAN_TAGS.has(statusOf(u)) && liqRank(u) === 2,
            0.65,
            1.35,
            1,
            2,
            usedPairs
          );
          archetype = "liquidity_escape";
          minR = 0.97;
          maxR = 1.05;
        }
      }
    } else if (targetVerdict === "LOSS") {
      const sub = attempt % 3;
      if (sub === 0) {
        g1 = pickRandom(leadPool.filter((u) => CLEAN_TAGS.has(statusOf(u))));
        if (g1) {
          match = findLeadPair(
            leadPool,
            g1,
            q1,
            (u) => !STRONG_TAGS.has(statusOf(u)) && !BAIT_TAGS.has(statusOf(u)),
            0.58,
            1.22,
            1,
            2,
            usedPairs
          );
          archetype = "clear_underpay";
          minR = 0.87;
          maxR = 0.945;
        }
      } else if (sub === 1) {
        g1 = pickRandom(
          leadPool.filter((u) => CLEAN_TAGS.has(statusOf(u)) && liqRank(u) >= 1)
        );
        if (g1) {
          match = findLeadPair(
            leadPool,
            g1,
            q1,
            (u) => statusOf(u) === "dropping" || liqRank(u) === 0,
            0.65,
            1.32,
            1,
            2,
            usedPairs
          );
          archetype = "falling_knife";
          minR = 0.95;
          maxR = 1.045;
          addCondGet = () => true;
        }
      } else {
        g1 = pickRandom(
          leadPool.filter(
            (u) =>
              (u.rarity ?? 10) >= 12 &&
              (CLEAN_TAGS.has(statusOf(u)) || statusOf(u) === "gatekept")
          )
        );
        if (g1) {
          const g1Rarity = g1.rarity ?? 13;
          match = findLeadPair(
            leadPool,
            g1,
            q1,
            (u) =>
              (u.rarity ?? 10) <= g1Rarity - 3 &&
              (statusOf(u) === "lowballed" ||
                statusOf(u) === "unstable" ||
                statusOf(u) === "varies" ||
                statusOf(u) === "stable"),
            0.6,
            1.22,
            1,
            3,
            usedPairs
          );
          archetype = "rarity_haircut";
          minR = 0.87;
          maxR = 0.95;
          addCondGet = () => true;
        }
      }
    } else {
      const sub = attempt % 3;
      if (sub === 0) {
        g1 = pickRandom(
          leadPool.filter((u) => CLEAN_TAGS.has(statusOf(u)) && liqRank(u) >= 1)
        );
        if (g1) {
          match = findLeadPair(
            leadPool,
            g1,
            q1,
            (u) => BAIT_TAGS.has(statusOf(u)),
            0.78,
            1.48,
            1,
            2,
            usedPairs
          );
          archetype = "inflated_bait";
          minR = 1.07;
          maxR = 1.22;
          addCondGet = () => true;
        }
      } else if (sub === 1) {
        g1 = pickRandom(leadPool.filter((u) => CLEAN_TAGS.has(statusOf(u))));
        if (g1) {
          match = findLeadPair(
            leadPool,
            g1,
            q1,
            () => true,
            0.48,
            0.95,
            1,
            2,
            usedPairs
          );
          archetype = "shark_lowball";
          minR = 0.64;
          maxR = 0.8;
          addCondGet = () => true;
        }
      } else {
        g1 = pickRandom(
          leadPool.filter((u) => CLEAN_TAGS.has(statusOf(u)) && liqRank(u) >= 1)
        );
        if (g1) {
          match = findLeadPair(
            leadPool,
            g1,
            1,
            (u) => BAD_TAGS.has(statusOf(u)) || liqRank(u) === 0,
            0.45,
            0.84,
            1,
            2,
            usedPairs
          );
          archetype = "bulk_dump";
          minR = 0.78;
          maxR = 0.91;
          addCondGet = (u) => BAD_TAGS.has(statusOf(u)) || liqRank(u) <= 1;
          forceBulkAdds = true;
        }
      }
    }

    if (!g1 || !match) continue;
    const actualQ1 = archetype === "bulk_dump" ? 1 : q1;
    const giveLead: TradeSlot = { unit: g1, qty: actualQ1 };
    const getLead: TradeSlot = { unit: match.unit, qty: match.q2 };

    const v1Base = (giveLead.unit.value as number) * giveLead.qty;
    const v2Base = (getLead.unit.value as number) * getLead.qty;
    const baseRatio = v2Base / v1Base;

    const excluded = new Set<string>([giveLead.unit.id, getLead.unit.id]);
    let giveAdds: TradeSlot[] = [];
    let getAdds: TradeSlot[] = [];

    if (forceBulkAdds) {
      const solved = solveLowerTierAdds(
        allValid,
        "get",
        v1Base,
        v2Base,
        v1Base,
        minR,
        maxR,
        excluded,
        addCondGet
      );
      if (!solved || solved.length === 0) continue;
      getAdds = solved;
    } else if (baseRatio > maxR) {
      const solved = solveLowerTierAdds(
        allValid,
        "give",
        v1Base,
        v2Base,
        giveLead.unit.value as number,
        minR,
        maxR,
        excluded,
        (u) => CLEAN_TAGS.has(statusOf(u)) || statusOf(u) === "varies"
      );
      if (!solved) continue;
      giveAdds = solved;
    } else if (baseRatio < minR) {
      const solved = solveLowerTierAdds(
        allValid,
        "get",
        v1Base,
        v2Base,
        getLead.unit.value as number,
        minR,
        maxR,
        excluded,
        addCondGet
      );
      if (!solved) continue;
      getAdds = solved;
    } else if (Math.random() < 0.45) {
      const addSide: "give" | "get" =
        baseRatio > (minR + maxR) / 2 ? "give" : "get";
      const solved = solveLowerTierAdds(
        allValid,
        addSide,
        v1Base,
        v2Base,
        (addSide === "give" ? giveLead.unit.value : getLead.unit.value) as number,
        minR,
        maxR,
        excluded,
        addSide === "give" ? (u) => CLEAN_TAGS.has(statusOf(u)) : addCondGet
      );
      if (solved && solved.length > 0) {
        if (addSide === "give") giveAdds = solved;
        else getAdds = solved;
      }
    }

    if (
      !passesSanityGuard(giveLead, giveAdds, getLead, getAdds, targetVerdict)
    ) {
      continue;
    }

    const giveCards = sideToCards(giveLead, giveAdds);
    const getCards = sideToCards(getLead, getAdds);
    const fc = getTradeForecast(giveCards, getCards, ALL_UNITS);
    if (!fc.calculable) continue;

    const v1 = sideTotal(giveLead, giveAdds);
    const v2 = sideTotal(getLead, getAdds);
    const diff = v2 - v1;
    const ratio = v2 / v1;
    const pctStr = fmtPct(ratio);
    const diffStr = fmtSigned(diff);
    const s2Upper = statusOf(getLead.unit).toUpperCase();
    const hasAdds = giveAdds.length > 0 || getAdds.length > 0;

    let explanation = "";
    if (archetype === "clean_gain") {
      explanation = `Good accept: you gain ${diffStr} (${pctStr}) into ${getLead.unit.name} (${s2Upper}, ${liqLabel(getLead.unit)} liquidity)${hasAdds ? " even after adds." : "."}`;
    } else if (archetype === "demand_upgrade") {
      explanation = `Good swap (${diffStr}, ${pctStr}) into ${s2Upper} ${getLead.unit.name} (${liqLabel(getLead.unit)} liquidity). Worth taking.`;
    } else if (archetype === "liquidity_escape") {
      explanation = `Good flip: moving off ${liqLabel(giveLead.unit)} liquidity into High-liquidity ${getLead.unit.name} (${s2Upper}) at ${diffStr} (${pctStr}).`;
    } else if (archetype === "clear_underpay") {
      explanation = `Decline: you lose ${diffStr} (${pctStr}) total value with no tag or liquidity upside to make up for it.`;
    } else if (archetype === "falling_knife") {
      explanation = `Decline: the ${diffStr} (${pctStr}) spread is not worth trading ${liqLabel(giveLead.unit)} liquidity into ${s2Upper} / ${liqLabel(getLead.unit)} liquidity ${getLead.unit.name}.`;
    } else if (archetype === "rarity_haircut") {
      explanation = `Decline: losing ${diffStr} (${pctStr}) value and dropping from R${giveLead.unit.rarity} to R${getLead.unit.rarity} (${s2Upper}).`;
    } else if (archetype === "inflated_bait") {
      explanation = `Trap offer: that ${diffStr} (${pctStr}) paper gain comes from ${s2Upper} ${getLead.unit.name}, which trades lower in real deals. Call Scam.`;
    } else if (archetype === "shark_lowball") {
      explanation = `Heavy lowball: ${diffStr} (${pctStr}) under total value trying to undercut your ${giveLead.unit.name}. Call Scam.`;
    } else {
      explanation = `Bulk junk dump: stacking weaker adds around ${getLead.unit.name} (${s2Upper}, ${diffStr} / ${pctStr}) for your clean ${giveLead.unit.name}. Call Scam.`;
    }

    const title =
      TRADE_TITLES[Math.floor(Math.random() * TRADE_TITLES.length)];

    const desc = hasAdds
      ? "Smaller adds are included on the table. Compare total value, status tags, rarity, and liquidity."
      : "Compare total value, rarity, liquidity, and status tags before making your call.";

    const leadTier = getTier(giveLead.unit);
    const tierCfg = TIER_CONFIG[leadTier] || {
      label: `${leadTier} Tier`,
      badgeColor: "#71717a",
    };

    usedPairs.add(`${giveLead.unit.id}->${getLead.unit.id}`);

    return {
      id: tradeNum,
      title,
      desc,
      archetype,
      tierKey: leadTier,
      tierLabel: tierCfg.label,
      tierColor: tierCfg.badgeColor,
      give: giveLead,
      giveAdds,
      get: getLead,
      getAdds,
      correct: targetVerdict,
      forecast: fc,
      explanation,
    };
  }

  if (usedPairs.size > 0) {
    usedPairs.clear();
    return generateMockTrade(
      ALL_UNITS,
      tradeNum,
      usedPairs,
      recentVerdicts,
      tierFocus
    );
  }

  return null;
}
