import { describe, expect, it } from "vitest";
import { CONFORMANCE_FIXTURES, referenceConformanceTarget, runConformanceSuite } from "../conformance";
import { plan } from "../core/planner";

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

  it("detects a non-conforming implementation", () => {
    const cheating = {
      name: "always-center-crop",
      plan: (input: Parameters<typeof plan>[0]) => {
        const honest = plan(input);
        // Claims safety unconditionally — exactly what the suite must catch.
        return { ...honest, integrity: { ...honest.integrity, status: "SAFE" as const, reasons: [] } };
      },
    };
    const reports = CONFORMANCE_FIXTURES.map(({ fixture }) => runConformanceSuite(cheating, fixture));
    expect(reports.some((r) => !r.passed)).toBe(true);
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
