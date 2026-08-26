import { describe, expect, it } from "vitest";
import { planMany } from "../core/multi-target";
import { STRICT_POLICY } from "../core/policy";
import { CENTRED_SUBJECT_FIXTURE, TWO_SUBJECT_FIXTURE } from "../conformance/fixtures";
import { GENERIC_FRAMES } from "../adapters/presets/generic-frames";

describe("CropZero multi-target planning", () => {
  it("returns one plan per target, in order", () => {
    const preview = planMany({
      source: CENTRED_SUBJECT_FIXTURE.source,
      preservationMap: CENTRED_SUBJECT_FIXTURE.preservationMap,
      targets: GENERIC_FRAMES,
      policy: STRICT_POLICY,
    });
    expect(preview.plans).toHaveLength(GENERIC_FRAMES.length);
    preview.plans.forEach((p, i) => expect(p.targetId).toBe(GENERIC_FRAMES[i]!.targetId));
  });

  it("reports per-region survival scope across the whole target set", () => {
    const preview = planMany({
      source: TWO_SUBJECT_FIXTURE.source,
      preservationMap: TWO_SUBJECT_FIXTURE.preservationMap,
      targets: GENERIC_FRAMES,
      policy: STRICT_POLICY,
    });
    expect(preview.survival.length).toBe(TWO_SUBJECT_FIXTURE.preservationMap.regions.length);
    for (const entry of preview.survival) {
      expect(["all", "some", "one", "none"]).toContain(entry.scope);
    }
  });

  it("exposes conflict rather than silently picking a favourite subject", () => {
    const preview = planMany({
      source: TWO_SUBJECT_FIXTURE.source,
      preservationMap: TWO_SUBJECT_FIXTURE.preservationMap,
      targets: GENERIC_FRAMES,
      policy: STRICT_POLICY,
    });
    const protectedSurvival = preview.survival.filter((s) =>
      TWO_SUBJECT_FIXTURE.preservationMap.regions.some((r) => r.id === s.regionId && r.preservation === "MUST_PRESERVE"),
    );
    const anyConflict = protectedSurvival.some((s) => s.scope !== "all");
    if (anyConflict) {
      const flagged = preview.plans.some((p) => p.integrity.status !== "SAFE" && p.integrity.status !== "SAFE_WITH_REFRAME");
      expect(flagged).toBe(true);
    }
    expect(protectedSurvival.length).toBeGreaterThan(0);
  });

  it("is deterministic across repeated invocations", () => {
    const args = {
      source: CENTRED_SUBJECT_FIXTURE.source,
      preservationMap: CENTRED_SUBJECT_FIXTURE.preservationMap,
      targets: GENERIC_FRAMES,
      policy: STRICT_POLICY,
    };
    expect(planMany(args).plans.map((p) => p.planId)).toEqual(planMany(args).plans.map((p) => p.planId));
  });
});
