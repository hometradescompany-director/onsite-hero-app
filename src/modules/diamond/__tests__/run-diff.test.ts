// Diamond — run diff controls. The verdict must never turn silence into a fix.
import { describe, expect, it } from "vitest";
import { diffRuns, type DiffRunSide } from "../lib/run-diff";

const side = (id: string, results: [string, string][], findings: [string, string, string][] = []): DiffRunSide => ({
  run: { id, started_at: "2026-01-01T00:00:00Z", status: "complete", target_id: "t1" },
  results: results.map(([probe_id, outcome]) => ({ probe_id, outcome, observation: `${probe_id} ${outcome}` })),
  findings: findings.map(([probe_id, standing, severity]) => ({ probe_id, standing, severity, title: probe_id })),
});

describe("diffRuns", () => {
  it("reports a repaired probe as fixed only when the retest observed a pass", () => {
    const d = diffRuns(side("a", [["headers.hsts", "fail"]]), side("b", [["headers.hsts", "pass"]]));
    expect(d.probes[0]?.change).toBe("fixed");
    expect(d.summary.fixed).toBe(1);
  });

  it("reports a probe absent from the retest as not retested, never as fixed", () => {
    const d = diffRuns(side("a", [["headers.csp", "fail"]]), side("b", [["headers.hsts", "pass"]]));
    const csp = d.probes.find((p) => p.probeId === "headers.csp");
    expect(csp?.change).toBe("not_retested");
    expect(d.summary.fixed).toBe(0);
    expect(d.summary.notRetested).toBe(1);
    expect(csp?.narrative).toMatch(/unknown, not fixed/);
  });

  it("does not read a refusal as evidence about the probe", () => {
    const d = diffRuns(side("a", [["cors.wildcard", "fail"]]), side("b", [["cors.wildcard", "refused"]]));
    expect(d.probes[0]?.change).toBe("refused_now");
    expect(d.summary.fixed).toBe(0);
  });

  it("names a regression when a previously passing probe now fails", () => {
    const d = diffRuns(side("a", [["headers.hsts", "pass"]]), side("b", [["headers.hsts", "fail"]]));
    expect(d.probes[0]?.change).toBe("regressed");
    expect(d.summary.regressed).toBe(1);
    expect(d.verdict).toMatch(/regress/i);
  });

  it("keeps a finding open when the retest re-raises it and marks it resolved when it is not", () => {
    const open = diffRuns(
      side("a", [["secrets.dotenv_exposed", "fail"]], [["secrets.dotenv_exposed", "confirmed", "high"]]),
      side("b", [["secrets.dotenv_exposed", "fail"]], [["secrets.dotenv_exposed", "confirmed", "high"]]),
    );
    expect(open.findings[0]?.resolved).toBe(false);
    expect(open.summary.unresolvedAfter).toBe(1);

    const closed = diffRuns(
      side("a", [["secrets.dotenv_exposed", "fail"]], [["secrets.dotenv_exposed", "confirmed", "high"]]),
      side("b", [["secrets.dotenv_exposed", "pass"]]),
    );
    expect(closed.findings[0]?.resolved).toBe(true);
    expect(closed.summary.unresolvedAfter).toBe(0);
  });

  it("flags a comparison across different targets rather than pretending it is like-for-like", () => {
    const a = side("a", [["headers.hsts", "fail"]]);
    const b = side("b", [["headers.hsts", "pass"]]);
    b.run.target_id = "t2";
    expect(diffRuns(a, b).sameTarget).toBe(false);
  });
});
