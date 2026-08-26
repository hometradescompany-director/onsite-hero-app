import { describe, expect, it } from "vitest";
import { assessmentContradictsProtectedLoss } from "../core/integrity";
import { plan } from "../core/planner";
import { BALANCED_POLICY, MANUAL_POLICY, STRICT_POLICY, policyForMode } from "../core/policy";
import { customAspectFrame, GENERIC_FRAMES } from "../adapters/presets/generic-frames";
import { CENTRED_SUBJECT_FIXTURE, TWO_SUBJECT_FIXTURE } from "../conformance/fixtures";

const VERTICAL = customAspectFrame("t_vertical", 9, 16);

describe("CropZero integrity evaluator", () => {
  it("maps modes to policies without cross-contamination", () => {
    expect(policyForMode("STRICT")).toEqual(STRICT_POLICY);
    expect(policyForMode("BALANCED")).toEqual(BALANCED_POLICY);
    expect(policyForMode("MANUAL")).toEqual(MANUAL_POLICY);
  });

  it("always explains a non-SAFE outcome", () => {
    for (const target of GENERIC_FRAMES) {
      for (const fixture of [CENTRED_SUBJECT_FIXTURE, TWO_SUBJECT_FIXTURE]) {
        const result = plan({ source: fixture.source, preservationMap: fixture.preservationMap, target });
        if (result.integrity.status !== "SAFE") expect(result.integrity.reasons.length).toBeGreaterThan(0);
        expect(result.integrity.factors.length).toBeGreaterThan(0);
      }
    }
  });

  it("never reports a safe status while losing protected content", () => {
    for (const target of GENERIC_FRAMES) {
      for (const fixture of [CENTRED_SUBJECT_FIXTURE, TWO_SUBJECT_FIXTURE]) {
        const result = plan({ source: fixture.source, preservationMap: fixture.preservationMap, target });
        expect(assessmentContradictsProtectedLoss(result.integrity, fixture.preservationMap, result.sourceRect)).toBe(false);
      }
    }
  });

  it("bounds the explainable score", () => {
    const result = plan({ source: TWO_SUBJECT_FIXTURE.source, preservationMap: TWO_SUBJECT_FIXTURE.preservationMap, target: VERTICAL });
    expect(result.integrity.score).toBeGreaterThanOrEqual(0);
    expect(result.integrity.score).toBeLessThanOrEqual(1);
    for (const factor of result.integrity.factors) {
      expect(factor.value).toBeGreaterThanOrEqual(0);
      expect(factor.value).toBeLessThanOrEqual(1);
    }
  });

  it("records the mode that produced the assessment", () => {
    const result = plan({
      source: CENTRED_SUBJECT_FIXTURE.source,
      preservationMap: CENTRED_SUBJECT_FIXTURE.preservationMap,
      target: VERTICAL,
      policy: BALANCED_POLICY,
    });
    expect(result.integrity.mode).toBe("BALANCED");
  });

  it("is stricter under STRICT than under BALANCED for the same hard case", () => {
    const base = { source: TWO_SUBJECT_FIXTURE.source, preservationMap: TWO_SUBJECT_FIXTURE.preservationMap, target: VERTICAL };
    const rank = { SAFE: 0, SAFE_WITH_REFRAME: 1, PADDED: 2, NEEDS_REVIEW: 3, REJECTED: 4 } as const;
    const strict = plan({ ...base, policy: STRICT_POLICY });
    const balanced = plan({ ...base, policy: BALANCED_POLICY });
    expect(rank[strict.integrity.status]).toBeGreaterThanOrEqual(rank[balanced.integrity.status]);
  });

  it("MANUAL refuses to auto-approve anything requiring synthetic pixels", () => {
    const manual = plan({
      source: TWO_SUBJECT_FIXTURE.source,
      preservationMap: TWO_SUBJECT_FIXTURE.preservationMap,
      target: VERTICAL,
      policy: MANUAL_POLICY,
    });
    expect(["SAFE", "SAFE_WITH_REFRAME", "NEEDS_REVIEW", "REJECTED"]).toContain(manual.integrity.status);
    expect(manual.strategy).not.toBe("CANVAS_EXTENSION");
  });
});
