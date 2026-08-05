import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * CI coverage gate guard.
 *
 * The cloud governance suites are the only thing standing between a refused
 * call and a real provider request. This test fails the build if a required
 * suite is deleted, renamed, emptied, or dropped out of the gated config —
 * i.e. it protects the gate itself, not just the code under it.
 */

const ROOT = resolve(__dirname, "../../../..");

const REQUIRED_SUITES: Array<{ path: string; minTests: number; why: string }> = [
  {
    path: "src/modules/cloud/providers/adapter-suite.test.ts",
    minTests: 25,
    why: "provider adapter contract (Vertex, BigQuery, Storage)",
  },
  {
    path: "src/modules/cloud/lib/enforcement.test.ts",
    minTests: 14,
    why: "fail-classification and budget-ceiling enforcement",
  },
  {
    path: "src/modules/cloud/lib/refusal-emissions.test.ts",
    minTests: 8,
    why: "refusal event emission and actor attribution",
  },
  {
    path: "src/modules/cloud/lib/cloud-audit-e2e.test.ts",
    minTests: 10,
    why: "end-to-end ledger and event audit for accepted/refused calls",
  },
  {
    path: "src/modules/cloud/providers/read-only-fuzz.test.ts",
    minTests: 5,
    why: "property-based fuzz of the BigQuery read-only policy boundary",
  },

];

function read(path: string): string {
  return readFileSync(resolve(ROOT, path), "utf8");
}

function countTests(source: string): number {
  return (source.match(/\b(it|test)(\.\w+)?\s*\(/g) ?? []).length;
}

describe("cloud CI coverage gate", () => {
  for (const suite of REQUIRED_SUITES) {
    it(`keeps ${suite.path} present and populated (${suite.why})`, () => {
      const source = read(suite.path);
      expect(countTests(source)).toBeGreaterThanOrEqual(suite.minTests);
    });
  }

  it("runs every required suite under the gated vitest config", () => {
    const config = read("vitest.cloud.config.ts");
    expect(config).toContain("src/modules/cloud/**/*.{test,spec}.{ts,tsx}");
    // Coverage must be enforced, not merely reported.
    expect(config).toMatch(/thresholds:\s*\{/);
  });

  it("pins a non-zero coverage ratchet floor", () => {
    const config = read("vitest.cloud.config.ts");
    const thresholds = config.slice(config.indexOf("thresholds:"));
    for (const metric of ["lines", "functions", "statements", "branches"]) {
      const match = thresholds.match(new RegExp(`${metric}:\\s*(\\d+)`));
      expect(match, `missing ${metric} threshold`).toBeTruthy();
      expect(Number(match![1]), `${metric} threshold must be > 0`).toBeGreaterThan(0);
    }
  });

  it("exposes the gate as an npm script so CI cannot drift from local runs", () => {
    const pkg = JSON.parse(read("package.json")) as { scripts: Record<string, string> };
    expect(pkg.scripts["test:cloud"]).toContain("vitest.cloud.config.ts");
    expect(pkg.scripts["test:cloud:coverage"]).toContain("--coverage");
  });

  it("is wired into a CI workflow that blocks the build", () => {
    const workflow = read(".github/workflows/cloud-coverage-gate.yml");
    expect(workflow).toContain("test:cloud:coverage");
    expect(workflow).toContain("pull_request");
  });
});
