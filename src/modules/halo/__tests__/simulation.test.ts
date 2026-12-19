import { describe, expect, it } from "vitest";
import { growthBudget, isOperationAuthorised, isTransitionPermitted, simulate } from "../simulation";

describe("CAT hard barrier", () => {
  it("never moves between quarantine clusters", () => {
    expect(isTransitionPermitted("A1", "A2")).toBe(false);
    expect(isTransitionPermitted("A2", "origin")).toBe(false);
    const r = simulate({ trajectories: 10_000, steps: 30, drift: 0.35, seed: 42 });
    expect(r.crossCluster).toBe(0);
    expect(r.proposals).toBe(300_000);
  });
  it("is repeatable for the same seed", () => {
    const opts = { trajectories: 500, steps: 30, drift: 0.35, seed: 7 };
    expect(simulate(opts)).toEqual(simulate(opts));
  });
});

describe("growth budget", () => {
  it("shrinks with drift and stays within g_max", () => {
    const base = { gMax: 1, quality: 0.95, repeatability: 0.9, clusterPressure: 0, alpha: 1, beta: 1 };
    expect(growthBudget({ ...base, drift: 0.5 })).toBeLessThan(growthBudget({ ...base, drift: 0 }));
    expect(growthBudget({ ...base, quality: 5, repeatability: 5, drift: 0 })).toBeLessThanOrEqual(1);
  });
});

describe("JAZZA capacity is not authority", () => {
  it("refuses full potential without witness", () => {
    expect(isOperationAuthorised({ potential: 1, eligible: true, requirementsMet: true, witnessed: false })).toBe(false);
    expect(isOperationAuthorised({ potential: 0.6, eligible: true, requirementsMet: true, witnessed: true })).toBe(true);
  });
});
