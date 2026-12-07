import { describe, expect, it } from "vitest";
import type { MasterUnit, TradeCard } from "../../../types";
import { avgStat, getTradeForecastBreakdown } from "./summaryUtils";

function makeUnit(
  id: string,
  value: number,
  rarity: number,
  overrides: Partial<MasterUnit> = {}
): MasterUnit {
  return {
    id,
    name: id,
    subtitle: "",
    value,
    rarity,
    liquidity: "Average",
    status: "stable",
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

describe("avgStat", () => {
  it("returns a dash for an empty side", () => {
    expect(avgStat([], "rarity", [])).toBe("-");
  });

  it("returns the stat value for a single unit", () => {
    const unit = makeUnit("unit-a", 100, 6);

    expect(avgStat([makeCard(unit)], "rarity", [unit])).toBe("6.0");
  });

  it("calculates a value-and-quantity-weighted average", () => {
    const lowerValue = makeUnit("unit-a", 100, 2);
    const higherValue = makeUnit("unit-b", 300, 4);
    const items = [makeCard(lowerValue, 1), makeCard(higherValue, 2)];

    // (2 * 100 * 1 + 4 * 300 * 2) / (100 * 1 + 300 * 2) = 3.714...
    expect(avgStat(items, "rarity", [lowerValue, higherValue])).toBe("3.7");
  });

  it("ignores entries with non-positive or non-finite weights", () => {
    const valid = makeUnit("valid", 100, 7);
    const zeroQuantity = makeUnit("zero", 500, 99);
    const invalidStat = makeUnit("invalid-stat", 100, Number.NaN);

    const items = [
      makeCard(valid, 1),
      makeCard(zeroQuantity, 0),
      makeCard(invalidStat, 1),
    ];

    expect(avgStat(items, "rarity", [valid, zeroQuantity, invalidStat])).toBe("7.0");
  });

  it("returns a dash when no entries have a usable positive weight", () => {
    const unit = makeUnit("unit-a", 100, 5);

    expect(avgStat([makeCard(unit, 0)], "rarity", [unit])).toBe("-");
  });
});

describe("getTradeForecastBreakdown rarity weighting", () => {
  it("applies the rarity ratio to short- and long-term forecasts", () => {
    const giveUnit = makeUnit("give", 100, 5);
    const getUnit = makeUnit("get", 100, 10);

    const result = getTradeForecastBreakdown(
      [makeCard(giveUnit)],
      [makeCard(getUnit)],
      [giveUnit, getUnit]
    );

    expect(result.calculable).toBe(true);
    expect(result.rarityGive).toBe(5);
    expect(result.rarityGet).toBe(10);
    expect(result.stRarityMult).toBe(2);
    expect(result.ltRarityMult).toBe(2);
    expect(result.st).toBeCloseTo(10, 8);
    expect(result.lt).toBeCloseTo(25, 8);
  });
});
