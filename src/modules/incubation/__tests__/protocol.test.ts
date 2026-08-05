import { describe, expect, it } from "vitest";
import {
  FORBIDDEN_DURING_INCUBATION,
  PERMITTED_DURING_INCUBATION,
  blockedNow,
  effectivePosture,
  evaluateExitReadiness,
  evaluateProposedWork,
  permittedNow,
} from "../protocol";
import { INCUBATION_STATE } from "../state";
import type { IncubationState } from "../types";

const operations: IncubationState = {
  posture: "operations",
  declaredAt: "2026-01-01",
  activeTriggers: [],
  exitCriteria: INCUBATION_STATE.exitCriteria.map((c) => ({ ...c, satisfied: true })),
};

const incubating: IncubationState = {
  posture: "operations", // deliberately stale — triggers must override it
  declaredAt: "2026-01-01",
  activeTriggers: [{ id: "naming_collision", note: "two meanings of steward" }],
  exitCriteria: operations.exitCriteria,
};

describe("incubation posture", () => {
  it("an active trigger overrides a stale operations declaration", () => {
    expect(effectivePosture(incubating)).toBe("incubation");
  });

  it("operations with no triggers stays operations", () => {
    expect(effectivePosture(operations)).toBe("operations");
  });

  it("the shipped declaration is currently in incubation", () => {
    expect(effectivePosture(INCUBATION_STATE)).toBe("incubation");
  });
});

describe("evaluateProposedWork", () => {
  it("permits every compression verb during incubation", () => {
    for (const kind of PERMITTED_DURING_INCUBATION) {
      const v = evaluateProposedWork({ kind }, incubating);
      expect(v.allowed, kind).toBe(true);
      expect(v.requiresOverride, kind).toBe(false);
    }
  });

  it("blocks every expansion verb during incubation", () => {
    for (const kind of FORBIDDEN_DURING_INCUBATION) {
      const v = evaluateProposedWork({ kind }, incubating);
      expect(v.allowed, kind).toBe(false);
      expect(v.requiresOverride, kind).toBe(true);
      expect(v.reason).toContain("naming collisions");
    }
  });

  it("fails closed on an unrecognised work kind", () => {
    const v = evaluateProposedWork({ kind: "vibe_refactor" }, incubating);
    expect(v.allowed).toBe(false);
    expect(v.reason).toContain("fails closed");
  });

  it("an explicit human override allows blocked work and says so", () => {
    const v = evaluateProposedWork({ kind: "new_table", override: true }, incubating);
    expect(v.allowed).toBe(true);
    expect(v.requiresOverride).toBe(true);
    expect(v.reason).toContain("override");
  });

  it("allows everything in operations without an override", () => {
    for (const kind of [...PERMITTED_DURING_INCUBATION, ...FORBIDDEN_DURING_INCUBATION]) {
      const v = evaluateProposedWork({ kind }, operations);
      expect(v.allowed, kind).toBe(true);
      expect(v.requiresOverride, kind).toBe(false);
    }
  });

  it("reports fired triggers on every verdict", () => {
    expect(evaluateProposedWork({ kind: "observe" }, incubating).firedTriggers).toEqual([
      "naming_collision",
    ]);
  });
});

describe("exit readiness", () => {
  it("is not ready while a trigger is active, even with all criteria satisfied", () => {
    expect(evaluateExitReadiness(incubating).ready).toBe(false);
  });

  it("is ready when no trigger fires and every criterion is satisfied", () => {
    const r = evaluateExitReadiness(operations);
    expect(r.ready).toBe(true);
    expect(r.outstanding).toHaveLength(0);
  });

  it("every declared criterion carries evidence either way", () => {
    for (const c of INCUBATION_STATE.exitCriteria) {
      expect(c.evidence.length, c.id).toBeGreaterThan(20);
    }
  });

  it("the shipped declaration is not ready to exit", () => {
    expect(evaluateExitReadiness(INCUBATION_STATE).ready).toBe(false);
  });
});

describe("permitted / blocked surfaces", () => {
  it("blocks nothing in operations", () => {
    expect(blockedNow(operations)).toHaveLength(0);
    expect(permittedNow(operations).length).toBeGreaterThan(PERMITTED_DURING_INCUBATION.length);
  });

  it("blocks all expansion in incubation", () => {
    expect(blockedNow(incubating)).toEqual([...FORBIDDEN_DURING_INCUBATION]);
  });
});
