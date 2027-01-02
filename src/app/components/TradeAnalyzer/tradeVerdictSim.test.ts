import { describe, expect, it } from "vitest";
import type { MasterUnit, TradeCard, UnitStatus } from "../../../types";
import { evaluateTradeVerdict } from "./summaryUtils";

function makeUnit(
  id: string,
  value: number,
  overrides: Partial<MasterUnit> = {}
): MasterUnit {
  return {
    id,
    name: id,
    subtitle: "",
    value,
    rarity: 10,
    liquidity: "Average",
    status: "stable",
    obtainability: "UNOB",
    ...overrides,
  };
}

function makeCard(unit: MasterUnit, qty = 1): TradeCard {
  return {
    id: unit.id,
    name: unit.name,
    subtitle: unit.subtitle,
    value: typeof unit.value === "number" ? unit.value : 0,
    qty,
  };
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildRealisticMarketPool(): MasterUnit[] {
  const rng = mulberry32(424242);
  const tiers = [
    200, 500, 1000, 2000, 4500, 8500, 12000, 18000, 30000, 55000, 90000, 150000,
  ];
  const liqs: Array<"Low" | "Average" | "High"> = ["Low", "Average", "High"];
  const statuses: UnitStatus[] = [
    "stable",
    "stable",
    "stable",
    "rising",
    "dropping",
    "unstable",
    "lowballed",
    "highballed",
    "inflated",
    "deflated",
    "hyped",
    "collectible",
    "gatekept",
    "manipulated",
    "varies",
  ];
  const pool: MasterUnit[] = [];
  for (let i = 0; i < 120; i++) {
    const baseVal = tiers[Math.floor(rng() * tiers.length)];
    const jitter = Math.round(baseVal * (0.85 + rng() * 0.3) / 50) * 50;
    pool.push(
      makeUnit(`sim-unit-${i}`, Math.max(50, jitter), {
        rarity: 2 + Math.floor(rng() * 19),
        liquidity: liqs[Math.floor(rng() * liqs.length)],
        status: statuses[Math.floor(rng() * statuses.length)],
        obtainability: rng() < 0.72 ? "UNOB" : "OBT",
      })
    );
  }
  return pool;
}

describe("Trade Verdict Engine Dilemmas & Large-Scale Simulation", () => {
  it("evaluates the exact screenshot scenario (Challenger Flaming Tiger -> Zaruto) and explains liquidity + rarity", () => {
    const give = makeUnit("cft", 8500, {
      rarity: 14,
      liquidity: "Low",
      status: "stable",
    });
    const get = makeUnit("zaruto", 9000, {
      rarity: 11,
      liquidity: "Average",
      status: "stable",
    });

    const v = evaluateTradeVerdict([makeCard(give)], [makeCard(get)], [give, get]);
    expect(v).not.toBeNull();
    expect(v!.tone).toBe("win");
    expect(v!.notes.some((n) => n.text.toLowerCase().includes("liquidity"))).toBe(true);
    expect(v!.notes.some((n) => n.text.toLowerCase().includes("rarity"))).toBe(true);
  });

  it("handles unlisted (???) units safely instead of calling them Heavy Loss", () => {
    const priced = makeUnit("zaruto", 9000, { liquidity: "Average", rarity: 11 });
    const unlisted = makeUnit("crow-ballin", 0, {
      valueDisplay: "???",
      liquidity: "Low",
      rarity: 19,
    });

    const v = evaluateTradeVerdict(
      [makeCard(priced)],
      [makeCard(unlisted)],
      [priced, unlisted]
    );
    expect(v).not.toBeNull();
    expect(v!.label).toBe("Unlisted Value");
    expect(v!.tone).toBe("neutral");
  });

  it("never outputs misleading Avg -> Avg liquidity labels on mixed sides", () => {
    const low = makeUnit("low", 4500, { liquidity: "Low" });
    const avg1 = makeUnit("avg1", 5500, { liquidity: "Average" });
    const high = makeUnit("high", 4500, { liquidity: "High" });
    const avg2 = makeUnit("avg2", 5500, { liquidity: "Average" });
    const pool = [low, avg1, high, avg2];

    const v = evaluateTradeVerdict(
      [makeCard(low), makeCard(avg1)],
      [makeCard(high), makeCard(avg2)],
      pool
    );
    expect(v).not.toBeNull();
    expect(v!.notes.some((n) => n.text.includes("Avg → Avg"))).toBe(false);
    expect(v!.notes.some((n) => n.text.toLowerCase().includes("liquidity"))).toBe(true);
  });

  it("rewards equal-value liquidity upgrades and penalizes liquidity crashes", () => {
    const low = makeUnit("low", 10000, { liquidity: "Low", rarity: 10 });
    const high = makeUnit("high", 10000, { liquidity: "High", rarity: 10 });

    const up = evaluateTradeVerdict([makeCard(low)], [makeCard(high)], [low, high]);
    expect(up!.tone).toBe("win");
    expect(up!.notes.some((n) => n.tone === "positive" && n.text.includes("liquidity"))).toBe(true);

    const down = evaluateTradeVerdict([makeCard(high)], [makeCard(low)], [low, high]);
    expect(down!.tone).toBe("loss");
    expect(down!.notes.some((n) => n.tone === "negative" && n.text.includes("liquidity"))).toBe(true);
  });

  it("catches liquidity + dropping traps even when raw value looks slightly positive (+4%)", () => {
    const good = makeUnit("good", 10000, {
      liquidity: "High",
      rarity: 15,
      status: "rising",
    });
    const trap = makeUnit("trap", 10400, {
      liquidity: "Low",
      rarity: 8,
      status: "dropping",
    });

    const v = evaluateTradeVerdict([makeCard(good)], [makeCard(trap)], [good, trap]);
    expect(v!.tone).toBe("loss");
    expect(v!.notes.some((n) => n.text.includes("liquidity"))).toBe(true);
    expect(v!.notes.some((n) => n.text.includes("Dropping"))).toBe(true);
  });

  it("treats Highballed positively (value or above) and Lowballed negatively", () => {
    const stable = makeUnit("st", 10000, { status: "stable" });
    const hb = makeUnit("hb", 10200, { status: "highballed" });
    const lb = makeUnit("lb", 9800, { status: "lowballed" });

    const getHb = evaluateTradeVerdict([makeCard(stable)], [makeCard(hb)], [stable, hb]);
    expect(getHb!.tone).toBe("win");
    expect(getHb!.notes.some((n) => n.text.includes("Highballed"))).toBe(true);

    const getLb = evaluateTradeVerdict([makeCard(stable)], [makeCard(lb)], [stable, lb]);
    expect(getLb!.tone).toBe("loss");
    expect(getLb!.notes.some((n) => n.text.includes("Lowballed"))).toBe(true);
  });

  it("flags big downgrades (1 big -> 5 smalls with tiny +2% value) as a loss and rewards clean upgrades", () => {
    const big = makeUnit("big", 20000, { liquidity: "High", rarity: 16 });
    const smalls = [
      makeUnit("s1", 4100, { liquidity: "Low", rarity: 8 }),
      makeUnit("s2", 4100, { liquidity: "Low", rarity: 8 }),
      makeUnit("s3", 4100, { liquidity: "Average", rarity: 8 }),
      makeUnit("s4", 4100, { liquidity: "Low", rarity: 8 }),
      makeUnit("s5", 4000, { liquidity: "Low", rarity: 8 }),
    ];
    const pool = [big, ...smalls];

    const downgrade = evaluateTradeVerdict(
      [makeCard(big)],
      smalls.map((s) => makeCard(s)),
      pool
    );
    expect(downgrade!.tone).toBe("loss");

    const upgrade = evaluateTradeVerdict(
      smalls.map((s) => makeCard(s)),
      [makeCard(big)],
      pool
    );
    expect(upgrade!.tone).toBe("win");
  });

  it("warns when trading Unobtainable for Obtainable at equal value", () => {
    const unob = makeUnit("u1", 5000, { obtainability: "UNOB" });
    const obt = makeUnit("o1", 5000, { obtainability: "OBT" });

    const v = evaluateTradeVerdict([makeCard(unob)], [makeCard(obt)], [unob, obt]);
    expect(v!.notes.some((n) => n.text.includes("Unobtainable"))).toBe(true);
  });

  it("enforces hard guardrails and zero anomalies across 3,000 randomized market dilemmas", () => {
    const rng = mulberry32(20270102);
    const pool = buildRealisticMarketPool();
    const violations: string[] = [];

    for (let trial = 0; trial < 3000; trial++) {
      const giveCount = 1 + Math.floor(rng() * 5);
      const getCount = 1 + Math.floor(rng() * 5);

      const giveCards: TradeCard[] = [];
      const getCards: TradeCard[] = [];
      const usedGive = new Set<string>();
      const usedGet = new Set<string>();

      for (let i = 0; i < giveCount; i++) {
        const u = pool[Math.floor(rng() * pool.length)];
        if (usedGive.has(u.id)) continue;
        usedGive.add(u.id);
        giveCards.push(makeCard(u, 1 + Math.floor(rng() * 2)));
      }
      for (let i = 0; i < getCount; i++) {
        const u = pool[Math.floor(rng() * pool.length)];
        if (usedGet.has(u.id)) continue;
        usedGet.add(u.id);
        getCards.push(makeCard(u, 1 + Math.floor(rng() * 2)));
      }

      const v = evaluateTradeVerdict(giveCards, getCards, pool);
      if (!v) {
        violations.push(`trial ${trial}: returned null`);
        continue;
      }

      if (!Number.isFinite(v.effectivePct) || !Number.isFinite(v.rawPct)) {
        violations.push(`trial ${trial}: non-finite percentages`);
      }

      if (v.notes.length > 3) {
        violations.push(`trial ${trial}: too many notes (${v.notes.length})`);
      }

      if (
        v.rawValueLine.includes("\u2014") ||
        v.notes.some((n) => n.text.includes("\u2014"))
      ) {
        violations.push(`trial ${trial}: contains em dash`);
      }

      // Never print redundant same-label arrows like "Avg -> Avg"
      if (
        v.notes.some(
          (n) =>
            n.text.includes("Low → Low") ||
            n.text.includes("Avg → Avg") ||
            n.text.includes("High → High")
        )
      ) {
        violations.push(`trial ${trial}: redundant same-label liquidity arrow`);
      }

      // Guardrail 1: Huge raw value loss (-12% or worse) can NEVER be called a Win
      if (v.rawPct <= -12 && v.tone === "win") {
        violations.push(
          `trial ${trial}: rawPct=${v.rawPct.toFixed(1)}% wrongly labeled ${v.label}`
        );
      }

      // Guardrail 2: Severe raw value loss (-18% or worse) MUST be Loss
      if (v.rawPct <= -18 && v.tone !== "loss") {
        violations.push(
          `trial ${trial}: rawPct=${v.rawPct.toFixed(1)}% not labeled loss (${v.label})`
        );
      }

      // Guardrail 3: Huge raw value gain (+25% or better) MUST be Win
      if (v.rawPct >= 25 && v.tone !== "win") {
        violations.push(
          `trial ${trial}: rawPct=${v.rawPct.toFixed(1)}% not labeled win (${v.label})`
        );
      }

      // Guardrail 4: Low <-> High liquidity jump MUST be mentioned in notes
      if (
        (v.giveLiqLabel === "Low" && v.getLiqLabel === "High") ||
        (v.giveLiqLabel === "High" && v.getLiqLabel === "Low")
      ) {
        if (!v.notes.some((n) => n.text.toLowerCase().includes("liquidity"))) {
          violations.push(
            `trial ${trial}: Low<->High liquidity jump not mentioned in notes`
          );
        }
      }

      // Guardrail 5: Large rarity shift (>= 4 points) MUST be mentioned in notes
      if (
        Math.abs(v.getRarity - v.giveRarity) >= 4 &&
        !v.notes.some((n) => n.text.toLowerCase().includes("rarity"))
      ) {
        violations.push(
          `trial ${trial}: large rarity shift (${v.giveRarity.toFixed(1)} -> ${v.getRarity.toFixed(1)}) omitted from notes`
        );
      }

      // Guardrail 6: Notes must be unique
      const texts = v.notes.map((n) => n.text);
      if (new Set(texts).size !== texts.length) {
        violations.push(`trial ${trial}: duplicate notes`);
      }

      // Guardrail 7: Whenever the verdict differs from pure raw value, notes MUST explain why!
      const overriddenFromRaw =
        (v.tone === "win" && v.rawPct < 4.5) ||
        (v.tone === "loss" && v.rawPct > -4.5) ||
        (v.tone === "neutral" && Math.abs(v.rawPct) >= 6);
      if (overriddenFromRaw && v.notes.length === 0) {
        violations.push(
          `trial ${trial}: verdict (${v.label}) diverged from rawPct (${v.rawPct.toFixed(1)}%) with 0 explanatory notes`
        );
      }
    }

    expect(violations).toEqual([]);
  });
});
