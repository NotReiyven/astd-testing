import { describe, it, expect } from "vitest";
import { ALL_UNITS } from "../../data/units";
import { MasterUnit } from "../../types";
import { InventoryItem } from "../../store/useInventoryStore";
import { getUnitConservativeValue } from "../../app/components/InventoryChannel/inventoryUtils";
import {
  FinderUnitSlot,
  TradeFinderOffer,
  formatOfferForClipboard,
  generateCounterOffersFromVault,
  generateSelfVaultOffers,
  generateTargetedTradeOffers,
  getLiqScore,
  isTradableMarketUnit,
  roundNiceAddAmount,
} from "../tradeFinderEngine";

// Deterministic PRNG (Mulberry32) so 2,400+ simulated dilemmas are 100% reproducible
function createRng(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function pickRandom<T>(arr: T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)];
}

function pickDistinct<T>(arr: T[], count: number, rng: () => number): T[] {
  const pool = [...arr];
  const out: T[] = [];
  const n = Math.min(count, pool.length);
  for (let i = 0; i < n; i++) {
    const idx = Math.floor(rng() * pool.length);
    out.push(pool[idx]);
    pool.splice(idx, 1);
  }
  return out;
}

// Augment real ALL_UNITS with realistic market catalog rows mirroring actual ASTD tiers & tags
// (such as S-tier 220k/60k/30k/28k Gatekept, A-tier 7k Deflated, B/C-tier 1.5k/500/150, O/C)
const REAL_PLUS_MARKET_UNITS: MasterUnit[] = (() => {
  const base = [...ALL_UNITS];
  const existingIds = new Set(base.map((u) => u.id));
  const synthetic: MasterUnit[] = [
    { id: "sim-s-220k", name: "Breadcutter", subtitle: "Goblin Slayer", value: 220000, rarity: 19, liquidity: "High", status: "stable", tier: "S" },
    { id: "sim-s-145k", name: "Two Hands", subtitle: "Revy", value: 145000, rarity: 18.5, liquidity: "Average", status: "stable", tier: "S" },
    { id: "sim-s-60k", name: "Trello Shiny", subtitle: "Xenovia", value: 60000, rarity: 18, liquidity: "High", status: "rising", tier: "S" },
    { id: "sim-s-37k", name: "Gold Dark Wing", subtitle: "Ulquiorra", value: 37000, rarity: 17, liquidity: "High", status: "gatekept", tier: "S" },
    { id: "sim-s-30k", name: "Bunny Girl", subtitle: "Mai Sakurajima", value: 30000, rarity: 15, liquidity: "Average", status: "gatekept", tier: "S" },
    { id: "sim-s-28k", name: "First Wood Bender", subtitle: "Hashirama", value: 28000, rarity: 16.5, liquidity: "High", status: "gatekept", tier: "S" },
    { id: "sim-s-26k", name: "Gold Martial Artist", subtitle: "Jin Mori", value: 26000, rarity: 16, liquidity: "Average", status: "gatekept", tier: "S" },
    { id: "sim-s-22k", name: "Crimson Spear", subtitle: "Lancer", value: 22000, rarity: 15, liquidity: "High", status: "highballed", tier: "S" },
    { id: "sim-s-18k", name: "Shadow Monarch", subtitle: "Sung Jinwoo", value: 18000, rarity: 14, liquidity: "High", status: "rising", tier: "S" },
    { id: "sim-s-16k", name: "Ice Witch", subtitle: "Esdeath", value: 16000, rarity: 16, liquidity: "Average", status: "stable", tier: "S" },
    { id: "sim-a-14k", name: "Thunder God", subtitle: "Enel", value: 14000, rarity: 14, liquidity: "High", status: "stable", tier: "A" },
    { id: "sim-a-12k", name: "Flame Hashira", subtitle: "Rengoku", value: 12000, rarity: 13.5, liquidity: "High", status: "stable", tier: "A" },
    { id: "sim-a-10k", name: "Frost Moon", subtitle: "Douma", value: 10000, rarity: 13, liquidity: "Average", status: "stable", tier: "A" },
    { id: "sim-a-8k", name: "Wind Sage", subtitle: "Naruto", value: 8000, rarity: 12.5, liquidity: "High", status: "rising", tier: "A" },
    { id: "sim-a-7k-def", name: "Twister", subtitle: "Tatsumaki", value: 7000, rarity: 18, liquidity: "Low", status: "deflated", tier: "A" },
    { id: "sim-a-6k-drop", name: "Fallen Knight", subtitle: "Arthur", value: 6000, rarity: 12, liquidity: "Low", status: "dropping", tier: "A" },
    { id: "sim-a-5k", name: "Leaf Shinobi", subtitle: "Sasuke", value: 5000, rarity: 11, liquidity: "High", status: "stable", tier: "A" },
    { id: "sim-a-4k", name: "Cursed Fist", subtitle: "Yuji", value: 4000, rarity: 10.5, liquidity: "Average", status: "stable", tier: "A" },
    { id: "sim-a-3k-low", name: "Mr Random", subtitle: "Saitama", value: 3000, rarity: 10, liquidity: "Low", status: "lowballed", tier: "A" },
    { id: "sim-a-2500", name: "Star Striker", subtitle: "Jotaro", value: 2500, rarity: 10, liquidity: "High", status: "stable", tier: "A" },
    { id: "sim-a-2k", name: "Iron Alchemist", subtitle: "Edward", value: 2000, rarity: 9.5, liquidity: "High", status: "stable", tier: "A" },
    { id: "sim-a-1500", name: "The Overlord", subtitle: "Ainz", value: 1500, rarity: 9, liquidity: "Average", status: "lowballed", tier: "A" },
    { id: "sim-b-1000", name: "Soul Reaper", subtitle: "Ichigo", value: 1000, rarity: 8, liquidity: "High", status: "stable", tier: "B" },
    { id: "sim-b-750", name: "Pirate Captain", subtitle: "Luffy", value: 750, rarity: 7.5, liquidity: "Average", status: "stable", tier: "B" },
    { id: "sim-b-500", name: "Demon Hunter", subtitle: "Tanjiro", value: 500, rarity: 7, liquidity: "High", status: "stable", tier: "B" },
    { id: "sim-b-350", name: "Ice Dragon", subtitle: "Toshiro", value: 350, rarity: 6.5, liquidity: "Average", status: "unstable", tier: "B" },
    { id: "sim-c-200", name: "Scout Cadet", subtitle: "Eren", value: 200, rarity: 5, liquidity: "Average", status: "stable", tier: "C" },
    { id: "sim-c-100", name: "Rookie Mage", subtitle: "Natsu", value: 100, rarity: 4, liquidity: "Low", status: "stable", tier: "C" },
    { id: "sim-c-50", name: "Slime Buddy", subtitle: "Rimuru", value: 50, rarity: 3, liquidity: "Low", status: "stable", tier: "C" },
    { id: "sim-oc-1", name: "God Relic", subtitle: "Admin", value: "owner", valueDisplay: "Owner's Choice", rarity: 20, liquidity: "Low", status: "collectible", tier: "S" },
  ];
  for (const s of synthetic) {
    if (!existingIds.has(s.id)) base.push(s);
  }
  return base;
})();

const TRADABLE_UNITS = REAL_PLUS_MARKET_UNITS.filter(isTradableMarketUnit);

const WEAK_STATUSES = new Set([
  "dropping",
  "deflated",
  "lowballed",
  "inflated",
  "manipulated",
]);

function isWeakUnit(u: MasterUnit): boolean {
  return WEAK_STATUSES.has(u.status || "") || getLiqScore(u.liquidity) === 1;
}

function maxSlotUnitValue(slots: FinderUnitSlot[]): number {
  return slots.reduce((m, s) => Math.max(m, getUnitConservativeValue(s.unit)), 0);
}

function totalSlotQty(slots: FinderUnitSlot[]): number {
  return slots.reduce((s, x) => s + x.qty, 0);
}

function auditOfferInvariants(
  offer: TradeFinderOffer,
  context: {
    mode: "counter" | "self";
    ownedQtyMap?: Map<string, number>;
    lockedSet?: Set<string>;
    wishlistIds?: Set<string>;
    isPureOcTarget?: boolean;
  }
): string[] {
  const violations: string[] = [];

  // 1. Zero same-unit overlap
  const giveIds = new Set(offer.give.map((s) => s.unit.id));
  const getIds = new Set(offer.get.map((s) => s.unit.id));
  for (const id of giveIds) {
    if (getIds.has(id)) {
      violations.push(`NO_UNIT_OVERLAP:${id}`);
    }
  }

  // 2. No duplicate rows, max 5 rows per side
  if (giveIds.size !== offer.give.length) violations.push("DUPLICATE_GIVE_ROW");
  if (getIds.size !== offer.get.length) violations.push("DUPLICATE_GET_ROW");
  if (offer.give.length === 0 || offer.give.length > 5) violations.push("INVALID_GIVE_SLOTS");
  if (offer.get.length === 0 || offer.get.length > 5) violations.push("INVALID_GET_SLOTS");

  // 3. Owned qty & locked protection (counter-offer mode)
  if (context.mode === "counter" && context.ownedQtyMap && context.lockedSet) {
    for (const s of offer.give) {
      if (context.lockedSet.has(s.unit.id)) {
        violations.push(`LOCKED_UNIT_USED:${s.unit.id}`);
      }
      const owned = context.ownedQtyMap.get(s.unit.id) || 0;
      if (s.qty < 1 || s.qty > owned) {
        violations.push(`QTY_EXCEEDED:${s.unit.id}(${s.qty}>${owned})`);
      }
    }
  }

  if (context.isPureOcTarget || offer.getTotal <= 0 || offer.giveTotal <= 0) {
    return violations;
  }

  // Validate suggestedAdd invariants whenever present
  if (offer.suggestedAdd) {
    const add = offer.suggestedAdd;
    if (add.rawGap < 50 || add.amount <= 0) {
      violations.push(`INVALID_SUGGESTED_ADD:${add.rawGap}/${add.amount}`);
    }
    const allUsedIds = new Set([...giveIds, ...getIds]);
    for (const ex of add.examples) {
      if (allUsedIds.has(ex.id)) {
        violations.push(`ADD_EXAMPLE_OVERLAP:${ex.id}`);
      }
    }
    if (add.side === "get" && offer.giveTotal <= offer.getTotal) {
      violations.push(`ADD_WRONG_SIDE_GET:${offer.giveTotal}<=${offer.getTotal}`);
    }
    if (add.side === "give" && offer.giveTotal >= offer.getTotal) {
      violations.push(`ADD_WRONG_SIDE_GIVE:${offer.giveTotal}>=${offer.getTotal}`);
    }
    // Offers carrying an explicit +add filler already balance the gap
    return violations;
  }

  if (offer.archetype === "with_adds") {
    violations.push("WITH_ADDS_MISSING_SUGGESTED_ADD");
    return violations;
  }

  const overpayPct = ((offer.giveTotal - offer.getTotal) / offer.getTotal) * 100; // >0 means you lose listed value
  const winPct = ((offer.getTotal - offer.giveTotal) / offer.giveTotal) * 100; // >0 means you gain listed value
  const giveMax = maxSlotUnitValue(offer.give);
  const getMax = maxSlotUnitValue(offer.get);
  const giveQty = totalSlotQty(offer.give);
  const getQty = totalSlotQty(offer.get);
  const isTrueUpgrade = getQty === 1 && getMax > giveMax;
  const isDowngrade =
    (giveQty < getQty && giveMax > getMax) ||
    (giveMax > getMax * 1.1 && offer.give.length <= offer.get.length);
  const hasWish =
    offer.hasWishlist ||
    Boolean(
      context.wishlistIds &&
        offer.get.some((s) => context.wishlistIds!.has(s.unit.id))
    );
  const getHasWeak = offer.get.some((s) => isWeakUnit(s.unit));
  const giveHasWeak = offer.give.some((s) => isWeakUnit(s.unit));

  // 4. Hard overpay ceiling (no painful overpays!)
  const maxAllowedOverpay = hasWish
    ? 7.55
    : isTrueUpgrade || (!getHasWeak && giveHasWeak)
    ? 5.55
    : 2.05;
  if (overpayPct > maxAllowedOverpay) {
    violations.push(
      `OVERPAY_TOO_HIGH:${overpayPct.toFixed(1)}%>max(${maxAllowedOverpay.toFixed(1)}%)`
    );
  }

  // 5. Never overpay to downgrade!
  if (isDowngrade && overpayPct > 0.01) {
    violations.push(`OVERPAY_ON_DOWNGRADE:${overpayPct.toFixed(1)}%`);
  }

  // 6. Never pay at a loss for risky/low-demand units when giving clean units
  if (getHasWeak && !giveHasWeak && overpayPct > 0.01 && !hasWish) {
    violations.push(`DEMAND_TRAP_LOSS:${overpayPct.toFixed(1)}%`);
  }

  // 7. Pareto bloated add check (counter mode): don't tack on an extra unit that creates overpay
  if (context.mode === "counter" && offer.giveTotal > offer.getTotal) {
    for (const s of offer.give) {
      const unitVal = getUnitConservativeValue(s.unit);
      if (offer.give.length > 1 || s.qty > 1) {
        const reducedGive = offer.giveTotal - unitVal;
        // If dropping 1 copy still gives >= 90% of target AND reduces distance from fair value, the add was bloated
        if (
          reducedGive >= offer.getTotal * 0.9 &&
          Math.abs(reducedGive - offer.getTotal) <
            Math.abs(offer.giveTotal - offer.getTotal)
        ) {
          violations.push(`PARETO_BLOATED_ADD:${s.unit.id}`);
          break;
        }
      }
    }
  }

  // 8. No dust padding on engine-generated side (ignore tiny C-tier targets under 1000)
  if (context.mode === "counter" && offer.give.length >= 2 && offer.giveTotal >= 1000) {
    for (const s of offer.give) {
      const sub = getUnitConservativeValue(s.unit) * s.qty;
      if (sub / offer.giveTotal < 0.049) {
        violations.push(`DUST_PAD_GIVE:${s.unit.id}(${((sub / offer.giveTotal) * 100).toFixed(1)}%)`);
      }
    }
  }
  if (context.mode === "self" && offer.get.length >= 2 && offer.getTotal >= 1000) {
    for (const s of offer.get) {
      const sub = getUnitConservativeValue(s.unit) * s.qty;
      if (sub / offer.getTotal < 0.049) {
        violations.push(`DUST_PAD_GET:${s.unit.id}(${((sub / offer.getTotal) * 100).toFixed(1)}%)`);
      }
    }
  }

  // 9. Realistic win bounds (avoid fantasy +50% scam lowballs)
  const maxAllowedWin = isDowngrade || getHasWeak ? 18.5 : 14.5;
  if (winPct > maxAllowedWin) {
    violations.push(`UNREALISTIC_WIN:+${winPct.toFixed(1)}%`);
  }

  // 10. Honest archetype labels
  if (offer.archetype === "win_deal" && offer.diff <= 0) {
    violations.push(`MISLEADING_WIN_LABEL:${offer.diff}`);
  }
  if (offer.archetype === "exact_match" && Math.abs(overpayPct) > 2.6) {
    violations.push(`MISLEADING_EXACT_MATCH:${overpayPct.toFixed(1)}%`);
  }
  if (offer.archetype === "upgrade" && getMax <= giveMax) {
    violations.push("MISLEADING_UPGRADE_LABEL");
  }
  if (
    offer.archetype === "liquid_offer" &&
    offer.give.some((s) => isWeakUnit(s.unit))
  ) {
    violations.push("MISLEADING_LIQUID_LABEL");
  }

  return violations;
}

describe("Trade Finder Large-Scale Dilemma Simulation (2,400+ scenarios)", () => {
  it("passes 1,500 randomized counter-offer dilemmas across tiers, overlaps, wishlists, and demand traps", () => {
    const rng = createRng(20270102);
    const violationCounts = new Map<string, number>();
    const samples = new Map<string, string>();
    let totalOffersAudited = 0;
    const timings: number[] = [];

    for (let trial = 0; trial < 1500; trial++) {
      // Pick 1..3 target listing units across varied tiers
      const targetCount = rng() < 0.55 ? 1 : rng() < 0.85 ? 2 : 3;
      const targetUnits = pickDistinct(TRADABLE_UNITS, targetCount, rng);
      const targetSlots: FinderUnitSlot[] = targetUnits.map((u) => ({
        unit: u,
        qty: rng() < 0.15 ? 2 : 1,
      }));

      // Build varied Vault sizes (sparse 2 units up to rich 45 units)
      const vaultSize =
        trial % 10 === 0
          ? 2 + Math.floor(rng() * 4)
          : trial % 7 === 0
          ? 25 + Math.floor(rng() * 20)
          : 6 + Math.floor(rng() * 14);

      const vaultUnits = pickDistinct(TRADABLE_UNITS, vaultSize, rng);
      // Deliberately inject target-overlap dilemma in 40% of trials!
      if (rng() < 0.4) {
        for (const tu of targetUnits) {
          if (!vaultUnits.some((v) => v.id === tu.id)) {
            vaultUnits.unshift(tu);
          }
        }
      }

      const ownedQtyMap = new Map<string, number>();
      const lockedSet = new Set<string>();
      const myVaultItems: InventoryItem[] = vaultUnits.map((u, idx) => {
        const qty = rng() < 0.25 ? 2 + Math.floor(rng() * 3) : 1;
        const isPinned = rng() < 0.18;
        if (isPinned) lockedSet.add(u.id);
        else ownedQtyMap.set(u.id, qty);
        return {
          id: `v-${trial}-${idx}`,
          user_id: "sim-user",
          unit_id: u.id,
          quantity: qty,
          is_pinned: isPinned,
        };
      });

      const wishlistIds = new Set<string>();
      if (rng() < 0.25) {
        wishlistIds.add(targetUnits[0].id);
      }

      const t0 = performance.now();
      const res = generateCounterOffersFromVault({
        targetSlots,
        myVaultItems,
        allUnits: REAL_PLUS_MARKET_UNITS,
        isSignedIn: true,
        hideDropping: rng() < 0.5,
        wishlistIds,
      });
      const dt = performance.now() - t0;
      timings.push(dt);

      for (const offer of res.offers) {
        totalOffersAudited++;
        const errs = auditOfferInvariants(offer, {
          mode: "counter",
          ownedQtyMap,
          lockedSet,
          wishlistIds,
        });
        for (const e of errs) {
          const code = e.split(":")[0];
          violationCounts.set(code, (violationCounts.get(code) || 0) + 1);
          if (!samples.has(code)) {
            samples.set(
              code,
              `trial=${trial} ${e} | give=[${offer.give
                .map((s) => `${s.qty}x ${s.unit.name}(${getUnitConservativeValue(s.unit)})`)
                .join("+")}] (${offer.giveTotal}) -> get=[${offer.get
                .map((s) => `${s.qty}x ${s.unit.name}(${getUnitConservativeValue(s.unit)})`)
                .join("+")}] (${offer.getTotal}) arch=${offer.archetype}`
            );
          }
        }
      }

      // Check win-first ranking: if any offer has diff >= 0 and >=2 offers exist, offer[0] shouldn't be a >3% overpay unless wishlist
      if (res.offers.length >= 2) {
        const hasCleanWinOrFair = res.offers.some((o) => o.diff >= 0);
        const firstOverpayPct =
          ((res.offers[0].giveTotal - res.offers[0].getTotal) /
            Math.max(1, res.offers[0].getTotal)) *
          100;
        if (hasCleanWinOrFair && firstOverpayPct > 3 && !res.offers[0].hasWishlist) {
          violationCounts.set(
            "BAD_TOP_RANK_OVERPAY",
            (violationCounts.get("BAD_TOP_RANK_OVERPAY") || 0) + 1
          );
          if (!samples.has("BAD_TOP_RANK_OVERPAY")) {
            samples.set(
              "BAD_TOP_RANK_OVERPAY",
              `trial=${trial} top offer overpays ${firstOverpayPct.toFixed(1)}% despite win/fair available`
            );
          }
        }
      }
    }

    timings.sort((a, b) => a - b);
    const avgMs = timings.reduce((a, b) => a + b, 0) / timings.length;
    const p99Ms = timings[Math.floor(timings.length * 0.99)];

    if (violationCounts.size > 0) {
      const report = Array.from(violationCounts.entries())
        .map(([k, v]) => `${k}: ${v} (e.g. ${samples.get(k)})`)
        .join("\n");
      expect.fail(
        `Counter-offer simulation (${totalOffersAudited} offers across 1500 trials, avg=${avgMs.toFixed(
          2
        )}ms, p99=${p99Ms.toFixed(2)}ms) found violations:\n${report}`
      );
    }

    expect(totalOffersAudited).toBeGreaterThan(500);
    expect(avgMs).toBeLessThan(5);
    expect(p99Ms).toBeLessThan(15);
  });

  it("passes 900 randomized self-vault trade block dilemmas across all tiers and wishlists", () => {
    const rng = createRng(99887766);
    const violationCounts = new Map<string, number>();
    const samples = new Map<string, string>();
    let totalOffersAudited = 0;
    const timings: number[] = [];

    for (let trial = 0; trial < 900; trial++) {
      const blockCount = rng() < 0.45 ? 1 : rng() < 0.8 ? 2 : 3;
      const offerUnits = pickDistinct(TRADABLE_UNITS, blockCount, rng);
      const offerSlots: FinderUnitSlot[] = offerUnits.map((u) => ({
        unit: u,
        qty: rng() < 0.12 ? 2 : 1,
      }));
      const wishlistIds = new Set(
        pickDistinct(TRADABLE_UNITS, 3, rng).map((u) => u.id)
      );

      const t0 = performance.now();
      const res = generateSelfVaultOffers({
        offerSlots,
        allUnits: REAL_PLUS_MARKET_UNITS,
        wishlistIds,
        hideDropping: rng() < 0.65,
        liquidOnly: rng() < 0.35,
      });
      const dt = performance.now() - t0;
      timings.push(dt);

      for (const offer of res.offers) {
        totalOffersAudited++;
        const errs = auditOfferInvariants(offer, {
          mode: "self",
          wishlistIds,
        });
        for (const e of errs) {
          const code = e.split(":")[0];
          violationCounts.set(code, (violationCounts.get(code) || 0) + 1);
          if (!samples.has(code)) {
            samples.set(
              code,
              `trial=${trial} ${e} | give=[${offer.give
                .map((s) => `${s.qty}x ${s.unit.name}(${getUnitConservativeValue(s.unit)})`)
                .join("+")}] (${offer.giveTotal}) -> get=[${offer.get
                .map((s) => `${s.qty}x ${s.unit.name}(${getUnitConservativeValue(s.unit)})`)
                .join("+")}] (${offer.getTotal}) arch=${offer.archetype}`
            );
          }
        }
      }
    }

    timings.sort((a, b) => a - b);
    const avgMs = timings.reduce((a, b) => a + b, 0) / timings.length;
    const p99Ms = timings[Math.floor(timings.length * 0.99)];

    if (violationCounts.size > 0) {
      const report = Array.from(violationCounts.entries())
        .map(([k, v]) => `${k}: ${v} (e.g. ${samples.get(k)})`)
        .join("\n");
      expect.fail(
        `Self-vault simulation (${totalOffersAudited} offers across 900 trials, avg=${avgMs.toFixed(
          2
        )}ms, p99=${p99Ms.toFixed(2)}ms) found violations:\n${report}`
      );
    }

    expect(totalOffersAudited).toBeGreaterThan(500);
    expect(avgMs).toBeLessThan(5);
    expect(p99Ms).toBeLessThan(15);
  });

  it("handles the exact screenshot dilemma (Bunny Girl + First Wood Bender + Twister) cleanly without overlap or overpay", () => {
    const bunny = REAL_PLUS_MARKET_UNITS.find((u) => u.id === "sim-s-30k")!;
    const wood = REAL_PLUS_MARKET_UNITS.find((u) => u.id === "sim-s-28k")!;
    const twister = REAL_PLUS_MARKET_UNITS.find((u) => u.id === "sim-a-7k-def")!;

    // Scenario A: Vault ONLY has those 3 units (exact previewing-own-listing dilemma!)
    const resOnlyOwn = generateCounterOffersFromVault({
      targetSlots: [
        { unit: bunny, qty: 1 },
        { unit: wood, qty: 1 },
      ],
      myVaultItems: [
        { id: "1", user_id: "u1", unit_id: bunny.id, quantity: 1, is_pinned: false },
        { id: "2", user_id: "u1", unit_id: wood.id, quantity: 1, is_pinned: false },
        { id: "3", user_id: "u1", unit_id: twister.id, quantity: 1, is_pinned: false },
      ],
      allUnits: REAL_PLUS_MARKET_UNITS,
      isSignedIn: true,
    });

    // Must NEVER suggest trading Bunny Girl + Wood Bender + Twister for Bunny Girl + Wood Bender!
    expect(resOnlyOwn.offers).toHaveLength(0);
    expect(resOnlyOwn.fallback?.code).toBe("same_units_only");

    // Scenario B: Vault has those 3 PLUS other S/A units -> must use ONLY non-overlapping units!
    const resWithOthers = generateCounterOffersFromVault({
      targetSlots: [
        { unit: bunny, qty: 1 },
        { unit: wood, qty: 1 },
      ],
      myVaultItems: [
        { id: "1", user_id: "u1", unit_id: bunny.id, quantity: 1, is_pinned: false },
        { id: "2", user_id: "u1", unit_id: wood.id, quantity: 1, is_pinned: false },
        { id: "3", user_id: "u1", unit_id: "sim-s-37k", quantity: 1, is_pinned: false },
        { id: "4", user_id: "u1", unit_id: "sim-s-18k", quantity: 1, is_pinned: false },
        { id: "5", user_id: "u1", unit_id: "sim-a-14k", quantity: 1, is_pinned: false },
        { id: "6", user_id: "u1", unit_id: "sim-a-5k", quantity: 1, is_pinned: false },
      ],
      allUnits: REAL_PLUS_MARKET_UNITS,
      isSignedIn: true,
    });

    expect(resWithOthers.offers.length).toBeGreaterThan(0);
    for (const o of resWithOthers.offers) {
      expect(o.give.some((s) => s.unit.id === bunny.id)).toBe(false);
      expect(o.give.some((s) => s.unit.id === wood.id)).toBe(false);
    }
  });

  it("handles mixed Owner's Choice + numeric listings without false Value Win labels", () => {
    const oc = REAL_PLUS_MARKET_UNITS.find((u) => u.id === "sim-oc-1")!;
    const bunny = REAL_PLUS_MARKET_UNITS.find((u) => u.id === "sim-s-30k")!;

    const res = generateCounterOffersFromVault({
      targetSlots: [
        { unit: oc, qty: 1 },
        { unit: bunny, qty: 1 },
      ],
      myVaultItems: [
        { id: "1", user_id: "u1", unit_id: "sim-s-28k", quantity: 1, is_pinned: false },
        { id: "2", user_id: "u1", unit_id: "sim-s-26k", quantity: 1, is_pinned: false },
        { id: "3", user_id: "u1", unit_id: "sim-a-4k", quantity: 1, is_pinned: false },
      ],
      allUnits: REAL_PLUS_MARKET_UNITS,
      isSignedIn: true,
    });

    expect(res.offers.length).toBeGreaterThan(0);
    expect(res.notice).toContain("Owner's Choice");
    for (const o of res.offers) {
      expect(o.archetype).not.toBe("win_deal");
      expect(o.archetype).not.toBe("exact_match");
    }
  });

  it("never sacrifices a clean high-demand lead at a loss for a dropping lead even with a small weak add", () => {
    const droppingLead = REAL_PLUS_MARKET_UNITS.find((u) => u.id === "sim-a-6k-drop")!; // 6,000 Dropping
    const res = generateCounterOffersFromVault({
      targetSlots: [{ unit: droppingLead, qty: 1 }],
      myVaultItems: [
        { id: "1", user_id: "u1", unit_id: "sim-a-5k", quantity: 1, is_pinned: false }, // 5,000 High Stable
        { id: "2", user_id: "u1", unit_id: "sim-a-1500", quantity: 1, is_pinned: false }, // 1,500 Lowballed (total 6,500 -> overpay!)
      ],
      allUnits: REAL_PLUS_MARKET_UNITS,
      isSignedIn: true,
    });

    // Must not suggest paying 6,500 (including 5,000 clean lead) for a 6,000 Dropping unit!
    for (const o of res.offers) {
      expect(o.giveTotal).toBeLessThanOrEqual(6000);
    }
  });

  it("passes 1,000 randomized 2-way targeted dilemmas (both Give + Want locked, Vault adds & Market adds)", () => {
    const rng = createRng(55667788);
    const violationCounts = new Map<string, number>();
    const samples = new Map<string, string>();
    let totalOffersAudited = 0;
    const timings: number[] = [];

    for (let trial = 0; trial < 1000; trial++) {
      // Build a random Vault of 8..28 units
      const vaultSize = 8 + Math.floor(rng() * 20);
      const vaultUnits = pickDistinct(TRADABLE_UNITS, vaultSize, rng);

      const ownedQtyMap = new Map<string, number>();
      const lockedSet = new Set<string>();
      const myVaultItems: InventoryItem[] = vaultUnits.map((u, idx) => {
        const qty = rng() < 0.3 ? 2 + Math.floor(rng() * 2) : 1;
        const isPinned = rng() < 0.15;
        if (isPinned) lockedSet.add(u.id);
        else ownedQtyMap.set(u.id, qty);
        return {
          id: `tv-${trial}-${idx}`,
          user_id: "sim-user",
          unit_id: u.id,
          quantity: qty,
          is_pinned: isPinned,
        };
      });

      const unlockedVaultUnits = vaultUnits.filter((u) => !lockedSet.has(u.id));
      if (unlockedVaultUnits.length === 0) continue;

      // Pick 1..2 unlocked units to anchor on Give
      const giveCount = rng() < 0.65 ? 1 : Math.min(2, unlockedVaultUnits.length);
      const giveUnits = pickDistinct(unlockedVaultUnits, giveCount, rng);
      const giveSlots: FinderUnitSlot[] = giveUnits.map((u) => ({
        unit: u,
        qty: 1,
      }));
      const giveIdSet = new Set(giveUnits.map((u) => u.id));

      // Pick 1..2 distinct units (NOT in Give) as explicit Want targets
      const wantPool = TRADABLE_UNITS.filter((u) => !giveIdSet.has(u.id));
      const wantCount = rng() < 0.7 ? 1 : 2;
      const wantUnits = pickDistinct(wantPool, wantCount, rng);
      const wantSlots: FinderUnitSlot[] = wantUnits.map((u) => ({
        unit: u,
        qty: 1,
      }));

      const wishlistIds = new Set<string>();
      if (rng() < 0.3) wishlistIds.add(wantUnits[0].id);

      const effectiveWishlist = new Set<string>(wishlistIds);
      for (const w of wantSlots) effectiveWishlist.add(w.unit.id);

      const t0 = performance.now();
      const res = generateTargetedTradeOffers({
        giveSlots,
        wantSlots,
        myVaultItems,
        allUnits: REAL_PLUS_MARKET_UNITS,
        isSignedIn: true,
        wishlistIds,
        hideDropping: rng() < 0.5,
      });
      timings.push(performance.now() - t0);

      for (const offer of res.offers) {
        totalOffersAudited++;

        // Verify all pinned Give units remain present
        for (const pg of giveSlots) {
          const found = offer.give.find((s) => s.unit.id === pg.unit.id);
          if (!found || found.qty < pg.qty) {
            violationCounts.set(
              "MISSING_PINNED_GIVE",
              (violationCounts.get("MISSING_PINNED_GIVE") || 0) + 1
            );
          }
        }
        // Verify all pinned Want units remain present
        for (const pw of wantSlots) {
          const found = offer.get.find((s) => s.unit.id === pw.unit.id);
          if (!found || found.qty < pw.qty) {
            violationCounts.set(
              "MISSING_PINNED_WANT",
              (violationCounts.get("MISSING_PINNED_WANT") || 0) + 1
            );
          }
        }

        // Verify Give owned qty & lock rules
        for (const s of offer.give) {
          if (lockedSet.has(s.unit.id)) {
            violationCounts.set(
              "LOCKED_UNIT_USED",
              (violationCounts.get("LOCKED_UNIT_USED") || 0) + 1
            );
          }
          const owned = ownedQtyMap.get(s.unit.id) || 0;
          if (s.qty > owned) {
            violationCounts.set(
              "QTY_EXCEEDED",
              (violationCounts.get("QTY_EXCEEDED") || 0) + 1
            );
            if (!samples.has("QTY_EXCEEDED")) {
              samples.set(
                "QTY_EXCEEDED",
                `trial=${trial} ${s.unit.name} qty=${s.qty} > owned=${owned}`
              );
            }
          }
        }

        // Run shared overlap/economics/label audit (skipping dust check on user's own pinned slots)
        const errs = auditOfferInvariants(offer, {
          mode: "self", // skip automatic counter-pareto on user's own pinned anchor
          wishlistIds: effectiveWishlist,
        }).filter((e) => !e.startsWith("DUST_PAD_GET"));

        // Verify engine-added slots (non-pinned) are never dust (<5%)
        const pinnedGiveIds = new Set(giveSlots.map((s) => s.unit.id));
        const pinnedWantIds = new Set(wantSlots.map((s) => s.unit.id));
        if (offer.giveTotal >= 1000 && offer.give.length >= 2) {
          for (const s of offer.give) {
            if (pinnedGiveIds.has(s.unit.id)) continue;
            const sub = getUnitConservativeValue(s.unit) * s.qty;
            if (sub / offer.giveTotal < 0.049) {
              errs.push(`ADDED_GIVE_DUST:${s.unit.id}`);
            }
          }
        }
        if (offer.getTotal >= 1000 && offer.get.length >= 2) {
          for (const s of offer.get) {
            if (pinnedWantIds.has(s.unit.id)) continue;
            const sub = getUnitConservativeValue(s.unit) * s.qty;
            if (sub / offer.getTotal < 0.049) {
              errs.push(`ADDED_GET_DUST:${s.unit.id}`);
            }
          }
        }

        for (const e of errs) {
          const code = e.split(":")[0];
          violationCounts.set(code, (violationCounts.get(code) || 0) + 1);
          if (!samples.has(code)) {
            samples.set(
              code,
              `trial=${trial} ${e} | give=[${offer.give
                .map((s) => `${s.qty}x ${s.unit.name}(${getUnitConservativeValue(s.unit)})`)
                .join("+")}] (${offer.giveTotal}) -> get=[${offer.get
                .map((s) => `${s.qty}x ${s.unit.name}(${getUnitConservativeValue(s.unit)})`)
                .join("+")}] (${offer.getTotal}) arch=${offer.archetype}`
            );
          }
        }
      }
    }

    timings.sort((a, b) => a - b);
    const avgMs = timings.reduce((a, b) => a + b, 0) / Math.max(1, timings.length);
    const p99Ms = timings[Math.floor(timings.length * 0.99)] || 0;

    if (violationCounts.size > 0) {
      const report = Array.from(violationCounts.entries())
        .map(([k, v]) => `${k}: ${v} (e.g. ${samples.get(k)})`)
        .join("\n");
      expect.fail(
        `Targeted 2-way simulation (${totalOffersAudited} offers across 1000 trials, avg=${avgMs.toFixed(
          2
        )}ms, p99=${p99Ms.toFixed(2)}ms) found violations:\n${report}`
      );
    }

    expect(totalOffersAudited).toBeGreaterThan(500);
    expect(avgMs).toBeLessThan(5);
    expect(p99Ms).toBeLessThan(15);
  });

  it("correctly prevents double-counting pinned Give qty and asks for fair adds when Give > Want", () => {
    const trello = REAL_PLUS_MARKET_UNITS.find((u) => u.id === "sim-s-60k")!; // 60,000
    const bunny = REAL_PLUS_MARKET_UNITS.find((u) => u.id === "sim-s-30k")!; // 30,000
    const wood = REAL_PLUS_MARKET_UNITS.find((u) => u.id === "sim-s-28k")!; // 28,000

    // Case 1: User owns ONLY 1x Bunny Girl + 1x Wood Bender, pins Bunny Girl in Give, wants Trello (60k)
    const resAddVault = generateTargetedTradeOffers({
      giveSlots: [{ unit: bunny, qty: 1 }],
      wantSlots: [{ unit: trello, qty: 1 }],
      myVaultItems: [
        { id: "1", user_id: "u", unit_id: bunny.id, quantity: 1, is_pinned: false },
        { id: "2", user_id: "u", unit_id: wood.id, quantity: 1, is_pinned: false },
      ],
      allUnits: REAL_PLUS_MARKET_UNITS,
      isSignedIn: true,
    });
    expect(resAddVault.offers.length).toBeGreaterThan(0);
    for (const o of resAddVault.offers) {
      const bunnySlot = o.give.find((s) => s.unit.id === bunny.id);
      expect(bunnySlot?.qty).toBe(1); // MUST NOT become 2x Bunny Girl!
    }

    // Case 2: User puts up Trello (60k) and wants Bunny Girl (30k) -> must ask for fair/win adds on Get!
    const resAskAdds = generateTargetedTradeOffers({
      giveSlots: [{ unit: trello, qty: 1 }],
      wantSlots: [{ unit: bunny, qty: 1 }],
      myVaultItems: [
        { id: "1", user_id: "u", unit_id: trello.id, quantity: 1, is_pinned: false },
      ],
      allUnits: REAL_PLUS_MARKET_UNITS,
      isSignedIn: true,
    });
    expect(resAskAdds.offers.length).toBeGreaterThan(0);
    for (const o of resAskAdds.offers) {
      expect(o.get.some((s) => s.unit.id === bunny.id)).toBe(true);
      const effectiveGet =
        o.getTotal + (o.suggestedAdd?.side === "get" ? o.suggestedAdd.amount : 0);
      expect(effectiveGet).toBeGreaterThanOrEqual(60000); // Never overpay on downgrade (unit value + asked add >= 60k)
    }

    // Case 3: User owns 2x Bunny Girl, pins 1x in Counter-Offer mode vs Trello (60k) -> merges into single 2x row, never 3x or duplicate rows
    const resMerge = generateCounterOffersFromVault({
      targetSlots: [{ unit: trello, qty: 1 }],
      pinnedGiveSlots: [{ unit: bunny, qty: 1 }],
      myVaultItems: [
        { id: "1", user_id: "u", unit_id: bunny.id, quantity: 2, is_pinned: false },
        { id: "2", user_id: "u", unit_id: wood.id, quantity: 1, is_pinned: false },
      ],
      allUnits: REAL_PLUS_MARKET_UNITS,
      isSignedIn: true,
    });
    expect(resMerge.offers.length).toBeGreaterThan(0);
    for (const o of resMerge.offers) {
      const bunnyRows = o.give.filter((s) => s.unit.id === bunny.id);
      expect(bunnyRows).toHaveLength(1);
      expect(bunnyRows[0].qty).toBeLessThanOrEqual(2);
    }

    // Case 4: Duplicate unit on both sides -> clean same_units_only fallback
    const resDup = generateTargetedTradeOffers({
      giveSlots: [{ unit: bunny, qty: 1 }],
      wantSlots: [{ unit: bunny, qty: 1 }],
      myVaultItems: [
        { id: "1", user_id: "u", unit_id: bunny.id, quantity: 2, is_pinned: false },
      ],
      allUnits: REAL_PLUS_MARKET_UNITS,
      isSignedIn: true,
    });
    expect(resDup.offers).toHaveLength(0);
    expect(resDup.fallback?.code).toBe("same_units_only");
  });

  it("handles +500 / +add filler simulations when Want < Offering or Vault is slightly off", () => {
    // 1. Clean human rounding for +add labels
    expect(roundNiceAddAmount(473)).toBe(500);
    expect(roundNiceAddAmount(1180)).toBe(1250);
    expect(roundNiceAddAmount(2390)).toBe(2500);
    expect(roundNiceAddAmount(11400)).toBe(11000);
    expect(roundNiceAddAmount(10)).toBe(0);

    // 2. Offering 10,500 unit vs Want 10,000 unit (+500 gap -> <5% dust threshold!)
    const unit10500: MasterUnit = {
      id: "sim-exact-10500",
      name: "Solar Blade",
      subtitle: "Test",
      value: 10500,
      rarity: 13,
      liquidity: "High",
      status: "stable",
      tier: "A",
    };
    const unit10000 = REAL_PLUS_MARKET_UNITS.find((u) => u.id === "sim-a-10k")!;
    const pool = [...REAL_PLUS_MARKET_UNITS, unit10500];

    const resSmallGap = generateTargetedTradeOffers({
      giveSlots: [{ unit: unit10500, qty: 1 }],
      wantSlots: [{ unit: unit10000, qty: 1 }],
      myVaultItems: [
        { id: "s1", user_id: "u", unit_id: unit10500.id, quantity: 1, is_pinned: false },
      ],
      allUnits: pool,
      isSignedIn: true,
    });
    expect(resSmallGap.fallback).toBeNull();
    const flexAddOffer = resSmallGap.offers.find(
      (o) => o.suggestedAdd?.side === "get" && o.suggestedAdd.amount === 500
    );
    expect(flexAddOffer).toBeDefined();
    expect(flexAddOffer?.suggestedAdd?.label).toBe("+500 add");
    expect(formatOfferForClipboard(flexAddOffer!, "Trader")).toContain("+ ~500 add");

    // 3. Vault only holds 10,500 unit vs 10,000 target -> actionable +500 add offer (NOT empty fallback!)
    const resCounterAdd = generateCounterOffersFromVault({
      targetSlots: [{ unit: unit10000, qty: 1 }],
      myVaultItems: [
        { id: "s1", user_id: "u", unit_id: unit10500.id, quantity: 1, is_pinned: false },
      ],
      allUnits: pool,
      isSignedIn: true,
    });
    expect(resCounterAdd.fallback).toBeNull();
    expect(resCounterAdd.offers.length).toBeGreaterThan(0);
    expect(resCounterAdd.offers[0].suggestedAdd?.side).toBe("get");
    expect(resCounterAdd.offers[0].suggestedAdd?.amount).toBe(500);

    // 4. Offering slightly LESS (10,000) than Want (10,500) -> guest or empty vault still sees +500 add pitch!
    const resShortAdd = generateTargetedTradeOffers({
      giveSlots: [{ unit: unit10000, qty: 1 }],
      wantSlots: [{ unit: unit10500, qty: 1 }],
      myVaultItems: [],
      allUnits: pool,
      isSignedIn: false,
    });
    expect(resShortAdd.fallback).toBeNull();
    expect(
      resShortAdd.offers.some(
        (o) => o.suggestedAdd?.side === "give" && o.suggestedAdd.amount === 500
      )
    ).toBe(true);

    // 5. Large gap (Give 60,000 vs Want 30,000) -> suggests both +30,000 adds AND concrete unit adds
    const trello = REAL_PLUS_MARKET_UNITS.find((u) => u.id === "sim-s-60k")!;
    const bunny = REAL_PLUS_MARKET_UNITS.find((u) => u.id === "sim-s-30k")!;
    const resBigGap = generateTargetedTradeOffers({
      giveSlots: [{ unit: trello, qty: 1 }],
      wantSlots: [{ unit: bunny, qty: 1 }],
      myVaultItems: [
        { id: "b1", user_id: "u", unit_id: trello.id, quantity: 1, is_pinned: false },
      ],
      allUnits: pool,
      isSignedIn: true,
    });
    expect(
      resBigGap.offers.some(
        (o) => o.suggestedAdd?.side === "get" && o.suggestedAdd.amount === 30000
      )
    ).toBe(true);
    expect(resBigGap.offers.some((o) => !o.suggestedAdd && o.get.length >= 2)).toBe(true);
  });

  it("handles 200 randomized gap-mismatch dilemmas (Want < Give and Give < Want) cleanly", () => {
    const rng = createRng(77112233);
    const highPool = TRADABLE_UNITS.filter(
      (u) => getUnitConservativeValue(u) >= 4000
    );
    let offersWithAdds = 0;

    for (let i = 0; i < 200; i++) {
      const give = pickRandom(highPool, rng);
      const giveVal = getUnitConservativeValue(give);
      // Force Want to be 500..40% cheaper than Give
      const candidates = TRADABLE_UNITS.filter((u) => {
        if (u.id === give.id) return false;
        const v = getUnitConservativeValue(u);
        return v >= giveVal * 0.55 && v <= giveVal - 50;
      });
      if (candidates.length === 0) continue;
      const want = pickRandom(candidates, rng);
      const res = generateTargetedTradeOffers({
        giveSlots: [{ unit: give, qty: 1 }],
        wantSlots: [{ unit: want, qty: 1 }],
        myVaultItems: [
          { id: `g-${i}`, user_id: "sim", unit_id: give.id, quantity: 1, is_pinned: false },
        ],
        allUnits: REAL_PLUS_MARKET_UNITS,
        isSignedIn: true,
      });

      expect(res.offers.length).toBeGreaterThan(0);
      for (const o of res.offers) {
        if (o.suggestedAdd) offersWithAdds++;
        const errs = auditOfferInvariants(o, {
          mode: "self",
          wishlistIds: new Set([want.id]),
        });
        expect(errs).toEqual([]);
      }
    }

    expect(offersWithAdds).toBeGreaterThan(100);
  });

  it("handles whale 150-unit vaults in under 20ms", () => {
    const rng = createRng(424242);
    const whaleItems: InventoryItem[] = TRADABLE_UNITS.slice(0, 150).map(
      (u, idx) => ({
        id: `w-${idx}`,
        user_id: "whale",
        unit_id: u.id,
        quantity: 1 + (idx % 3),
        is_pinned: idx % 7 === 0,
      })
    );
    const target = [
      { unit: pickRandom(TRADABLE_UNITS.slice(0, 15), rng), qty: 1 },
    ];
    const t0 = performance.now();
    const res = generateCounterOffersFromVault({
      targetSlots: target,
      myVaultItems: whaleItems,
      allUnits: REAL_PLUS_MARKET_UNITS,
      isSignedIn: true,
    });
    const elapsed = performance.now() - t0;
    expect(elapsed).toBeLessThan(20);
    expect(res.offers.length).toBeGreaterThan(0);
  });
});
