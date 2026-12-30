import { describe, it, expect } from "vitest";
import {
  parseChangelogBlocks,
  classifyChangeLine,
} from "../changelogParser";
import type { MasterUnit } from "../../types";

const MOCK_UNITS: MasterUnit[] = [
  {
    id: "beardcutter",
    name: "Beardcutter",
    subtitle: "Goblin Slayer",
    value: 220000,
    rarity: 19,
    liquidity: "High",
    tier: "S",
    aliases: ["gob slayer", "goblin slayer"],
    status: "stable",
  },
  {
    id: "trello-lady-melonswag",
    name: "Trello Lady (Melonswag)",
    subtitle: "Shiny Xenovia Quarta",
    value: 60000,
    rarity: 19,
    liquidity: "High",
    tier: "New",
    aliases: ["shiny xenovia", "xenovia"],
    status: "varies",
  },
  {
    id: "trello-lady",
    name: "Trello Lady",
    subtitle: "Xenovia Quarta",
    value: 16000,
    rarity: 15,
    liquidity: "Average",
    tier: "New",
    aliases: ["xenovia"],
    status: "varies",
  },
  {
    id: "gold-dark-wing",
    name: "Gold Dark Wing",
    subtitle: "Gold Ulquiorra",
    value: 37000,
    rarity: 18,
    liquidity: "High",
    tier: "S",
    aliases: ["gold ulquiorra"],
    status: "gatekept",
  },
  {
    id: "light-rock-blaster-shiny",
    name: "Light Rock Blaster (Shiny)",
    subtitle: "Shiny Stella",
    value: 27000,
    rarity: 18,
    liquidity: "Average",
    tier: "S",
    aliases: ["shiny stella"],
    status: "stable",
  },
];

describe("changelogParser", () => {
  it("splits multiple updates, detects tier headers, and resolves misspelled units via subtitle", () => {
    const raw = [
      "Last Updated on: December 23, 2026",
      "ASTD Value List Update 12/23/26",
      "S Tier",
      "Breadcutter / Goblin Slayer",
      "Tags: Highballed -> Stable",
      "Trello Lady (Melonswag) / Shiny Xenovia Quarta",
      "Value: 50,000 -> 60,000",
      "Light Rock Blaster / Shiny Stella",
      "Tag: Gatekept -> Stable",
      "Liquidity High -> Average",
      "Last Updated on: December 10, 2026",
      "ASTD Value List Update 12/10/26",
      "S Tier",
      "Gold Dark Wing / Gold Ulquiorra",
      "Value: 34,000 -> 37,000",
    ];

    const blocks = parseChangelogBlocks(raw, MOCK_UNITS);
    expect(blocks).toHaveLength(2);

    expect(blocks[0].dateLabel).toBe("December 23, 2026");
    expect(blocks[0].title).toBe("ASTD Value List Update 12/23/26");
    expect(blocks[0].entries).toHaveLength(3);

    // Typo "Breadcutter" still resolves to Beardcutter via "Goblin Slayer" subtitle
    expect(blocks[0].entries[0].matchedUnit?.id).toBe("beardcutter");
    expect(blocks[0].entries[0].tierLabel).toBe("S Tier");
    expect(blocks[0].entries[0].notes).toEqual(["Tags: Highballed -> Stable"]);

    // Variant "Trello Lady (Melonswag)" resolves to shiny variant, not base Trello Lady
    expect(blocks[0].entries[1].matchedUnit?.id).toBe("trello-lady-melonswag");

    // Colonless detail line "Liquidity High -> Average" stays attached to the unit
    expect(blocks[0].entries[2].matchedUnit?.id).toBe("light-rock-blaster-shiny");
    expect(blocks[0].entries[2].notes).toEqual([
      "Tag: Gatekept -> Stable",
      "Liquidity High -> Average",
    ]);

    expect(blocks[1].entries).toHaveLength(1);
    expect(blocks[1].entries[0].matchedUnit?.id).toBe("gold-dark-wing");
  });

  it("keeps general prose lines intact instead of losing text", () => {
    const raw = [
      "Holiday Notice",
      "-------------------",
      "Values are paused for the holidays until January 2.",
    ];
    const blocks = parseChangelogBlocks(raw, MOCK_UNITS);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].entries[0].kind).toBe("note");
    expect(blocks[0].entries[0].matchedUnit).toBeNull();
    expect(blocks[0].entries[0].heading).toContain("January 2");
  });

  it("keeps underlined tier headers inside the same update block", () => {
    const raw = [
      "Last Updated on: December 23, 2026",
      "ASTD Value List Update 12/23/26",
      "S Tier",
      "-----",
      "Breadcutter / Goblin Slayer",
      "Tag: Highballed -> Stable",
      "A Tier",
      "-----",
      "Gold Dark Wing / Gold Ulquiorra",
      "Value: 34,000 -> 37,000",
    ];
    const blocks = parseChangelogBlocks(raw, MOCK_UNITS);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].title).toBe("ASTD Value List Update 12/23/26");
    expect(blocks[0].entries).toHaveLength(2);
    expect(blocks[0].entries[0].tierLabel).toBe("S Tier");
    expect(blocks[0].entries[1].tierLabel).toBe("A Tier");
  });

  it("classifies value, tag, and colonless liquidity change lines accurately", () => {
    const upVal = classifyChangeLine("Value: 26,000 -> 28,000");
    expect(upVal.kind).toBe("value");
    expect(upVal.direction).toBe("up");
    expect(upVal.before).toBe("26,000");
    expect(upVal.after).toBe("28,000");

    const downVal = classifyChangeLine("Value: 30,000 -> 25,000");
    expect(downVal.direction).toBe("down");

    const liq = classifyChangeLine("Liquidity High -> Average");
    expect(liq.kind).toBe("liquidity");
    expect(liq.direction).toBe("down");
    expect(liq.before).toBe("High");
    expect(liq.after).toBe("Average");

    const tag = classifyChangeLine("Tags: Highballed -> Stable");
    expect(tag.kind).toBe("tag");
    expect(tag.before).toBe("Highballed");
    expect(tag.after).toBe("Stable");
  });
});
