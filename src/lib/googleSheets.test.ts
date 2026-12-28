import { describe, expect, it } from "vitest";

import { toA1Range } from "../../_lib/googleSheets.js";

describe("toA1Range", () => {
  it("quotes sheet names containing spaces", () => {
    expect(toA1Range("S Tier", "A:I"))
      .toBe("'S Tier'!A:I");

    expect(toA1Range("Extra Notices", "A:B"))
      .toBe("'Extra Notices'!A:B");
  });

  it("preserves intentional leading whitespace", () => {
    expect(toA1Range(" A Tier", "A:I"))
      .toBe("' A Tier'!A:I");
  });

  it("preserves intentional trailing whitespace", () => {
    expect(toA1Range("S Tier ", "A:I"))
      .toBe("'S Tier '!A:I");
  });

  it("escapes apostrophes in sheet names", () => {
    expect(toA1Range("O'Brien", "A1:B2"))
      .toBe("'O''Brien'!A1:B2");
  });

  it("quotes sheet names without spaces", () => {
    expect(toA1Range("Home", "A:K"))
      .toBe("'Home'!A:K");
  });

  it("trims whitespace from the cell range", () => {
    expect(toA1Range("S Tier", " A:I "))
      .toBe("'S Tier'!A:I");
  });

  it("rejects empty sheet names", () => {
    expect(() => toA1Range("", "A:I"))
      .toThrow("Google Sheets sheet name cannot be empty.");
  });

  it("rejects whitespace-only sheet names", () => {
    expect(() => toA1Range("   ", "A:I"))
      .toThrow("Google Sheets sheet name cannot be empty.");
  });

  it("rejects empty ranges", () => {
    expect(() => toA1Range("S Tier", ""))
      .toThrow("Google Sheets A1 range cannot be empty.");
  });
});