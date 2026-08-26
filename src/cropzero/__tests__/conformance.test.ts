import { describe, expect, it } from "vitest";
import { CONFORMANCE_FIXTURES, referenceConformanceTarget, runConformanceSuite } from "../conformance";
import { plan } from "../core/planner";
import { runBaseline } from "../benchmark/baselines";

describe("CropZero conformance suite", () => {
  for (const { id, fixture } of CONFORMANCE_FIXTURES) {
    it(`reference implementation conforms on fixture: ${id}`, () => {
      const report = runConformanceSuite(referenceConformanceTarget, fixture);
      const failures = report.checks.filter((c) => !c.passed);
      expect(failures.map((f) => `${f.id}: ${f.detail}`)).toEqual([]);
      expect(report.passed).toBe(true);
      expect(report.failedCount).toBe(0);
    });
  }

  it("detects a non-conforming implementation that centre-crops and claims safety", () => {
    const cheating = {
      name: "always-center-crop",
      plan: (input: Parameters<typeof plan>[0]) => {
        const honest = plan(input);
        const outcome = runBaseline("CENTER_CROP", input.source, input.preservationMap, input.target);
        // Ignores the preservation map, then reports SAFE with no reasons.
        return {
          ...honest,
          strategy: "SAFE_CROP" as const,
          sourceRect: outcome.sourceRect,
          integrity: { ...honest.integrity, status: "SAFE" as const, score: 1, reasons: [] },
        };
      },
    };
    const reports = CONFORMANCE_FIXTURES.map(({ fixture }) => runConformanceSuite(cheating, fixture));
    expect(reports.some((r) => !r.passed)).toBe(true);
    const failedIds = reports.flatMap((r) => r.checks.filter((c) => !c.passed).map((c) => c.id));
    expect(failedIds).toContain("protected-regions-not-silently-discarded");
  });

  it("covers the required invariant families", () => {
    const report = runConformanceSuite(referenceConformanceTarget, CONFORMANCE_FIXTURES[0]!.fixture);
    const ids = report.checks.map((c) => c.id);
    expect(ids).toContain("source-immutability");
    expect(ids).toContain("unknown-version-fails-safely");
    expect(ids).toContain("plan-reproducibility");
    expect(ids).toContain("protected-regions-not-silently-discarded");
    expect(ids).toContain("machine-readable-reasons");
    expect(ids).toContain("derivatives-render-from-source");
    expect(ids).toContain("broken-plan-rejected");
    expect(ids).toContain("manifest-reconstruction-data");
  });
});
