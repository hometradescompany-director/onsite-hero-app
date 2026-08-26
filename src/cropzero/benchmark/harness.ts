/**
 * CropZero Benchmark — empirical comparison harness.
 *
 * Measures; never fabricates. Only synthetic, repository-safe fixtures ship
 * today, and an external corpus can be supplied without architectural change.
 */

import { retention } from "../core/geometry";
import { plan } from "../core/planner";
import { STRICT_POLICY } from "../core/policy";
import { BASELINES, runBaseline, type BaselineId } from "./baselines";
import type { PreservationMap, SourceDescriptor, TargetFrame, TransformConstraint } from "../protocol/types";

export interface BenchmarkCase {
  readonly id: string;
  readonly source: SourceDescriptor;
  readonly preservationMap: PreservationMap;
  readonly targets: readonly TargetFrame[];
  /** Optional ground-truth annotation flags for clipping metrics. */
  readonly annotated?: boolean;
}

export interface BenchmarkMetrics {
  readonly system: string;
  readonly cases: number;
  readonly targets: number;
  readonly mustPreserveRetention: number;
  readonly shouldPreserveRetention: number;
  readonly protectedClipRate: number;
  readonly faceClipRate: number | null;
  readonly textClipRate: number | null;
  readonly needsReviewRate: number;
  readonly rejectedRate: number;
  readonly paddingPercentage: number;
  readonly plannerLatencyMsAvg: number;
  readonly deterministicRepeatRate: number;
  readonly manualInterventionRate: number;
}

export interface BenchmarkReport {
  readonly generatedAtIso: string;
  readonly protocolNote: string;
  readonly results: readonly BenchmarkMetrics[];
}

const RETAINED = 0.995;

function mean(values: readonly number[]): number {
  return values.length === 0 ? 1 : Number((values.reduce((a, b) => a + b, 0) / values.length).toFixed(6));
}

function measure(
  system: string,
  cases: readonly BenchmarkCase[],
  evaluate: (c: BenchmarkCase, t: TargetFrame) => { sourceRect: { x: number; y: number; w: number; h: number }; syntheticArea: number; status?: string; latencyMs: number; repeatable: boolean },
): BenchmarkMetrics {
  const mustRet: number[] = [];
  const shouldRet: number[] = [];
  const padding: number[] = [];
  const latency: number[] = [];
  let clipped = 0;
  let protectedCount = 0;
  let faceTotal = 0;
  let faceClipped = 0;
  let textTotal = 0;
  let textClipped = 0;
  let needsReview = 0;
  let rejected = 0;
  let repeats = 0;
  let evaluations = 0;

  for (const c of cases) {
    for (const target of c.targets) {
      const outcome = evaluate(c, target);
      evaluations += 1;
      latency.push(outcome.latencyMs);
      padding.push(outcome.syntheticArea);
      if (outcome.repeatable) repeats += 1;
      if (outcome.status === "NEEDS_REVIEW") needsReview += 1;
      if (outcome.status === "REJECTED") rejected += 1;
      for (const region of c.preservationMap.regions) {
        const kept = retention(region.rect, outcome.sourceRect);
        if (region.preservation === "MUST_PRESERVE") mustRet.push(kept);
        if (region.preservation === "SHOULD_PRESERVE") shouldRet.push(kept);
        if (region.preservation === "MUST_PRESERVE" || region.preservation === "SHOULD_PRESERVE") {
          protectedCount += 1;
          if (kept < RETAINED) clipped += 1;
        }
        if (region.kind === "face") {
          faceTotal += 1;
          if (kept < RETAINED) faceClipped += 1;
        }
        if (region.kind === "text") {
          textTotal += 1;
          if (kept < RETAINED) textClipped += 1;
        }
      }
    }
  }

  return {
    system,
    cases: cases.length,
    targets: evaluations,
    mustPreserveRetention: mean(mustRet),
    shouldPreserveRetention: mean(shouldRet),
    protectedClipRate: protectedCount === 0 ? 0 : Number((clipped / protectedCount).toFixed(6)),
    faceClipRate: faceTotal === 0 ? null : Number((faceClipped / faceTotal).toFixed(6)),
    textClipRate: textTotal === 0 ? null : Number((textClipped / textTotal).toFixed(6)),
    needsReviewRate: evaluations === 0 ? 0 : Number((needsReview / evaluations).toFixed(6)),
    rejectedRate: evaluations === 0 ? 0 : Number((rejected / evaluations).toFixed(6)),
    paddingPercentage: Number((mean(padding) * 100).toFixed(4)),
    plannerLatencyMsAvg: Number(mean(latency).toFixed(4)),
    deterministicRepeatRate: evaluations === 0 ? 1 : Number((repeats / evaluations).toFixed(6)),
    manualInterventionRate: evaluations === 0 ? 0 : Number(((needsReview + rejected) / evaluations).toFixed(6)),
  };
}

export function runBenchmark(
  cases: readonly BenchmarkCase[],
  options?: { readonly policy?: TransformConstraint; readonly baselines?: readonly BaselineId[]; readonly nowIso?: string },
): BenchmarkReport {
  const policy = options?.policy ?? STRICT_POLICY;

  const cropzero = measure("CROPZERO", cases, (c, target) => {
    const started = performance.now();
    const first = plan({ source: c.source, preservationMap: c.preservationMap, target, policy });
    const latencyMs = performance.now() - started;
    const second = plan({ source: c.source, preservationMap: c.preservationMap, target, policy });
    return {
      sourceRect: first.sourceRect,
      syntheticArea: first.placement.dest.w * first.placement.dest.h < 1 ? 1 - first.placement.dest.w * first.placement.dest.h : 0,
      status: first.integrity.status,
      latencyMs,
      repeatable: first.planId === second.planId,
    };
  });

  const baselineResults = (options?.baselines ?? BASELINES).map((baseline) =>
    measure(baseline, cases, (c, target) => {
      const started = performance.now();
      const outcome = runBaseline(baseline, c.source, c.preservationMap, target);
      return {
        sourceRect: outcome.sourceRect,
        syntheticArea: outcome.syntheticArea,
        status: "SAFE",
        latencyMs: performance.now() - started,
        repeatable: true,
      };
    }),
  );

  return {
    generatedAtIso: options?.nowIso ?? new Date().toISOString(),
    protocolNote:
      "Measured on synthetic geometric fixtures only. Baselines report SAFE unconditionally because they do not assess integrity — that is the difference under test.",
    results: [cropzero, ...baselineResults],
  };
}

export function formatBenchmarkSummary(report: BenchmarkReport): string {
  const lines = [
    `CropZero benchmark — ${report.generatedAtIso}`,
    report.protocolNote,
    "",
    ["system", "must_ret", "should_ret", "clip_rate", "pad_%", "review_rate", "det_repeat", "planner_ms"].join("\t"),
  ];
  for (const r of report.results) {
    lines.push(
      [
        r.system,
        r.mustPreserveRetention.toFixed(4),
        r.shouldPreserveRetention.toFixed(4),
        r.protectedClipRate.toFixed(4),
        r.paddingPercentage.toFixed(2),
        r.needsReviewRate.toFixed(4),
        r.deterministicRepeatRate.toFixed(4),
        r.plannerLatencyMsAvg.toFixed(3),
      ].join("\t"),
    );
  }
  return lines.join("\n");
}
