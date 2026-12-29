import { describe, it, expect } from "vitest";
import { GRID_STATUS_CFG } from "../../data/config";

describe("design foundation tokens", () => {
  it("provides accessible tone and toneLight colors for every unit status", () => {
    const entries = Object.entries(GRID_STATUS_CFG);
    expect(entries.length).toBeGreaterThanOrEqual(14);
    for (const [slug, cfg] of entries) {
      expect(cfg.label.trim().length, `${slug} label`).toBeGreaterThan(0);
      expect(cfg.tip.trim().length, `${slug} tip`).toBeGreaterThan(0);
      expect(cfg.tone, `${slug} tone`).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(cfg.toneLight, `${slug} toneLight`).toMatch(/^#[0-9a-fA-F]{6}$/);
    }
  });
});
