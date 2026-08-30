import { describe, expect, it } from "vitest";
import {
  buildTokenEstimate,
  fingerprintCells,
  FINGERPRINT_GRID,
  FINGERPRINT_PALETTE_SIZE,
  TOKEN_ESTIMATE_MODELS,
  type TokenEstimateInput,
} from "../token-estimate";
import { DEFAULT_BUDGET_SETTINGS } from "../types";

const base: TokenEstimateInput = {
  model: "gemini-2.5-flash",
  text: "Estimate this prompt.",
  maxOutputTokens: 1024,
  calls: 1,
  spentTodayAud: 0,
  spentThisMonthAud: 0,
  settings: DEFAULT_BUDGET_SETTINGS,
};

describe("buildTokenEstimate", () => {
  it("is deterministic for identical input", () => {
    const a = buildTokenEstimate(base);
    const b = buildTokenEstimate({ ...base });
    expect(a.digest).toBe(b.digest);
    expect(a.fingerprintCells).toEqual(b.fingerprintCells);
    expect(a.totalAud).toBe(b.totalAud);
  });

  it("changes digest when model, text, max output or calls change", () => {
    const d = buildTokenEstimate(base).digest;
    expect(buildTokenEstimate({ ...base, model: "gemini-2.5-pro" }).digest).not.toBe(d);
    expect(buildTokenEstimate({ ...base, text: "other" }).digest).not.toBe(d);
    expect(buildTokenEstimate({ ...base, maxOutputTokens: 2048 }).digest).not.toBe(d);
    expect(buildTokenEstimate({ ...base, calls: 2 }).digest).not.toBe(d);
  });

  it("produces a full palette-bounded grid", () => {
    const cells = buildTokenEstimate(base).fingerprintCells;
    expect(cells).toHaveLength(FINGERPRINT_GRID * FINGERPRINT_GRID);
    for (const cell of cells) {
      expect(cell).toBeGreaterThanOrEqual(0);
      expect(cell).toBeLessThan(FINGERPRINT_PALETTE_SIZE);
    }
    expect(fingerprintCells("abc")).toHaveLength(FINGERPRINT_GRID * FINGERPRINT_GRID);
  });

  it("scales total cost by call count and allows small spends", () => {
    const one = buildTokenEstimate(base);
    const five = buildTokenEstimate({ ...base, calls: 5 });
    expect(five.totalAud).toBeCloseTo(one.perCallAud * 5, 8);
    expect(one.verdict).toBe("allow");
  });

  it("requires approval at the human approval threshold", () => {
    const settings = { ...DEFAULT_BUDGET_SETTINGS, human_approval_threshold_aud: 0.0001 };
    const r = buildTokenEstimate({ ...base, settings });
    expect(r.verdict).toBe("require_approval");
  });

  it("denies when the daily remaining budget is exhausted", () => {
    const r = buildTokenEstimate({
      ...base,
      spentTodayAud: DEFAULT_BUDGET_SETTINGS.daily_budget_aud,
    });
    expect(r.verdict).toBe("deny");
    expect(r.remainingTodayAud).toBe(0);
  });

  it("denies above the per-request Vertex ceiling", () => {
    const settings = { ...DEFAULT_BUDGET_SETTINGS, vertex_per_request_ceiling_aud: 0 };
    expect(buildTokenEstimate({ ...base, calls: 1000, settings }).verdict).toBe("deny");
  });

  it("denies while emergency disable is on", () => {
    const settings = { ...DEFAULT_BUDGET_SETTINGS, emergency_disable: true };
    expect(buildTokenEstimate({ ...base, settings }).verdict).toBe("deny");
  });

  it("flags unlisted models and applies the conservative fallback rate", () => {
    const known = buildTokenEstimate(base);
    const unknown = buildTokenEstimate({ ...base, model: "not-a-real-model" });
    expect(TOKEN_ESTIMATE_MODELS).toContain("gemini-2.5-flash");
    expect(unknown.knownModel).toBe(false);
    expect(unknown.perCallAud).toBeGreaterThan(known.perCallAud);
  });

  it("normalises invalid call and output counts", () => {
    const r = buildTokenEstimate({ ...base, calls: 0, maxOutputTokens: -50 });
    expect(r.calls).toBe(1);
    expect(r.outputTokens).toBe(0);
  });
});
