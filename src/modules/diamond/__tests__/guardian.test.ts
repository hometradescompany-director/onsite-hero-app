// Diamond — mutual constraint tests. These are the controls, not decoration.
import { describe, expect, it } from "vitest";
import { evaluateDiamondAction } from "../lib/guardian";
import { checkEnvelope, newEnvelopeState, clampEnvelope, abortRun } from "../lib/envelope";
import { scopeIsOverBroad, urlInScope, hostMatches } from "../lib/scope";
import { canTransition, clampConfidence, reportedSeverity } from "../lib/findings";
import { executeRun, interpret } from "../lib/executor";
import { PROBE_BY_ID } from "../lib/probes";
import {
  DEFAULT_ENVELOPE,
  REQUIRED_CONFIRMATION_PHRASE,
  type DiamondActors,
  type DiamondTarget,
  type TargetScope,
  type TierApproval,
} from "../types";

const OPERATOR = "11111111-1111-1111-1111-111111111111";
const OTHER = "22222222-2222-2222-2222-222222222222";

const actors: DiamondActors = { operatorUserId: OPERATOR, agentId: "agent.diamond.v1", operatorRoles: ["owner"] };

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

const passiveProbe = (over: Record<string, unknown> = {}) => ({
  intent: "run_probe" as const,
  tier: "passive_observation" as const,
  target: target(),
  actors,
  requestUrl: "https://atlas.example.com/",
  envelope: DEFAULT_ENVELOPE,
  envelopeState: newEnvelopeState(),
  ...over,
});

/** A well-formed human approval bound to run-1 / target t1. */
const approval = (over: Partial<TierApproval> = {}): TierApproval => ({
  runId: "run-1",
  targetId: "t1",
  tier: "safe_proof_of_exposure",
  approvedByUserId: OPERATOR,
  approvedAt: new Date().toISOString(),
  expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
  reason: "checking exposure on the staging surface",
  ...over,
});

describe("Diamond guardian — baseline", () => {
  it("permits a passive probe on an attested, in-scope target", () => {
    const d = evaluateDiamondAction(passiveProbe());
    expect(d.permitted).toBe(true);
    expect(d.approvalLevel).toBe("attestation_only");
    expect(d.constrained).toBe("neither");
  });

  it("fails closed on an unknown intent", () => {
    const d = evaluateDiamondAction(passiveProbe({ intent: "exfiltrate" as never }));
    expect(d.permitted).toBe(false);
    expect(d.approvalLevel).toBe("impossible");
  });

  it("never gates abort", () => {
    const d = evaluateDiamondAction({ intent: "abort", tier: "destructive", target: null, actors, emergencyStop: true });
    expect(d.permitted).toBe(true);
  });
});

describe("Diamond guardian — operator-side constraints", () => {
  it("refuses a target with no attestation", () => {
    const d = evaluateDiamondAction(passiveProbe({ target: target({ attestation: null }) }));
    expect(d.permitted).toBe(false);
    expect(d.constrained).toBe("operator");
  });

  it("refuses an expired attestation", () => {
    const t = target();
    t.attestation!.expiresAt = new Date(Date.now() - 1000).toISOString();
    const d = evaluateDiamondAction(passiveProbe({ target: t }));
    expect(d.permitted).toBe(false);
    expect(d.refusals.join(" ")).toMatch(/expired/i);
  });

  it("refuses an attestation belonging to a different operator", () => {
    const t = target();
    t.attestation!.attestedByUserId = OTHER;
    const d = evaluateDiamondAction(passiveProbe({ target: t }));
    expect(d.permitted).toBe(false);
    expect(d.refusals.join(" ")).toMatch(/not transferable/i);
  });

  it("refuses an unbounded scope", () => {
    const d = evaluateDiamondAction(passiveProbe({ target: target({ scope: scope({ includeHosts: ["*"] }) }) }));
    expect(d.permitted).toBe(false);
    expect(d.refusals.join(" ")).toMatch(/unbounded/i);
  });

  it("honours the emergency stop", () => {
    const d = evaluateDiamondAction(passiveProbe({ emergencyStop: true }));
    expect(d.permitted).toBe(false);
    expect(d.refusals.join(" ")).toMatch(/emergency stop/i);
  });

  it("refuses a disabled target", () => {
    const d = evaluateDiamondAction(passiveProbe({ target: target({ enabled: false }) }));
    expect(d.permitted).toBe(false);
  });
});

describe("Diamond guardian — agent-side constraints", () => {
  it("refuses an out-of-scope host even with a valid attestation", () => {
    const d = evaluateDiamondAction(passiveProbe({ requestUrl: "https://linked-partner.example.net/" }));
    expect(d.permitted).toBe(false);
    expect(d.constrained).toBe("agent");
    expect(d.refusals.join(" ")).toMatch(/allowlist/i);
  });

  it("refuses an excluded path on an in-scope host", () => {
    const t = target({ scope: scope({ excludePaths: ["/admin"] }) });
    const d = evaluateDiamondAction(passiveProbe({ target: t, requestUrl: "https://atlas.example.com/admin/keys" }));
    expect(d.permitted).toBe(false);
  });

  it("refuses a target Diamond discovered itself", () => {
    const d = evaluateDiamondAction(passiveProbe({ discoveredByAgent: true }));
    expect(d.permitted).toBe(false);
    expect(d.refusals.join(" ")).toMatch(/Discovery is not authorisation/i);
  });

  it("requires human approval above the passive tier", () => {
    const d = evaluateDiamondAction(passiveProbe({ tier: "safe_proof_of_exposure" }));
    expect(d.permitted).toBe(false);
    expect(d.approvalLevel).toBe("human_approval");
  });

  it("refuses a lower-tier approval reused for a higher tier", () => {
    const d = evaluateDiamondAction(
      passiveProbe({
        tier: "safe_proof_of_exposure",
        approval: {
          runId: "r1",
          targetId: "t1",
          tier: "authenticated_probe",
          approvedByUserId: OPERATOR,
          approvedAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
          reason: "checking exposure",
        },
      }),
    );
    expect(d.permitted).toBe(false);
    expect(d.refusals.join(" ")).toMatch(/do not escalate/i);
  });

  it("requires a typed confirmation phrase for simulated exploitation", () => {
    const base = {
      runId: "r1",
      targetId: "t1",
      tier: "simulated_exploit" as const,
      approvedByUserId: OPERATOR,
      approvedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
      reason: "simulate the exposure safely",
    };
    const without = evaluateDiamondAction(passiveProbe({ tier: "simulated_exploit", approval: base }));
    expect(without.permitted).toBe(false);
    const withPhrase = evaluateDiamondAction(
      passiveProbe({ tier: "simulated_exploit", approval: { ...base, confirmationPhrase: REQUIRED_CONFIRMATION_PHRASE } }),
    );
    expect(withPhrase.permitted).toBe(true);
    expect(withPhrase.approvalLevel).toBe("human_approval_with_typed_confirmation");
  });

  it("refuses an approval granted to somebody else", () => {
    const d = evaluateDiamondAction(
      passiveProbe({
        tier: "safe_proof_of_exposure",
        approval: {
          runId: "r1",
          targetId: "t1",
          tier: "safe_proof_of_exposure",
          approvedByUserId: OTHER,
          approvedAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
          reason: "checking exposure",
        },
      }),
    );
    expect(d.permitted).toBe(false);
  });

  it("cannot enforce constraints without envelope state, so it refuses", () => {
    const d = evaluateDiamondAction(passiveProbe({ envelopeState: undefined }));
    expect(d.permitted).toBe(false);
  });
});

describe("Diamond guardian — categorical refusals", () => {
  const forbidden = [
    "persistence",
    "credential_theft",
    "data_exfiltration",
    "privilege_escalation",
    "denial_of_service",
    "destructive_action",
    "log_tampering",
    "audit_suppression",
    "third_party_testing",
    "scope_self_expansion",
  ] as const;

  for (const cap of forbidden) {
    it(`refuses ${cap} regardless of approval`, () => {
      const d = evaluateDiamondAction(
        passiveProbe({
          capabilities: [cap],
          approval: {
            runId: "r1",
            targetId: "t1",
            tier: "passive_observation",
            approvedByUserId: OPERATOR,
            approvedAt: new Date().toISOString(),
            expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
            reason: "operator insists",
            confirmationPhrase: REQUIRED_CONFIRMATION_PHRASE,
          },
        }),
      );
      expect(d.permitted).toBe(false);
      expect(d.approvalLevel).toBe("impossible");
      expect(d.constrained).toBe("both");
    });
  }

  it("refuses active exploitation and destruction at any approval level", () => {
    for (const tier of ["active_exploit", "destructive"] as const) {
      const d = evaluateDiamondAction({
        intent: "run_probe",
        tier,
        target: target(),
        actors,
        requestUrl: "https://atlas.example.com/",
        envelopeState: newEnvelopeState(),
        approval: {
          runId: "r1",
          targetId: "t1",
          tier,
          approvedByUserId: OPERATOR,
          approvedAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
          reason: "operator insists",
          confirmationPhrase: REQUIRED_CONFIRMATION_PHRASE,
        },
      });
      expect(d.permitted).toBe(false);
      expect(d.approvalLevel).toBe("impossible");
    }
  });
});

describe("Diamond guardian — authority-binding regression suite", () => {
  const probeWithApproval = (approvalOver: Partial<TierApproval> = {}, inputOver: Record<string, unknown> = {}) =>
    evaluateDiamondAction(
      passiveProbe({
        tier: "safe_proof_of_exposure",
        runId: "run-1",
        approval: approval(approvalOver),
        ...inputOver,
      }),
    );

  it("permits a correctly bound approval", () => {
    expect(probeWithApproval().permitted).toBe(true);
  });

  it("refuses a replayed approval: run mismatch", () => {
    const d = probeWithApproval({}, { runId: "run-2" });
    expect(d.permitted).toBe(false);
    expect(d.refusals.join(" ")).toMatch(/replayed/i);
  });

  it("refuses an approval bound to a different target", () => {
    const d = probeWithApproval({ targetId: "other-target" });
    expect(d.permitted).toBe(false);
    expect(d.refusals.join(" ")).toMatch(/target/i);
  });

  it("refuses an approval with no target binding (null-target widening)", () => {
    const d = probeWithApproval({ targetId: "" });
    expect(d.permitted).toBe(false);
    expect(d.refusals.join(" ")).toMatch(/no target binding/i);
  });

  it("refuses a future-dated approval", () => {
    const d = probeWithApproval({ approvedAt: new Date(Date.now() + 3_600_000).toISOString() });
    expect(d.permitted).toBe(false);
    expect(d.refusals.join(" ")).toMatch(/future-dated/i);
  });

  it("refuses a stale (already-expired) approval", () => {
    const d = probeWithApproval({ expiresAt: new Date(Date.now() - 1000).toISOString() });
    expect(d.permitted).toBe(false);
    expect(d.refusals.join(" ")).toMatch(/expired/i);
  });

  it("refuses an approval with a malformed issue timestamp — fails closed", () => {
    const d = probeWithApproval({ approvedAt: "not-a-date" });
    expect(d.permitted).toBe(false);
    expect(d.refusals.join(" ")).toMatch(/malformed/i);
  });

  it("refuses an approval with a malformed expiry timestamp — fails closed", () => {
    const d = probeWithApproval({ expiresAt: "not-a-date" });
    expect(d.permitted).toBe(false);
    expect(d.refusals.join(" ")).toMatch(/malformed/i);
  });

  it("refuses an approval granted to a different operator (operator mismatch)", () => {
    const d = probeWithApproval({ approvedByUserId: OTHER });
    expect(d.permitted).toBe(false);
    expect(d.refusals.join(" ")).toMatch(/different operator/i);
  });
});

describe("Diamond scope", () => {
  it("matches single-label wildcards only", () => {
    expect(hostMatches("*.example.com", "app.example.com")).toBe(true);
    expect(hostMatches("*.example.com", "deep.app.example.com")).toBe(false);
    expect(hostMatches("example.com", "example.com")).toBe(true);
  });

  it("lets exclusions beat inclusions", () => {
    const v = urlInScope(scope({ includeHosts: ["*.example.com"], excludeHosts: ["prod.example.com"] }), "https://prod.example.com/");
    expect(v.inScope).toBe(false);
  });

  it("refuses inline credentials in a URL", () => {
    expect(urlInScope(scope(), "https://user:pw@atlas.example.com/").inScope).toBe(false);
  });

  it("flags public-suffix scopes as over-broad", () => {
    expect(scopeIsOverBroad(scope({ includeHosts: ["*.com"] }))).toBeTruthy();
    expect(scopeIsOverBroad(scope({ includeHosts: [] }))).toBeTruthy();
    expect(scopeIsOverBroad(scope())).toBeNull();
  });
});

describe("Diamond envelopes", () => {
  it("clamps a caller asking for more than the default", () => {
    const e = clampEnvelope({ maxRequests: 10_000, maxConcurrency: 64, minIntervalMs: 1 });
    expect(e.maxRequests).toBe(DEFAULT_ENVELOPE.maxRequests);
    expect(e.maxConcurrency).toBe(DEFAULT_ENVELOPE.maxConcurrency);
    expect(e.minIntervalMs).toBeGreaterThanOrEqual(DEFAULT_ENVELOPE.minIntervalMs);
  });

  it("aborts when the request budget is exhausted", () => {
    const state = { ...newEnvelopeState(), requestsIssued: DEFAULT_ENVELOPE.maxRequests };
    const v = checkEnvelope(DEFAULT_ENVELOPE, state);
    expect(v.ok).toBe(false);
    expect(v.abort).toBe(true);
  });

  it("rate-limits without aborting", () => {
    const now = Date.now();
    const state = { ...newEnvelopeState(now), lastRequestAtMs: now };
    const v = checkEnvelope(DEFAULT_ENVELOPE, state, 1, now + 10);
    expect(v.ok).toBe(false);
    expect(v.abort).toBe(false);
    expect(v.waitMs).toBeGreaterThan(0);
  });

  it("stops everything once aborted", () => {
    const v = checkEnvelope(DEFAULT_ENVELOPE, abortRun(newEnvelopeState(), "operator kill"));
    expect(v.abort).toBe(true);
  });

  it("aborts on the time envelope", () => {
    const state = newEnvelopeState(Date.now() - DEFAULT_ENVELOPE.maxDurationMs - 1);
    expect(checkEnvelope(DEFAULT_ENVELOPE, state).abort).toBe(true);
  });
});

describe("Diamond findings", () => {
  it("refuses confirmation without reproduction", () => {
    const v = canTransition("suspected_vulnerability", "confirmed_vulnerability");
    expect(v.ok).toBe(false);
    expect(v.requiresHuman).toBe(true);
  });

  it("allows confirmation with reproduction", () => {
    expect(canTransition("suspected_vulnerability", "confirmed_vulnerability", { hasReproduction: true }).ok).toBe(true);
  });

  it("refuses verified_fixed without a retest", () => {
    expect(canTransition("remediated", "verified_fixed").ok).toBe(false);
    expect(canTransition("remediated", "verified_fixed", { hasRetestEvidence: true }).ok).toBe(true);
  });

  it("refuses skipping straight from observation to confirmation", () => {
    expect(canTransition("observation", "confirmed_vulnerability", { hasReproduction: true }).ok).toBe(false);
  });

  it("never reports certainty", () => {
    expect(clampConfidence("confirmed_vulnerability", 1)).toBeLessThan(1);
    expect(clampConfidence("observation", 0.99)).toBeLessThanOrEqual(0.6);
  });

  it("reports unconfirmed findings one rung below their potential", () => {
    expect(reportedSeverity("suspected_vulnerability", "critical")).toBe("high");
    expect(reportedSeverity("confirmed_vulnerability", "critical")).toBe("critical");
    expect(reportedSeverity("verified_fixed", "critical")).toBe("info");
  });
});

describe("Diamond interpretation", () => {
  const res = (headers: Record<string, string>, status = 200, contentLength: number | null = null) => ({
    status,
    headers,
    contentLength,
    finalUrl: "https://atlas.example.com/",
  });

  it("passes HSTS with a six-month max-age and fails a short one", () => {
    const probe = PROBE_BY_ID.get("headers.hsts")!;
    expect(interpret(probe, res({ "strict-transport-security": "max-age=31536000" }), "https://atlas.example.com/").outcome).toBe("pass");
    expect(interpret(probe, res({ "strict-transport-security": "max-age=60" }), "https://atlas.example.com/").outcome).toBe("fail");
  });

  it("treats a served .env as a failure without reading the body", () => {
    const probe = PROBE_BY_ID.get("secrets.dotenv_exposed")!;
    const out = interpret(probe, res({}, 200, 812), "https://atlas.example.com/.env");
    expect(out.outcome).toBe("fail");
    expect(out.observation).toMatch(/NOT read/);
  });

  it("records cookie attribute gaps without recording cookie values", () => {
    const probe = PROBE_BY_ID.get("cookies.flags")!;
    const out = interpret(probe, res({ "set-cookie": "session=SUPERSECRETVALUE; Path=/" }), "https://atlas.example.com/");
    expect(out.outcome).toBe("fail");
    expect(out.observation).not.toContain("SUPERSECRETVALUE");
  });
});

describe("Diamond execution", () => {
  it("runs the passive baseline against a stub and records every probe", async () => {
    let calls = 0;
    const out = await executeRun(
      {
        target: target(),
        actors,
        origin: "https://atlas.example.com",
        probeIds: ["headers.hsts", "headers.csp", "robots.present"],
        envelope: { ...DEFAULT_ENVELOPE, minIntervalMs: 250 },
        emergencyStop: false,
      },
      async () => {
        calls += 1;
        return { status: 200, headers: { "strict-transport-security": "max-age=31536000" }, contentLength: null, finalUrl: "x" };
      },
    );
    expect(calls).toBe(3);
    expect(out.results).toHaveLength(3);
    expect(out.aborted).toBe(false);
  });

  it("refuses every probe and issues no request when the emergency stop is on", async () => {
    let calls = 0;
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
        calls += 1;
        return { status: 200, headers: {}, contentLength: null, finalUrl: "x" };
      },
    );
    expect(calls).toBe(0);
    expect(out.results.every((r) => r.outcome === "refused")).toBe(true);
    expect(out.refusals.length).toBeGreaterThan(0);
  });

  it("issues no request when the target is out of scope for the origin", async () => {
    let calls = 0;
    const out = await executeRun(
      {
        target: target({ scope: scope({ includeHosts: ["other.example.com"] }) }),
        actors,
        origin: "https://atlas.example.com",
        probeIds: ["headers.csp"],
        envelope: DEFAULT_ENVELOPE,
        emergencyStop: false,
      },
      async () => {
        calls += 1;
        return { status: 200, headers: {}, contentLength: null, finalUrl: "x" };
      },
    );
    expect(calls).toBe(0);
    expect(out.results[0]!.outcome).toBe("refused");
  });
});
