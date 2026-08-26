import { describe, expect, it } from "vitest";
import { BENCHMARK_CASES, formatBenchmarkSummary, runBenchmark } from "../benchmark";

describe("CropZero benchmark harness", () => {
  const report = runBenchmark(BENCHMARK_CASES, { nowIso: "2026-01-01T00:00:00.000Z" });

  it("measures CropZero alongside every baseline", () => {
    expect(report.results[0]!.system).toBe("CROPZERO");
    expect(report.results.length).toBeGreaterThan(4);
    for (const result of report.results) expect(result.cases).toBe(BENCHMARK_CASES.length);
  });

  it("retains protected content at least as well as centre cropping", () => {
    const cropzero = report.results.find((r) => r.system === "CROPZERO")!;
    const centre = report.results.find((r) => r.system === "CENTER_CROP")!;
    expect(cropzero.mustPreserveRetention).toBeGreaterThanOrEqual(centre.mustPreserveRetention - 1e-9);
    expect(cropzero.protectedClipRate).toBeLessThanOrEqual(centre.protectedClipRate + 1e-9);
  });

  it("reports deterministic planning", () => {
    expect(report.results.find((r) => r.system === "CROPZERO")!.deterministicRepeatRate).toBe(1);
  });

  it("declares the corpus limitation rather than implying a real-world claim", () => {
    expect(report.protocolNote.toLowerCase()).toContain("synthetic");
  });

  it("states manual intervention rate and never fabricates unmeasurable metrics", () => {
    const cropzero = report.results.find((r) => r.system === "CROPZERO")!;
    expect(cropzero.manualInterventionRate).toBeGreaterThanOrEqual(0);
    expect(cropzero.faceClipRate === null || typeof cropzero.faceClipRate === "number").toBe(true);
  });

  it("renders a text summary", () => {
    const summary = formatBenchmarkSummary(report);
    expect(summary).toContain("CROPZERO");
    expect(summary).toContain("must_ret");
  });
});
