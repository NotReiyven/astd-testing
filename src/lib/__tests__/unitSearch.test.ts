import { describe, expect, it } from "vitest";
import { ALL_UNITS } from "../../data/units";
import { filterAndRankUnits, matchesUnitSearch } from "../unitSearch";

describe("unitSearch", () => {
  it("finds units by anime series name and abbreviations", () => {
    const jjkMatches = filterAndRankUnits(ALL_UNITS, "jujutsu kaisen");
    expect(jjkMatches.some((u) => u.id === "galaxy-girl")).toBe(true);
    expect(jjkMatches.some((u) => u.id === "tuca-donka")).toBe(true);

    const bleachMatches = filterAndRankUnits(ALL_UNITS, "bleach");
    expect(bleachMatches.some((u) => u.id === "dark-wing-gold")).toBe(true);
    expect(bleachMatches.some((u) => u.id === "harrison-resurrection")).toBe(true);

    const opMatches = filterAndRankUnits(ALL_UNITS, "one piece");
    expect(opMatches.some((u) => u.id === "club-beast")).toBe(true);
    expect(opMatches.some((u) => u.id === "spade-dark")).toBe(true);
  });

  it("handles minor spelling mistakes and adjacent transpositions", () => {
    const frierenUnit = ALL_UNITS.find((u) => u.id === "slayer-mage")!;
    expect(matchesUnitSearch(frierenUnit, "frieran")).toBe(true);
    expect(matchesUnitSearch(frierenUnit, "frierne")).toBe(true);

    const ulqUnit = ALL_UNITS.find((u) => u.id === "dark-wing-gold")!;
    expect(matchesUnitSearch(ulqUnit, "ulquiora")).toBe(true);

    const tojiUnit = ALL_UNITS.find((u) => u.id === "sorcerer-killer")!;
    expect(matchesUnitSearch(tojiUnit, "fushigro")).toBe(true);

    const todorokiUnit = ALL_UNITS.find((u) => u.id === "rodoroki-winter")!;
    expect(matchesUnitSearch(todorokiUnit, "todorki")).toBe(true);
  });

  it("supports multi-token anime + character queries", () => {
    const matches = filterAndRankUnits(ALL_UNITS, "naruto hashirma");
    expect(matches.some((u) => u.id === "first-wood-bender")).toBe(true);
  });

  it("does not return unrelated noise for empty or short typo queries", () => {
    expect(filterAndRankUnits(ALL_UNITS, "").length).toBe(ALL_UNITS.length);
    expect(filterAndRankUnits(ALL_UNITS, "zx")).toEqual([]);
  });
});
