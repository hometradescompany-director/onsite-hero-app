import { describe, expect, it } from "vitest";
import { buildCandidates, plan } from "../core/planner";
import { BALANCED_POLICY, MANUAL_POLICY, STRICT_POLICY } from "../core/policy";
import { retention } from "../core/geometry";
import { canonicalJson } from "../protocol/hash";
import { customAspectFrame, GENERIC_FRAMES } from "../adapters/presets/generic-frames";
import { CENTRED_SUBJECT_FIXTURE, TWO_SUBJECT_FIXTURE, makeMap, makeSource, region } from "../conformance/fixtures";

const SQUARE = customAspectFrame("t_square", 1, 1);
const VERTICAL = customAspectFrame("t_vertical", 9, 16);

describe("CropZero planner ladder", () => {
  it("chooses DIRECT_FIT when the aspect already matches", () => {
    const source = makeSource("czs_sq", 1200, 1200);
    const result = plan({ source, preservationMap: makeMap("czs_sq", []), target: SQUARE });
    expect(result.strategy).toBe("DIRECT_FIT");
    expect(result.integrity.status).toBe("SAFE");
    expect(result.sourceRect).toEqual({ x: 0, y: 0, w: 1, h: 1 });
  });

  it("prefers the least destructive candidate available", () => {
    const candidates = buildCandidates({
      source: CENTRED_SUBJECT_FIXTURE.source,
      preservationMap: CENTRED_SUBJECT_FIXTURE.preservationMap,
      target: SQUARE,
    });
    expect(candidates.length).toBeGreaterThan(1);
    const chosen = plan({
      source: CENTRED_SUBJECT_FIXTURE.source,
      preservationMap: CENTRED_SUBJECT_FIXTURE.preservationMap,
      target: SQUARE,
    });
    const chosenIndex = candidates.findIndex((c) => c.strategy === chosen.strategy);
    const acceptableEarlier = candidates
      .slice(0, chosenIndex)
      .filter((c) => c.integrity.status === "SAFE" || c.integrity.status === "SAFE_WITH_REFRAME");
    expect(acceptableEarlier).toHaveLength(0);
  });

  it("never silently clips a MUST_PRESERVE region under STRICT", () => {
    for (const target of GENERIC_FRAMES) {
      const result = plan({
        source: TWO_SUBJECT_FIXTURE.source,
        preservationMap: TWO_SUBJECT_FIXTURE.preservationMap,
        target,
        policy: STRICT_POLICY,
      });
      const worst = Math.min(
        ...TWO_SUBJECT_FIXTURE.preservationMap.regions
          .filter((r) => r.preservation === "MUST_PRESERVE")
          .map((r) => retention(r.rect, result.sourceRect)),
      );
      if (worst < STRICT_POLICY.mustPreserveRetention) {
        expect(["NEEDS_REVIEW", "REJECTED", "PADDED"]).toContain(result.integrity.status);
        expect(result.integrity.reasons.length).toBeGreaterThan(0);
      }
    }
  });

  it("escalates to canvas extension only when the policy permits it", () => {
    const strict = plan({
      source: TWO_SUBJECT_FIXTURE.source,
      preservationMap: TWO_SUBJECT_FIXTURE.preservationMap,
      target: VERTICAL,
      policy: { ...STRICT_POLICY, allowCanvasExtension: false },
    });
    expect(strict.strategy).not.toBe("CANVAS_EXTENSION");

    const permissive = plan({
      source: TWO_SUBJECT_FIXTURE.source,
      preservationMap: TWO_SUBJECT_FIXTURE.preservationMap,
      target: VERTICAL,
      policy: BALANCED_POLICY,
    });
    expect(permissive.consideredStrategies).toContain("CANVAS_EXTENSION");
  });

  it("is deterministic: identical inputs produce identical plans", () => {
    const args = {
      source: CENTRED_SUBJECT_FIXTURE.source,
      preservationMap: CENTRED_SUBJECT_FIXTURE.preservationMap,
      target: VERTICAL,
      policy: STRICT_POLICY,
    };
    expect(canonicalJson(plan(args))).toBe(canonicalJson(plan(args)));
    expect(plan(args).planId).toBe(plan(args).planId);
  });

  it("produces a different plan id when the policy changes", () => {
    const base = { source: CENTRED_SUBJECT_FIXTURE.source, preservationMap: CENTRED_SUBJECT_FIXTURE.preservationMap, target: VERTICAL };
    expect(plan({ ...base, policy: STRICT_POLICY }).planId).not.toBe(plan({ ...base, policy: MANUAL_POLICY }).planId);
  });

  it("treats an explicit human focal point as outranking detector geometry", () => {
    const source = makeSource("czs_focal", 3000, 1000);
    const regions = [region("subject", { x: 0.05, y: 0.2, w: 0.1, h: 0.5 }, "SHOULD_PRESERVE", "person", "detector")];
    const withFocal = plan({ source, preservationMap: makeMap("czs_focal", regions, { x: 0.1, y: 0.45 }), target: SQUARE });
    const withoutFocal = plan({ source, preservationMap: makeMap("czs_focal", regions), target: SQUARE });
    expect(withFocal.sourceRect.x).toBeLessThanOrEqual(withoutFocal.sourceRect.x + 1e-9);
  });

  it("never mutates its inputs", () => {
    const before = canonicalJson(CENTRED_SUBJECT_FIXTURE);
    plan({ source: CENTRED_SUBJECT_FIXTURE.source, preservationMap: CENTRED_SUBJECT_FIXTURE.preservationMap, target: VERTICAL });
    expect(canonicalJson(CENTRED_SUBJECT_FIXTURE)).toBe(before);
  });

  it("keeps every source rect inside the unit square", () => {
    for (const target of GENERIC_FRAMES) {
      const result = plan({ source: TWO_SUBJECT_FIXTURE.source, preservationMap: TWO_SUBJECT_FIXTURE.preservationMap, target });
      expect(result.sourceRect.x).toBeGreaterThanOrEqual(-1e-9);
      expect(result.sourceRect.y).toBeGreaterThanOrEqual(-1e-9);
      expect(result.sourceRect.x + result.sourceRect.w).toBeLessThanOrEqual(1 + 1e-9);
      expect(result.sourceRect.y + result.sourceRect.h).toBeLessThanOrEqual(1 + 1e-9);
    }
  });
});
