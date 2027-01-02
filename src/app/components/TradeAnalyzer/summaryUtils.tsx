// ================================================
// FILE: src/app/components/TradeAnalyzer/summaryUtils.tsx
// ================================================

import { TradeCard, MasterUnit } from "../../../types";
import { sanitizeUsername } from "../../../data/helpers";

export const fmtK = (n: number) =>
  n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : `${n}`;

export const getAvatarStyle = (name?: string | null) => {
  const safeName = sanitizeUsername(name) || "TR";
  let hash = 0;
  for (let i = 0; i < safeName.length; i++)
    hash = safeName.charCodeAt(i) + ((hash << 5) - hash);
  const h = Math.abs(hash) % 360;
  return {
    background: `linear-gradient(135deg, hsl(${h}, 60%, 50%), hsl(${
      (h + 40) % 360
    }, 60%, 30%))`,
  };
};

export const getInitials = (name?: string | null) => {
  const cleanName = sanitizeUsername(name);
  if (!cleanName) return "TR";

  const words = cleanName.split(/\s+/);
  if (words.length > 1) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }

  if (cleanName.length > 4) {
    return cleanName.substring(0, 3).toUpperCase();
  }

  return cleanName.substring(0, 2).toUpperCase();
};

let cachedMap: Map<string, MasterUnit> | null = null;
let cachedArrayRef: MasterUnit[] | null = null;

const getUnitMap = (units: MasterUnit[]) => {
  if (cachedArrayRef === units && cachedMap) return cachedMap;
  cachedMap = new Map(units.map((u) => [u.id, u]));
  cachedArrayRef = units;
  return cachedMap;
};

const getItemWeight = (c: TradeCard, master: MasterUnit | undefined) => {
  if (!master) return 1 * c.qty;
  let val = 1;
  if (typeof master.value === "number") val = master.value;
  else if (master.value === "range" && typeof master.valueMin === "number")
    val = master.valueMin;
  else if (master.value === "owner" || master.valueDisplay === "Owner's Choice")
    val = 10000;
  return Math.max(1, val) * c.qty;
};

export const avgStat = (
  items: TradeCard[],
  key: "rarity" | "supply" | "demand",
  ALL_UNITS: MasterUnit[]
) => {
  if (items.length === 0) return "-";

  let weightedSum = 0;
  let totalWeight = 0;

  const unitMap = getUnitMap(ALL_UNITS);

  items.forEach((c) => {
    const master = unitMap.get(c.id);
    const masterRecord = master as unknown as Record<string, unknown> | undefined;
    const rawVal = masterRecord?.[key];

    if (typeof rawVal === "number" && Number.isFinite(rawVal)) {
      const weight = getItemWeight(c, master);

      if (!Number.isFinite(weight) || weight <= 0) return;

      weightedSum += rawVal * weight;
      totalWeight += weight;
    }
  });

  if (totalWeight <= 0 || !Number.isFinite(weightedSum)) return "-";

  return (weightedSum / totalWeight).toFixed(1);
};

const TAG_WEIGHTS: Record<string, { st: number; lt: number }> = {
  stable: { st: 1.0, lt: 1.0 },
  unstable: { st: 0.7, lt: 0.4 },
  rising: { st: 1.5, lt: 1.25 },
  dropping: { st: 0.5, lt: 0.75 },
  inflated: { st: 1.05, lt: 0.85 },
  deflated: { st: 0.95, lt: 1.15 },
  varies: { st: 0.95, lt: 0.9 },
  lowballed: { st: 0.85, lt: 0.8 },
  highballed: { st: 1.15, lt: 1.1 },
  hyped: { st: 1.15, lt: 0.7 },
  collectible: { st: 0.95, lt: 1.05 },
  gatekept: { st: 1.1, lt: 1.1 },
  "black-marketed": { st: 0.8, lt: 0.85 },
  manipulated: { st: 0.6, lt: 0.5 },
};

const LIQUIDITY_MULTIPLIERS: Record<string, number> = {
  low: 0.2,
  average: 1.0,
  high: 5.0,
};

export const getLiquidityScore = (
  items: TradeCard[],
  ALL_UNITS: MasterUnit[]
) => {
  if (items.length === 0) return 1.0;

  let weightedSum = 0;
  let totalWeight = 0;

  const unitMap = getUnitMap(ALL_UNITS);

  items.forEach((c) => {
    const master = unitMap.get(c.id);
    const liq = (master?.liquidity || "Average").toLowerCase();
    const weight = getItemWeight(c, master);

    weightedSum += (LIQUIDITY_MULTIPLIERS[liq] || 1.0) * weight;
    totalWeight += weight;
  });

  return totalWeight > 0 ? weightedSum / totalWeight : 1.0;
};

export interface TradeForecastBreakdown {
  calculable: boolean;
  st: number;
  lt: number;
  rawValueRatio: number;

  // Inputs surfaced for the "Explain this score" drawer.
  vGiven: number;
  vReceived: number;
  liquidityGive: number;
  liquidityGet: number;
  rarityGive: number;
  rarityGet: number;
  stMomentumGive: number;
  stMomentumGet: number;
  ltMomentumGive: number;
  ltMomentumGet: number;

  stLiquidityMult: number;
  ltLiquidityMult: number;
  stRarityMult: number;
  ltRarityMult: number;
  stMomentum: number;
  ltMomentum: number;
}

export const getTradeForecastBreakdown = (
  giveItems: TradeCard[],
  getItems: TradeCard[],
  ALL_UNITS: MasterUnit[]
): TradeForecastBreakdown => {
  const defaultBreakdown: TradeForecastBreakdown = {
    calculable: false,
    st: 0,
    lt: 0,
    rawValueRatio: 0,
    vGiven: 0,
    vReceived: 0,
    liquidityGive: 1,
    liquidityGet: 1,
    rarityGive: 0,
    rarityGet: 0,
    stMomentumGive: 1,
    stMomentumGet: 1,
    ltMomentumGive: 1,
    ltMomentumGet: 1,
    stLiquidityMult: 1,
    ltLiquidityMult: 1,
    stRarityMult: 1,
    ltRarityMult: 1,
    stMomentum: 0,
    ltMomentum: 0,
  };

  if (giveItems.length === 0 || getItems.length === 0) return defaultBreakdown;

  const unitMap = getUnitMap(ALL_UNITS);
  const isOC = (id: string) => {
    const u = unitMap.get(id);
    return u?.value === "owner" || u?.valueDisplay === "Owner's Choice";
  };

  if (giveItems.some((i) => isOC(i.id)) || getItems.some((i) => isOC(i.id)))
    return defaultBreakdown;

  const vGiven = giveItems.reduce((acc, c) => acc + c.value * c.qty, 0);
  const vReceived = getItems.reduce((acc, c) => acc + c.value * c.qty, 0);

  if (vGiven === 0) return defaultBreakdown;

  const vw = vReceived / vGiven;

  const getTm = (items: TradeCard[], type: "st" | "lt") => {
    let weightedSum = 0;
    let totalWeight = 0;

    items.forEach((c) => {
      const master = unitMap.get(c.id);
      const weight = c.value * c.qty;
      let status = master?.status || "stable";

      if (!TAG_WEIGHTS[status]) status = "stable";

      weightedSum += TAG_WEIGHTS[status][type] * weight;
      totalWeight += weight;
    });

    return totalWeight > 0 ? weightedSum / totalWeight : 1;
  };

  const stMomentumGive = getTm(giveItems, "st");
  const stMomentumGet = getTm(getItems, "st");
  const ltMomentumGive = getTm(giveItems, "lt");
  const ltMomentumGet = getTm(getItems, "lt");

  const stMomentum = stMomentumGet / stMomentumGive;
  const ltMomentum = ltMomentumGet / ltMomentumGive;

  const vtSt = vw * stMomentum;
  const vtLt = vw * ltMomentum;

  const liquidityGive = getLiquidityScore(giveItems, ALL_UNITS);
  const liquidityGet = getLiquidityScore(getItems, ALL_UNITS);
  const ld = liquidityGet / Math.max(liquidityGive, 0.01);

  const getRa = (items: TradeCard[]) => {
    let r = parseFloat(avgStat(items, "rarity", ALL_UNITS));
    if (isNaN(r)) r = 10;
    return Math.max(r, 0.1);
  };

  const rarityGive = getRa(giveItems);
  const rarityGet = getRa(getItems);
  const ra = rarityGet / rarityGive;

  const scoreSt = (0.8 * (vtSt - 1) + 0.6 * (ld - 1) + 0.1 * (ra - 1)) * 100;
  const scoreLt = (0.85 * (vtLt - 1) + 0.4 * (ld - 1) + 0.25 * (ra - 1)) * 100;

  return {
    calculable: true,
    st: scoreSt,
    lt: scoreLt,
    rawValueRatio: vw,
    vGiven,
    vReceived,
    liquidityGive,
    liquidityGet,
    rarityGive,
    rarityGet,
    stMomentumGive,
    stMomentumGet,
    ltMomentumGive,
    ltMomentumGet,
    stLiquidityMult: ld,
    ltLiquidityMult: ld,
    stRarityMult: ra,
    ltRarityMult: ra,
    stMomentum,
    ltMomentum,
  };
};

export const getTradeForecast = (
  giveItems: TradeCard[],
  getItems: TradeCard[],
  ALL_UNITS: MasterUnit[]
) => {
  const breakdown = getTradeForecastBreakdown(giveItems, getItems, ALL_UNITS);
  return { calculable: breakdown.calculable, st: breakdown.st, lt: breakdown.lt };
};

export interface TradeVerdictNote {
  text: string;
  tone: "positive" | "negative" | "neutral";
}

export interface TradeVerdictResult {
  label:
    | "Big Win"
    | "Win"
    | "Fair"
    | "Loss"
    | "Heavy Loss"
    | "Owner's Choice"
    | "Unlisted Value";
  tone: "win" | "neutral" | "loss";
  rawValueLine: string;
  notes: TradeVerdictNote[];
  effectivePct: number;
  rawPct: number;
  valDiff: number;
  giveLiqLabel: "Low" | "Avg" | "High";
  getLiqLabel: "Low" | "Avg" | "High";
  giveRarity: number;
  getRarity: number;
}

const VERDICT_STATUS_PCT: Record<string, number> = {
  rising: 6.0,
  highballed: 3.5,
  deflated: 3.0,
  gatekept: 2.5,
  stable: 0.0,
  varies: -1.0,
  collectible: -1.5,
  hyped: -3.0,
  lowballed: -4.0,
  inflated: -4.0,
  "black-marketed": -4.5,
  unstable: -5.0,
  dropping: -7.5,
  manipulated: -8.0,
};

function getSideLiqLevel(
  items: TradeCard[],
  unitMap: Map<string, MasterUnit>
): number {
  let sum = 0;
  let totalW = 0;
  for (const c of items) {
    const master = unitMap.get(c.id);
    const liq = (master?.liquidity || "Average").toLowerCase();
    const level = liq.includes("high") ? 2 : liq.includes("low") ? 0 : 1;
    const w = getItemWeight(c, master);
    sum += level * w;
    totalW += w;
  }
  return totalW > 0 ? sum / totalW : 1;
}

function liqLevelToLabel(level: number): "Low" | "Avg" | "High" {
  if (level >= 1.5) return "High";
  if (level <= 0.5) return "Low";
  return "Avg";
}

function getSideRarityNumeric(
  items: TradeCard[],
  unitMap: Map<string, MasterUnit>
): number {
  let sum = 0;
  let totalW = 0;
  for (const c of items) {
    const master = unitMap.get(c.id);
    if (typeof master?.rarity === "number" && Number.isFinite(master.rarity)) {
      const w = getItemWeight(c, master);
      sum += master.rarity * w;
      totalW += w;
    }
  }
  return totalW > 0 ? sum / totalW : 10;
}

function getSideStatusProfile(
  items: TradeCard[],
  unitMap: Map<string, MasterUnit>
) {
  let weightedAdj = 0;
  let totalW = 0;
  let risingShare = 0;
  let droppingShare = 0;
  let highballedShare = 0;
  let lowballedShare = 0;
  let inflatedShare = 0;
  let deflatedShare = 0;
  let hypedShare = 0;
  let gatekeptShare = 0;
  let collectibleShare = 0;
  let riskyShare = 0;
  let unobShare = 0;
  let obtShare = 0;

  for (const c of items) {
    const master = unitMap.get(c.id);
    const w = getItemWeight(c, master);
    const st = (master?.status || "stable").toLowerCase();
    const adj = VERDICT_STATUS_PCT[st] ?? 0;
    weightedAdj += adj * w;
    totalW += w;

    if (st === "rising") risingShare += w;
    if (st === "dropping") droppingShare += w;
    if (st === "highballed") highballedShare += w;
    if (st === "lowballed") lowballedShare += w;
    if (st === "inflated") inflatedShare += w;
    if (st === "deflated") deflatedShare += w;
    if (st === "hyped") hypedShare += w;
    if (st === "gatekept") gatekeptShare += w;
    if (st === "collectible") collectibleShare += w;
    if (st === "manipulated" || st === "unstable" || st === "black-marketed") {
      riskyShare += w;
    }
    if (master?.obtainability === "UNOB") unobShare += w;
    else if (master?.obtainability === "OBT") obtShare += w;
  }

  const denom = Math.max(1, totalW);
  return {
    weightedAdj: totalW > 0 ? weightedAdj / totalW : 0,
    risingRatio: risingShare / denom,
    droppingRatio: droppingShare / denom,
    highballedRatio: highballedShare / denom,
    lowballedRatio: lowballedShare / denom,
    inflatedRatio: inflatedShare / denom,
    deflatedRatio: deflatedShare / denom,
    hypedRatio: hypedShare / denom,
    gatekeptRatio: gatekeptShare / denom,
    collectibleRatio: collectibleShare / denom,
    riskyRatio: riskyShare / denom,
    unobRatio: unobShare / denom,
    obtRatio: obtShare / denom,
  };
}

export function evaluateTradeVerdict(
  giveItems: TradeCard[],
  getItems: TradeCard[],
  ALL_UNITS: MasterUnit[]
): TradeVerdictResult | null {
  if (giveItems.length === 0 || getItems.length === 0) return null;

  const unitMap = getUnitMap(ALL_UNITS);

  const hasOc = [...giveItems, ...getItems].some((c) => {
    const u = unitMap.get(c.id);
    return (
      u?.value === "owner" ||
      u?.valueDisplay === "Owner's Choice" ||
      u?.valueDisplay === "O/C"
    );
  });

  const hasUnknownValue =
    !hasOc &&
    [...giveItems, ...getItems].some((c) => {
      const u = unitMap.get(c.id);
      const disp = (u?.valueDisplay || "").trim();
      return (
        disp === "???" ||
        disp.toLowerCase() === "n/a" ||
        c.value <= 0
      );
    });

  const giveTotal = giveItems.reduce((s, c) => s + c.value * c.qty, 0);
  const getTotal = getItems.reduce((s, c) => s + c.value * c.qty, 0);
  const valDiff = getTotal - giveTotal;

  const giveLiq = getSideLiqLevel(giveItems, unitMap);
  const getLiq = getSideLiqLevel(getItems, unitMap);
  const giveLiqLabel = liqLevelToLabel(giveLiq);
  const getLiqLabel = liqLevelToLabel(getLiq);
  const liqDelta = getLiq - giveLiq;

  const giveRarity = getSideRarityNumeric(giveItems, unitMap);
  const getRarity = getSideRarityNumeric(getItems, unitMap);
  const rarityDelta = getRarity - giveRarity;

  const giveProf = getSideStatusProfile(giveItems, unitMap);
  const getProf = getSideStatusProfile(getItems, unitMap);

  const notes: TradeVerdictNote[] = [];

  // Liquidity note (never emit confusing "Avg -> Avg" wording)
  if (liqDelta >= 0.45) {
    if (giveLiqLabel !== getLiqLabel) {
      notes.push({
        text:
          liqDelta >= 1.35
            ? `Much easier to trade (${giveLiqLabel} → ${getLiqLabel} liquidity)`
            : `Easier to trade (${giveLiqLabel} → ${getLiqLabel} liquidity)`,
        tone: "positive",
      });
    } else if (liqDelta >= 0.65) {
      notes.push({
        text: "Better liquidity mix on what you get",
        tone: "positive",
      });
    }
  } else if (liqDelta <= -0.45) {
    if (giveLiqLabel !== getLiqLabel) {
      notes.push({
        text:
          liqDelta <= -1.35
            ? `Much harder to move (${giveLiqLabel} → ${getLiqLabel} liquidity)`
            : `Harder to trade away (${giveLiqLabel} → ${getLiqLabel} liquidity)`,
        tone: "negative",
      });
    } else if (liqDelta <= -0.65) {
      notes.push({
        text: "Slower liquidity mix on what you get",
        tone: "negative",
      });
    }
  }

  // Rarity note (surface when rounded rarity shifts by 2+ points)
  const roundedGiveR = Number(giveRarity.toFixed(1));
  const roundedGetR = Number(getRarity.toFixed(1));
  if (roundedGetR - roundedGiveR >= 2.0) {
    notes.push({
      text: `Higher rarity (${roundedGiveR.toFixed(1)} → ${roundedGetR.toFixed(1)})`,
      tone: "positive",
    });
  } else if (roundedGiveR - roundedGetR >= 2.0) {
    notes.push({
      text: `Lower rarity (${roundedGiveR.toFixed(1)} → ${roundedGetR.toFixed(1)})`,
      tone: "negative",
    });
  }

  // Status / demand notes (prioritize highest-impact tag differences)
  if (getProf.droppingRatio >= 0.35 && giveProf.droppingRatio < 0.35) {
    notes.push({
      text: "Getting Dropping unit(s)",
      tone: "negative",
    });
  } else if (giveProf.droppingRatio >= 0.35 && getProf.droppingRatio < 0.35) {
    notes.push({
      text: "Moving off Dropping unit(s)",
      tone: "positive",
    });
  }

  if (getProf.riskyRatio >= 0.35 && giveProf.riskyRatio < 0.35) {
    notes.push({
      text: "Taking Unstable/Manipulated risk",
      tone: "negative",
    });
  } else if (giveProf.riskyRatio >= 0.35 && getProf.riskyRatio < 0.35) {
    notes.push({
      text: "Getting out of Unstable/Manipulated unit(s)",
      tone: "positive",
    });
  }

  if (getProf.risingRatio >= 0.35 && giveProf.risingRatio < 0.35) {
    notes.push({
      text: "Getting Rising unit(s)",
      tone: "positive",
    });
  } else if (giveProf.risingRatio >= 0.35 && getProf.risingRatio < 0.35) {
    notes.push({
      text: "Giving up Rising unit(s)",
      tone: "negative",
    });
  }

  if (getProf.highballedRatio >= 0.4 && giveProf.highballedRatio < 0.4) {
    notes.push({
      text: "Highballed side can pull overpays",
      tone: "positive",
    });
  } else if (giveProf.highballedRatio >= 0.4 && getProf.highballedRatio < 0.4) {
    notes.push({
      text: "Giving up Highballed unit(s)",
      tone: "negative",
    });
  } else if (getProf.lowballedRatio >= 0.4 && giveProf.lowballedRatio < 0.4) {
    notes.push({
      text: "Lowballed unit(s) often trade under value",
      tone: "negative",
    });
  } else if (giveProf.lowballedRatio >= 0.4 && getProf.lowballedRatio < 0.4) {
    notes.push({
      text: "Moving off Lowballed unit(s)",
      tone: "positive",
    });
  } else if (getProf.inflatedRatio >= 0.4 && giveProf.inflatedRatio < 0.4) {
    notes.push({
      text: "Getting Inflated unit(s) that may dip",
      tone: "negative",
    });
  } else if (giveProf.inflatedRatio >= 0.4 && getProf.inflatedRatio < 0.4) {
    notes.push({
      text: "Moving off Inflated unit(s)",
      tone: "positive",
    });
  } else if (getProf.deflatedRatio >= 0.4 && giveProf.deflatedRatio < 0.4) {
    notes.push({
      text: "Getting Deflated unit(s) under true value",
      tone: "positive",
    });
  } else if (giveProf.deflatedRatio >= 0.4 && getProf.deflatedRatio < 0.4) {
    notes.push({
      text: "Giving up Deflated unit(s)",
      tone: "negative",
    });
  } else if (getProf.hypedRatio >= 0.4 && giveProf.hypedRatio < 0.4) {
    notes.push({
      text: "Hyped unit(s) can cool off fast",
      tone: "negative",
    });
  } else if (giveProf.hypedRatio >= 0.4 && getProf.hypedRatio < 0.4) {
    notes.push({
      text: "Trading out of Hyped unit(s)",
      tone: "positive",
    });
  } else if (getProf.gatekeptRatio >= 0.4 && giveProf.gatekeptRatio < 0.4) {
    notes.push({
      text: "Gatekept unit(s) hold firm offers",
      tone: "positive",
    });
  } else if (giveProf.gatekeptRatio >= 0.4 && getProf.gatekeptRatio < 0.4) {
    notes.push({
      text: "Giving up Gatekept unit(s)",
      tone: "negative",
    });
  } else if (
    getProf.collectibleRatio >= 0.5 &&
    giveProf.collectibleRatio < 0.5
  ) {
    notes.push({
      text: "Collectible unit(s) rely on collector buyers",
      tone: "neutral",
    });
  }

  // Consolidation vs downgrade friction
  const giveQty = giveItems.reduce((s, c) => s + Math.max(1, c.qty), 0);
  const getQty = getItems.reduce((s, c) => s + Math.max(1, c.qty), 0);
  const maxGiveUnit = Math.max(...giveItems.map((c) => c.value), 0);
  const maxGetUnit = Math.max(...getItems.map((c) => c.value), 0);

  let consolidationAdj = 0;
  if (
    giveQty <= 2 &&
    getQty >= giveQty + 3 &&
    maxGiveUnit > 0 &&
    maxGetUnit < maxGiveUnit * 0.65
  ) {
    consolidationAdj = -Math.min(6.0, 2.5 + (getQty - giveQty - 2) * 0.9);
    notes.push({
      text: `Splitting into ${getQty} smaller units`,
      tone: "negative",
    });
  } else if (
    getQty <= 2 &&
    giveQty >= getQty + 3 &&
    maxGetUnit > 0 &&
    maxGetUnit >= maxGiveUnit * 1.35
  ) {
    consolidationAdj = Math.min(4.5, 2.0 + (giveQty - getQty - 2) * 0.7);
    notes.push({
      text: `Upgrading ${giveQty} units into ${getQty}`,
      tone: "positive",
    });
  }

  // Obtainability shift (UNOB vs OBT)
  let unobAdj = 0;
  if (giveProf.unobRatio >= 0.7 && getProf.obtRatio >= 0.7) {
    unobAdj = -3.0;
    notes.push({
      text: "Trading Unobtainable for Obtainable",
      tone: "negative",
    });
  } else if (giveProf.obtRatio >= 0.7 && getProf.unobRatio >= 0.7) {
    unobAdj = 2.5;
    notes.push({
      text: "Upgrading to Unobtainable",
      tone: "positive",
    });
  }

  // Keep notes concise (max 3 most informative notes)
  const trimmedNotes = notes.slice(0, 3);

  if (hasOc) {
    return {
      label: "Owner's Choice",
      tone: "neutral",
      rawValueLine: "Includes O/C unit; price depends on the holder",
      notes: trimmedNotes,
      effectivePct: 0,
      rawPct: 0,
      valDiff,
      giveLiqLabel,
      getLiqLabel,
      giveRarity,
      getRarity,
    };
  }

  if (hasUnknownValue) {
    return {
      label: "Unlisted Value",
      tone: "neutral",
      rawValueLine: "Includes a unit with unlisted (???) value",
      notes: trimmedNotes,
      effectivePct: 0,
      rawPct: 0,
      valDiff,
      giveLiqLabel,
      getLiqLabel,
      giveRarity,
      getRarity,
    };
  }

  if (giveTotal <= 0 && getTotal <= 0) return null;

  const rawPct =
    giveTotal > 0 ? ((getTotal - giveTotal) / giveTotal) * 100 : 100;

  // Liquidity adjustment: asymmetric (dropping into Low liq hurts slightly more)
  let liqAdj = 0;
  if (liqDelta > 0) {
    liqAdj = Math.min(8.0, liqDelta * 4.5);
  } else if (liqDelta < 0) {
    liqAdj = Math.max(-9.5, liqDelta * 5.0);
  }

  // Rarity adjustment: gentle beyond 1.5-point deadzone, capped at +/-4.5%
  let rarityAdj = 0;
  if (Math.abs(rarityDelta) > 1.5) {
    const excess = Math.abs(rarityDelta) - 1.5;
    rarityAdj = Math.sign(rarityDelta) * Math.min(4.5, excess * 0.45);
  }

  // Status adjustment: clamped to [-12%, +12%]
  const statusAdj = Math.max(
    -12,
    Math.min(12, getProf.weightedAdj - giveProf.weightedAdj)
  );

  // Total quality adjustment capped so secondary stats never override huge value gaps
  const qualityAdj = Math.max(
    -18,
    Math.min(15, liqAdj + rarityAdj + statusAdj + consolidationAdj + unobAdj)
  );

  let effectivePct = rawPct + qualityAdj;

  // Hard raw-value guardrails so verdicts stay grounded in real market values
  if (rawPct <= -18) {
    effectivePct = Math.min(effectivePct, -6);
  } else if (rawPct <= -12) {
    effectivePct = Math.min(effectivePct, 0);
  } else if (rawPct <= -6) {
    effectivePct = Math.min(effectivePct, 3.5);
  }

  if (rawPct >= 25) {
    effectivePct = Math.max(effectivePct, 6);
  } else if (rawPct >= 18) {
    effectivePct = Math.max(effectivePct, 0);
  }

  let label: TradeVerdictResult["label"];
  let tone: TradeVerdictResult["tone"];
  if (effectivePct >= 14) {
    label = "Big Win";
    tone = "win";
  } else if (effectivePct >= 4.5) {
    label = "Win";
    tone = "win";
  } else if (effectivePct <= -14) {
    label = "Heavy Loss";
    tone = "loss";
  } else if (effectivePct <= -4.5) {
    label = "Loss";
    tone = "loss";
  } else {
    label = "Fair";
    tone = "neutral";
  }

  // If secondary factors tipped the verdict past raw value with no note yet, explain the top driver
  const overriddenFromRaw =
    (tone === "win" && rawPct < 4.5) ||
    (tone === "loss" && rawPct > -4.5) ||
    (tone === "neutral" && Math.abs(rawPct) >= 6);

  if (overriddenFromRaw && trimmedNotes.length === 0) {
    const drivers = [
      {
        mag: Math.abs(liqAdj),
        text:
          liqAdj >= 0
            ? "Slightly better liquidity on what you get"
            : "Slightly slower liquidity on what you get",
        tone: liqAdj >= 0 ? ("positive" as const) : ("negative" as const),
      },
      {
        mag: Math.abs(statusAdj),
        text:
          statusAdj >= 0
            ? "Stronger market tags on what you get"
            : "Weaker market tags on what you get",
        tone: statusAdj >= 0 ? ("positive" as const) : ("negative" as const),
      },
      {
        mag: Math.abs(rarityAdj),
        text:
          rarityAdj >= 0
            ? `Slightly higher rarity (${roundedGiveR.toFixed(1)} → ${roundedGetR.toFixed(1)})`
            : `Slightly lower rarity (${roundedGiveR.toFixed(1)} → ${roundedGetR.toFixed(1)})`,
        tone: rarityAdj >= 0 ? ("positive" as const) : ("negative" as const),
      },
    ].sort((a, b) => b.mag - a.mag);

    if (drivers[0] && drivers[0].mag > 0) {
      trimmedNotes.push({ text: drivers[0].text, tone: drivers[0].tone });
    }
  }

  const formattedPct = `${rawPct > 0 ? "+" : ""}${rawPct.toFixed(1)}%`;
  const rawValueLine =
    valDiff === 0
      ? "Even raw value"
      : valDiff > 0
      ? `+${valDiff.toLocaleString()} (${formattedPct}) value`
      : `${valDiff.toLocaleString()} (${formattedPct}) value`;

  return {
    label,
    tone,
    rawValueLine,
    notes: trimmedNotes,
    effectivePct,
    rawPct,
    valDiff,
    giveLiqLabel,
    getLiqLabel,
    giveRarity,
    getRarity,
  };
}

export const getShareText = (
  giveItems: TradeCard[],
  getItems: TradeCard[],
  giveTotal: number,
  getTotal: number,
  ALL_UNITS: MasterUnit[]
) => {
  const giveParts = giveItems
    .map((c) => `${c.qty}x ${c.name} (${fmtK(c.value * c.qty)})`)
    .join("\n> ");
  const getParts = getItems
    .map((c) => `${c.qty}x ${c.name} (${fmtK(c.value * c.qty)})`)
    .join("\n> ");

  const valDiff = getTotal - giveTotal;
  const sign = valDiff > 0 ? "+" : "";
  const diffStr =
    giveTotal > 0 && getTotal > 0
      ? `${sign}${valDiff.toLocaleString()} (${sign}${(
          (valDiff / giveTotal) *
          100
        ).toFixed(1)}%)`
      : "N/A";

  const rShift = `${avgStat(giveItems, "rarity", ALL_UNITS)} → ${avgStat(
    getItems,
    "rarity",
    ALL_UNITS
  )}`;

  const forecast = getTradeForecast(giveItems, getItems, ALL_UNITS);
  const forecastStr = forecast.calculable
    ? `Short Term: ${forecast.st > 0 ? "+" : ""}${forecast.st.toFixed(
        1
      )} | Long Term: ${forecast.lt > 0 ? "+" : ""}${forecast.lt.toFixed(1)}`
    : "Unavailable (Missing or O/C units)";

  return `**[I GIVE]**\n> ${giveParts || "Nothing"}\n\n**[I GET]**\n> ${
    getParts || "Nothing"
  }\n\n**Raw Value Diff:** ${diffStr}\n**Market Forecast:** ${forecastStr}\n**Rarity shift:**\n> R: ${rShift}\n\nw/l`;
};