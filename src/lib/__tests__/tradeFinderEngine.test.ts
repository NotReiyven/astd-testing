import { describe, it, expect } from "vitest";
import { MasterUnit } from "../../types";
import { InventoryItem } from "../../store/useInventoryStore";
import {
  generateSelfVaultOffers,
  generateCounterOffersFromVault,
  formatOfferForClipboard,
} from "../tradeFinderEngine";

const makeUnit = (
  id: string,
  name: string,
  value: number | "owner",
  opts: Partial<MasterUnit> = {}
): MasterUnit => ({
  id,
  name,
  subtitle: opts.subtitle || name,
  value,
  rarity: opts.rarity ?? 12,
  liquidity: opts.liquidity ?? "Average",
  status: opts.status ?? "stable",
  tier: opts.tier ?? "A",
  ...opts,
});

const makeInvItem = (
  unit_id: string,
  quantity = 1,
  is_pinned = false
): InventoryItem => ({
  id: `inv-${unit_id}`,
  user_id: "user-b",
  unit_id,
  quantity,
  is_pinned,
});

const SAMPLE_UNITS: MasterUnit[] = [
  makeUnit("u-alpha", "Alpha King", 20000, { tier: "S", liquidity: "High" }),
  makeUnit("u-beta", "Beta Blade", 18000, { tier: "S", liquidity: "High" }),
  makeUnit("u-gamma", "Gamma Nova", 10000, { tier: "A", liquidity: "High" }),
  makeUnit("u-delta", "Delta Fang", 9500, { tier: "A", liquidity: "Average" }),
  makeUnit("u-epsilon", "Epsilon Core", 5000, { tier: "A", liquidity: "High" }),
  makeUnit("u-zeta", "Zeta Spark", 5000, { tier: "A", liquidity: "Average" }),
  makeUnit("u-eta", "Eta Wind", 3500, { tier: "B", liquidity: "High" }),
  makeUnit("u-theta", "Theta Frost", 1500, { tier: "B", liquidity: "Average" }),
  makeUnit("u-drop", "Dropping Trap", 10000, {
    tier: "A",
    liquidity: "Low",
    status: "dropping",
  }),
  makeUnit("u-oc", "Mythic Crown", "owner", {
    tier: "S",
    valueDisplay: "Owner's Choice",
  }),
];

describe("tradeFinderEngine - generateSelfVaultOffers", () => {
  it("generates upgrades, swaps, splits, multiples, and prioritizes wishlist hits", () => {
    const gamma = SAMPLE_UNITS.find((u) => u.id === "u-gamma")!;
    const epsilon = SAMPLE_UNITS.find((u) => u.id === "u-epsilon")!;
    const eta = SAMPLE_UNITS.find((u) => u.id === "u-eta")!;
    const result = generateSelfVaultOffers({
      offerSlots: [
        { unit: gamma, qty: 1 }, // 10,000
        { unit: epsilon, qty: 1 }, // 5,000
        { unit: eta, qty: 1 }, // 3,500 => 18,500 total
      ],
      allUnits: SAMPLE_UNITS,
      wishlistIds: new Set(["u-beta"]), // 18,000 (slight 2.8% overpay to upgrade into wishlist lead)
      hideDropping: true,
    });

    expect(result.fallback).toBeNull();
    expect(result.offers.length).toBeGreaterThan(0);
    // Wishlist hit for Beta (18k vs 18.5k is a clean wishlist upgrade)
    expect(result.offers.some((o) => o.archetype === "wishlist")).toBe(true);
    // Dropping unit must be excluded when hideDropping=true
    expect(
      result.offers.every((o) =>
        o.get.every((s) => s.unit.id !== "u-drop")
      )
    ).toBe(true);
  });

  it("handles Owner's Choice-only self offer cleanly", () => {
    const oc = SAMPLE_UNITS.find((u) => u.id === "u-oc")!;
    const result = generateSelfVaultOffers({
      offerSlots: [{ unit: oc, qty: 1 }],
      allUnits: SAMPLE_UNITS,
    });

    expect(result.offers).toHaveLength(0);
    expect(result.fallback?.code).toBe("owner_choice");
  });
});

describe("tradeFinderEngine - generateCounterOffersFromVault", () => {
  const targetBeta = [{ unit: SAMPLE_UNITS[1], qty: 1 }]; // 18,000

  it("returns guest fallback when user is not signed in", () => {
    const res = generateCounterOffersFromVault({
      targetSlots: targetBeta,
      myVaultItems: [],
      allUnits: SAMPLE_UNITS,
      isSignedIn: false,
    });
    expect(res.fallback?.code).toBe("guest");
    expect(res.offers).toHaveLength(0);
  });

  it("returns empty_vault fallback when user has no vault units", () => {
    const res = generateCounterOffersFromVault({
      targetSlots: targetBeta,
      myVaultItems: [],
      allUnits: SAMPLE_UNITS,
      isSignedIn: true,
    });
    expect(res.fallback?.code).toBe("empty_vault");
  });

  it("returns all_locked fallback when every vault unit is pinned", () => {
    const res = generateCounterOffersFromVault({
      targetSlots: targetBeta,
      myVaultItems: [makeInvItem("u-alpha", 1, true)],
      allUnits: SAMPLE_UNITS,
      isSignedIn: true,
    });
    expect(res.fallback?.code).toBe("all_locked");
    expect(res.fallback?.lockedTotal).toBe(20000);
  });

  it("returns insufficient_value fallback with exact shortfall", () => {
    const res = generateCounterOffersFromVault({
      targetSlots: targetBeta, // 18,000
      myVaultItems: [
        makeInvItem("u-epsilon", 1, false), // 5,000
        makeInvItem("u-eta", 1, false), // 3,500
      ],
      allUnits: SAMPLE_UNITS,
      isSignedIn: true,
    });
    expect(res.fallback?.code).toBe("insufficient_value");
    expect(res.fallback?.unlockedTotal).toBe(8500);
    expect(res.fallback?.shortfall).toBe(9500);
  });

  it("returns oversized_units fallback when smallest unlocked unit is far above target", () => {
    const targetSmall = [{ unit: SAMPLE_UNITS[7], qty: 1 }]; // Theta 1,500
    const res = generateCounterOffersFromVault({
      targetSlots: targetSmall,
      myVaultItems: [makeInvItem("u-alpha", 1, false)], // 20,000
      allUnits: SAMPLE_UNITS,
      isSignedIn: true,
    });
    expect(res.fallback?.code).toBe("oversized_units");
    expect(res.fallback?.smallestUnitValue).toBe(20000);
    expect(res.closestOffer).not.toBeNull();
  });

  it("returns owner_choice fallback alongside starter pitch offers for O/C target", () => {
    const ocTarget = [{ unit: SAMPLE_UNITS[9], qty: 1 }];
    const res = generateCounterOffersFromVault({
      targetSlots: ocTarget,
      myVaultItems: [
        makeInvItem("u-alpha", 1, false),
        makeInvItem("u-gamma", 1, false),
      ],
      allUnits: SAMPLE_UNITS,
      isSignedIn: true,
    });
    expect(res.fallback?.code).toBe("owner_choice");
    expect(res.offers.length).toBeGreaterThan(0);
  });

  it("builds valid counter-offers strictly respecting owned quantities and skipping locked units", () => {
    const res = generateCounterOffersFromVault({
      targetSlots: targetBeta, // 18,000
      myVaultItems: [
        makeInvItem("u-alpha", 1, true), // locked - MUST NOT APPEAR
        makeInvItem("u-gamma", 1, false), // 10,000 (only 1 owned)
        makeInvItem("u-epsilon", 2, false), // 5,000 x2 = 10,000
        makeInvItem("u-eta", 1, false), // 3,500
        makeInvItem("u-theta", 2, false), // 1,500 x2 = 3,000
      ],
      allUnits: SAMPLE_UNITS,
      isSignedIn: true,
    });

    expect(res.fallback).toBeNull();
    expect(res.offers.length).toBeGreaterThan(0);

    const ownedMap = new Map([
      ["u-gamma", 1],
      ["u-epsilon", 2],
      ["u-eta", 1],
      ["u-theta", 2],
    ]);

    for (const offer of res.offers) {
      expect(offer.give.length).toBeGreaterThan(0);
      expect(offer.give.length).toBeLessThanOrEqual(5);
      for (const slot of offer.give) {
        expect(slot.unit.id).not.toBe("u-alpha"); // locked excluded
        expect(slot.qty).toBeLessThanOrEqual(ownedMap.get(slot.unit.id) || 0);
      }
      // Realistic total near 18,000
      expect(offer.giveTotal).toBeGreaterThanOrEqual(18000 * 0.82);
      expect(offer.giveTotal).toBeLessThanOrEqual(18000 * 1.24);
    }

    const formatted = formatOfferForClipboard(res.offers[0], "TraderA");
    expect(formatted).toContain("@TraderA");
    expect(formatted).toContain("Beta Blade");
  });
});
