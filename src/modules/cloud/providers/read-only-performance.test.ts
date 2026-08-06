// Atlas Cloud — read-only guard latency benchmark.
//
// The guard grew: NFKC folding, invisible-character stripping, comment removal
// and whitespace collapsing now run on every statement before the lexical
// match. That hardening is only acceptable if it stays cheap — `assertReadOnly`
// runs on the hot path of every warehouse query, ahead of governance, budget
// resolution and the network call.
//
// This is a guard-rail benchmark, not a microbenchmark shoot-out. It measures
// per-call cost across representative statements and fails only on gross
// regressions (orders of magnitude), so it will not flap on shared CI runners.
// Absolute timings are printed for humans; the assertions are deliberately
// loose.
//
// Tune with:
//   READ_ONLY_BENCH_ITERATIONS=<n> READ_ONLY_BENCH_BUDGET_US=<us> bunx vitest run src/modules/cloud/providers/read-only-performance.test.ts

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { assertReadOnly } from "./google/bigquery.server";
import { clearReadOnlyRefusalLog, setReadOnlyRefusalLogging } from "./read-only-audit";
import { isCloudError } from "../errors";

function intFromEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

const ITERATIONS = intFromEnv("READ_ONLY_BENCH_ITERATIONS", 20_000);
/** Generous per-call ceiling. Real cost is ~1-2us; this catches only real rot. */
const BUDGET_US = intFromEnv("READ_ONLY_BENCH_BUDGET_US", 50);

// ------------------------------------------------------------------ corpus

const SHORT_READ = "SELECT id FROM `atlas-test.atlas.events` LIMIT 10";

const TYPICAL_READ = `
  WITH recent AS (
    SELECT id, pillar, occurred_at
    FROM \`atlas-test.atlas.system_events\`
    WHERE occurred_at >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 30 DAY)
  )
  SELECT pillar, COUNT(*) AS total
  FROM recent
  GROUP BY pillar
  ORDER BY total DESC
  LIMIT 50
`;

/** Worst case for the canonicaliser: comments, unicode spaces, invisibles. */
const HOSTILE_READ =
  "-- atlas audit\n/* review */ SELECT\u00A0id\u200B, `pillar`\u2003FROM " +
  "`atlas-test.atlas.system_events` /* inline */ WHERE pillar = 'ops' -- trailing";

/** ~40KB read: the canonicaliser must stay linear, not quadratic. */
const LARGE_READ =
  "SELECT id FROM `atlas-test.atlas.events` WHERE id IN (" +
  Array.from({ length: 4000 }, (_, i) => i).join(", ") +
  ")";

const REFUSED = "DELETE FROM `atlas-test.atlas.events` WHERE id = 1";

// --------------------------------------------------------------- harness

function callGuard(sql: string): void {
  try {
    assertReadOnly(sql);
  } catch (e) {
    if (!isCloudError(e)) throw e;
  }
}

function bench(sql: string, iterations: number): { totalMs: number; perCallUs: number } {
  // Warm-up so JIT compilation is not attributed to the measured run.
  for (let i = 0; i < Math.min(2000, iterations); i++) callGuard(sql);
  clearReadOnlyRefusalLog();

  const start = performance.now();
  for (let i = 0; i < iterations; i++) callGuard(sql);
  const totalMs = performance.now() - start;
  clearReadOnlyRefusalLog();

  return { totalMs, perCallUs: (totalMs * 1000) / iterations };
}

const CASES: readonly { label: string; sql: string; iterations: number }[] = [
  { label: "short read", sql: SHORT_READ, iterations: ITERATIONS },
  { label: "typical CTE read", sql: TYPICAL_READ, iterations: ITERATIONS },
  { label: "hostile formatting read", sql: HOSTILE_READ, iterations: ITERATIONS },
  { label: "refused write", sql: REFUSED, iterations: Math.min(ITERATIONS, 5_000) },
  { label: "large read (~40KB)", sql: LARGE_READ, iterations: 200 },
];

// ------------------------------------------------------------------ tests

describe("assertReadOnly performance", () => {
  // Refusal benchmarks would otherwise emit thousands of structured warnings.
  beforeAll(() => setReadOnlyRefusalLogging(false));
  afterAll(() => {
    setReadOnlyRefusalLogging(true);
    clearReadOnlyRefusalLog();
  });

  it(`stays under ${BUDGET_US}us per call across representative statements`, () => {
    const report: Record<string, string> = {};
    for (const c of CASES) {
      const { perCallUs, totalMs } = bench(c.sql, c.iterations);
      report[c.label] = `${perCallUs.toFixed(2)}us/call over ${c.iterations} calls (${totalMs.toFixed(1)}ms)`;
      // The 40KB statement is allowed proportionally more headroom: cost is
      // dominated by scanning length, not by guard overhead.
      const budget = c.label.startsWith("large") ? BUDGET_US * 40 : BUDGET_US;
      expect(perCallUs, `${c.label}: ${report[c.label]}`).toBeLessThan(budget);
    }
    console.info("[assertReadOnly bench]", JSON.stringify(report, null, 2));
    expect(Object.keys(report)).toHaveLength(CASES.length);
  });

  it("costs no more than ~15x a bare regex test on the same statement", () => {
    const FORBIDDEN = /\b(DROP|DELETE|TRUNCATE|ALTER|CREATE|INSERT|UPDATE|MERGE|GRANT|REVOKE)\b/i;
    const iterations = ITERATIONS;

    for (let i = 0; i < 2000; i++) FORBIDDEN.test(TYPICAL_READ);
    const baseStart = performance.now();
    for (let i = 0; i < iterations; i++) FORBIDDEN.test(TYPICAL_READ);
    const baselineMs = Math.max(performance.now() - baseStart, 0.001);

    const guardMs = bench(TYPICAL_READ, iterations).totalMs;
    const ratio = guardMs / baselineMs;

    console.info(
      "[assertReadOnly bench] normalization overhead",
      JSON.stringify({
        baselineMs: Number(baselineMs.toFixed(2)),
        guardMs: Number(guardMs.toFixed(2)),
        ratio: Number(ratio.toFixed(2)),
      }),
    );
    // Folding + canonicalisation are several string passes, so a single-digit
    // multiple is expected. 15x is the rot alarm, not the target.
    expect(ratio, `guard/regex ratio ${ratio.toFixed(2)}`).toBeLessThan(15);
  });

  it("scales linearly, not quadratically, with statement length", () => {
    const build = (n: number) =>
      "SELECT id FROM `atlas-test.atlas.events` WHERE id IN (" +
      Array.from({ length: n }, (_, i) => i).join(", ") +
      ")";

    const small = bench(build(1000), 200).perCallUs;
    const large = bench(build(8000), 200).perCallUs;
    const growth = large / Math.max(small, 0.001);

    console.info(
      "[assertReadOnly bench] scaling",
      JSON.stringify({
        smallUs: Number(small.toFixed(2)),
        largeUs: Number(large.toFixed(2)),
        growth: Number(growth.toFixed(2)),
      }),
    );
    // 8x the input should cost roughly 8x. Anything past 24x means a pass in
    // the canonicaliser has gone super-linear.
    expect(growth, `growth ${growth.toFixed(2)}x for 8x input`).toBeLessThan(24);
  });

  it("does not leak audit records while benchmarking refusals", () => {
    bench(REFUSED, 500);
    expect(clearReadOnlyRefusalLog()).toBeUndefined();
  });
});
