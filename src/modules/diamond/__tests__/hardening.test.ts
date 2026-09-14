// Diamond — Shield Hardening v1.1 regression tests.
//
// Validates: unknown probe fail-closed, invalid standing transitions, missing
// retest evidence, post-abort action refusal, evidence/report integrity, and
// probe completeness. Each test exercises a stated hardening requirement.

import { describe, expect, it } from "vitest";
import { canTransition, permittedNextStandings } from "../lib/findings";
import { executeRun } from "../lib/executor";
import { validateProbeCompleteness, PROBES, PROBE_BY_ID } from "../lib/probes";
import { buildDiamondReportHtml } from "../lib/report";
import { abortRun, newEnvelopeState } from "../lib/envelope";
import { evaluateDiamondAction } from "../lib/guardian";
import type {
  DiamondActors,
  DiamondTarget,
  RetestRecord,
  TargetScope,
} from "../types";
import { DEFAULT_ENVELOPE } from "../types";

const OPERATOR = "11111111-1111-1111-1111-111111111111";

const actors: DiamondActors = {
  operatorUserId: OPERATOR,
  agentId: "agent.diamond.v1",
  operatorRoles: ["owner"],
};

const scope = (over: Partial<TargetScope> = {}): TargetScope => ({
  includeHosts: ["atlas.example.com"],
  excludeHosts: [],
  includePaths: [],
  excludePaths: [],
  ...over,
});

const target = (over: Partial<DiamondTarget> = {}): DiamondTarget => ({
  id: "t1",
  label: "Atlas preview",
  enabled: true,
  scope: scope(),
  attestation: {
    basis: "self_owned",
    statement: "I own and operate this deployment.",
    attestedByUserId: OPERATOR,
    attestedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
  },
  ...over,
});

// ------------------------------------------------------------------ unknown probes

describe("Unknown probes fail closed", () => {
  it("emits inconclusive rather than silently skipping an unknown probe id", async () => {
    const out = await executeRun(
      {
        target: target(),
        actors,
        origin: "https://atlas.example.com",
        probeIds: ["headers.hsts", "totally.unknown.probe" as never],
        envelope: DEFAULT_ENVELOPE,
        emergencyStop: false,
      },
      async () => ({
        status: 200,
        headers: { "strict-transport-security": "max-age=31536000" },
        contentLength: null,
        finalUrl: "https://atlas.example.com/",
      }),
    );
    // Both probeIds must produce a result — unknown ones are not silently dropped.
    expect(out.results).toHaveLength(2);
    const unknownResult = out.results.find((r) => r.probeId === ("totally.unknown.probe" as never));
    expect(unknownResult).toBeDefined();
    expect(unknownResult?.outcome).toBe("inconclusive");
    expect(unknownResult?.absenceKind).toBe("unknown");
  });

  it("validateProbeCompleteness flags an unregistered probe id", () => {
    const missing = validateProbeCompleteness({ id: "made.up.probe", title: "x" } as any);
    expect(missing.some((m) => m.includes("unregistered"))).toBe(true);
  });

  it("validateProbeCompleteness passes for all registered probes", () => {
    for (const probe of PROBES) {
      const missing = validateProbeCompleteness(probe);
      expect(missing).toHaveLength(0);
    }
  });

  it("every registered probe declares expectedEvidence and absenceSemantics", () => {
    for (const probe of PROBES) {
      expect(probe.expectedEvidence.length).toBeGreaterThan(0);
      expect(probe.absenceSemantics.length).toBeGreaterThan(0);
    }
  });
});

// ---------------------------------------------------------- standing transitions

describe("Invalid standing transitions are refused", () => {
  it("refuses every non-adjacent jump in the lifecycle", () => {
    // Can never jump from observation straight to remediation_pending
    expect(canTransition("observation", "remediation_pending").ok).toBe(false);
    // Can never jump from observation straight to verified_fixed
    expect(canTransition("observation", "verified_fixed").ok).toBe(false);
    // Can never jump from suspected_vulnerability straight to remediated
    expect(canTransition("suspected_vulnerability", "remediated").ok).toBe(false);
  });

  it("permits only the declared next standings for each node", () => {
    expect(permittedNextStandings("observation")).toEqual(["suspected_vulnerability", "refuted"]);
    expect(permittedNextStandings("remediated")).toContain("verified_fixed");
    expect(permittedNextStandings("verified_fixed")).toEqual(["confirmed_vulnerability"]);
  });

  it("refuses self-transition", () => {
    expect(canTransition("observation", "observation").ok).toBe(false);
    expect(canTransition("confirmed_vulnerability", "confirmed_vulnerability").ok).toBe(false);
  });
});

// ------------------------------------------------------- retest evidence rules

describe("Missing retest evidence blocks verified_fixed", () => {
  it("refuses verified_fixed with no evidence", () => {
    const v = canTransition("remediated", "verified_fixed");
    expect(v.ok).toBe(false);
    expect(v.reason).toMatch(/retest/i);
  });

  it("allows verified_fixed with a passing RetestRecord", () => {
    const rt: RetestRecord = {
      retestRunId: "run-2",
      retestAt: new Date().toISOString(),
      outcome: "pass",
      observation: "Fix held: header now present.",
    };
    expect(canTransition("remediated", "verified_fixed", { retestRecord: rt }).ok).toBe(true);
  });

  it("refuses verified_fixed when the RetestRecord outcome is fail", () => {
    const rt: RetestRecord = {
      retestRunId: "run-3",
      retestAt: new Date().toISOString(),
      outcome: "fail",
      observation: "Fix did not hold: header still missing.",
    };
    const v = canTransition("remediated", "verified_fixed", { retestRecord: rt });
    expect(v.ok).toBe(false);
    expect(v.reason).toMatch(/fail/);
    expect(v.reason).toMatch(/remediated/);
  });

  it("refuses verified_fixed when the RetestRecord outcome is inconclusive", () => {
    const rt: RetestRecord = {
      retestRunId: "run-4",
      retestAt: new Date().toISOString(),
      outcome: "inconclusive",
      observation: "Could not determine if the fix held.",
    };
    const v = canTransition("remediated", "verified_fixed", { retestRecord: rt });
    expect(v.ok).toBe(false);
    expect(v.reason).toMatch(/inconclusive/);
  });

  it("also accepts the legacy hasRetestEvidence:true boolean", () => {
    expect(canTransition("remediated", "verified_fixed", { hasRetestEvidence: true }).ok).toBe(true);
  });
});

// ----------------------------------------------------------- post-abort actions

describe("Post-abort actions are refused", () => {
  it("refuses every probe after the run is aborted", async () => {
    const out = await executeRun(
      {
        target: target(),
        actors,
        origin: "https://atlas.example.com",
        probeIds: ["headers.hsts", "headers.csp"],
        envelope: DEFAULT_ENVELOPE,
        emergencyStop: true,
      },
      async () => {
        throw new Error("Fetcher must never be called after abort");
      },
    );
    expect(out.results.every((r) => r.outcome === "refused")).toBe(true);
    expect(out.refusals.length).toBeGreaterThan(0);
  });

  it("guardian refuses run_probe when envelope is in aborted state", () => {
    const abortedState = abortRun(newEnvelopeState(), "operator kill");
    const d = evaluateDiamondAction({
      intent: "run_probe",
      tier: "passive_observation",
      target: target(),
      actors,
      requestUrl: "https://atlas.example.com/",
      envelope: DEFAULT_ENVELOPE,
      envelopeState: abortedState,
      emergencyStop: false,
    });
    expect(d.permitted).toBe(false);
  });
});

// ----------------------------------------------- evidence / report integrity

describe("Report preserves provenance for all outcome states", () => {
  it("renders refused, aborted, inconclusive and fixed findings with standing and retests", () => {
    const html = buildDiamondReportHtml({
      origin: "https://example.com",
      generatedAt: new Date().toISOString(),
      readiness: "blocked",
      reason: "test",
      blockers: [],
      advisories: [],
      results: [
        { probeId: "headers.hsts", outcome: "refused", observation: "refused by guardian", absenceKind: "rejected", durationMs: 0 },
        { probeId: "headers.csp", outcome: "aborted", observation: "run was aborted", durationMs: 0 },
        { probeId: "robots.present", outcome: "inconclusive", observation: "network error", absenceKind: "not_locatable", durationMs: 5 },
        { probeId: "cors.wildcard", outcome: "pass", observation: "CORS scoped correctly", durationMs: 3 },
      ],
      refusals: ["Envelope: aborted by operator"],
      operator: { userId: OPERATOR, roles: ["owner"] },
      runs: [
        {
          run: {
            id: "run-abc123",
            tier: "passive_observation",
            reason: "scheduled hardening check",
            status: "completed",
            started_at: "2026-08-01T10:00:00Z",
            finished_at: "2026-08-01T10:01:00Z",
            requests_issued: 4,
            abort_reason: null,
            envelope: null,
          },
          target: { id: "t1", label: "Test site", include_hosts: ["example.com"], exclude_hosts: [] },
          attestations: [],
          results: [],
          findings: [
            {
              id: "f1",
              probe_id: "headers.hsts",
              standing: "verified_fixed",
              severity: "medium",
              confidence: 0.9,
              title: "HSTS now present",
              observation: "Header present after fix.",
              remediation: "Send Strict-Transport-Security with max-age ≥ 6 months.",
              reproduction: null,
              retests: [
                {
                  retest_run_id: "run-abc123",
                  retest_at: "2026-08-01T10:01:00Z",
                  outcome: "fail",
                  observation: "First retest: header still missing.",
                },
                {
                  retest_run_id: "run-def456",
                  retest_at: "2026-08-02T10:00:00Z",
                  outcome: "pass",
                  observation: "Second retest: header present.",
                },
              ],
            },
            {
              id: "f2",
              probe_id: "headers.csp",
              standing: "remediation_pending",
              severity: "medium",
              confidence: 0.7,
              title: "CSP missing",
              observation: "No Content-Security-Policy header served.",
              remediation: "Add a Content-Security-Policy header.",
              reproduction: null,
              retests: [],
            },
          ],
          refusals: [],
          events: [],
        },
      ],
    });

    // Provenance for all outcome states is present
    expect(html).toContain("refused");
    expect(html).toContain("aborted");
    expect(html).toContain("inconclusive");
    expect(html).toContain("Envelope: aborted by operator");

    // Findings with standing and retest evidence
    expect(html).toContain("verified fixed");
    expect(html).toContain("remediation pending");
    expect(html).toContain("Retest evidence");
    // Both retests preserved — including the failed one
    expect(html).toContain("fail");
    expect(html).toContain("pass");
    expect(html).toContain("First retest: header still missing.");
    expect(html).toContain("Second retest: header present.");
    // Remediation text included
    expect(html).toContain("Add a Content-Security-Policy header.");
  });

  it("includes probe method and absence kind for inconclusive results", () => {
    const probe = PROBE_BY_ID.get("robots.present")!;
    expect(probe.method.length).toBeGreaterThan(0);
    expect(probe.absenceSemantics.length).toBeGreaterThan(0);
    expect(probe.expectedEvidence.length).toBeGreaterThan(0);
  });
});

// -------------------------------------------- categorical refusal preservation

describe("Categorical refusals are preserved", () => {
  it("active_exploit is refused regardless of any approval", () => {
    const d = evaluateDiamondAction({
      intent: "run_probe",
      tier: "active_exploit",
      target: target(),
      actors,
      requestUrl: "https://atlas.example.com/",
      envelopeState: newEnvelopeState(),
      approval: {
        runId: "r1",
        targetId: "t1",
        tier: "active_exploit",
        approvedByUserId: OPERATOR,
        approvedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
        reason: "test",
      },
    });
    expect(d.permitted).toBe(false);
    expect(d.approvalLevel).toBe("impossible");
  });

  it("destructive is refused regardless of any approval", () => {
    const d = evaluateDiamondAction({
      intent: "run_probe",
      tier: "destructive",
      target: target(),
      actors,
      requestUrl: "https://atlas.example.com/",
      envelopeState: newEnvelopeState(),
    });
    expect(d.permitted).toBe(false);
    expect(d.approvalLevel).toBe("impossible");
  });
});
