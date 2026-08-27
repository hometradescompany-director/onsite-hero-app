import { describe, expect, it } from "vitest";
import {
  adapterMutationMembers,
  assertNoPii,
  findPii,
  FORBIDDEN_ADAPTER_VERBS,
  type EyesObservation,
} from "../contracts/observation-adapter.v1";
import { sealLensResult, type LensDraft } from "../contracts/lens-result.v1";
import { derivedFrom, weakestStanding } from "../contracts/standing";
import { evaluateGate, readSufficiency, DOUBLE_DOWN_MULTIPLIER } from "../maturity";
import { createSyntheticAdapter, DEMO_PROFILES } from "../adapters/synthetic-console";
import { runEyes } from "../engine";
import { ANALYST_LENSES } from "../lenses";

const HOUR = 3600_000;

function obs(over: Partial<EyesObservation> = {}): EyesObservation {
  return {
    id: over.id ?? "o1",
    adapterId: "test",
    adapterVersion: "0.0.0",
    sourceRef: { system: "test", kind: "record", externalId: "x1" },
    subject: "record",
    observedAt: over.observedAt ?? "2026-01-01T00:00:00.000Z",
    window: { from: "2026-01-01T00:00:00.000Z", to: "2026-01-02T00:00:00.000Z" },
    standing: "observed",
    facts: {},
    absent: [],
    synthetic: false,
    ...over,
  };
}

describe("read-only invariant", () => {
  it("exposes no mutation member on any adapter", () => {
    for (const profile of DEMO_PROFILES) {
      const adapter = createSyntheticAdapter(profile);
      expect(adapterMutationMembers(adapter)).toEqual([]);
    }
  });

  it("keeps the forbidden verb list non-empty so the guard cannot vacuously pass", () => {
    expect(FORBIDDEN_ADAPTER_VERBS.length).toBeGreaterThan(10);
    // Sanity: the guard actually catches something.
    expect(adapterMutationMembers({ updateRecord: () => {} })).toEqual(["updateRecord"]);
  });
});

describe("no personal data", () => {
  it("refuses forbidden keys and PII-shaped values", () => {
    expect(findPii({ email: "a@b.com" })[0]?.reason).toBe("forbidden_key");
    expect(findPii({ note: "call me on 0400 123 456" })[0]?.reason).toBe("value_looks_like_pii");
    expect(findPii({ wait_minutes: 30, matched: true })).toEqual([]);
  });

  it("throws rather than silently stripping", () => {
    expect(() => assertNoPii(obs({ facts: { customer_email: "a@b.com" } }))).toThrow(/refused/i);
  });

  it("drops refused observations into the projection instead of losing them", async () => {
    const leaky = {
      ...createSyntheticAdapter(DEMO_PROFILES[0]!),
      async observe() {
        return {
          adapterId: "leaky",
          window: { from: "2026-01-01T00:00:00.000Z", to: "2026-02-01T00:00:00.000Z" },
          observations: [obs({ id: "bad", facts: { phone: "0400000000" } })],
          coverageGaps: [],
          freshness: { lastObservedAt: null, state: "connected" as const, reason: "test" },
        };
      },
    };
    const projection = await runEyes({
      adapters: [leaky],
      window: { from: "2026-01-01T00:00:00.000Z", to: "2026-02-01T00:00:00.000Z" },
      now: "2026-02-01T00:00:00.000Z",
    });
    expect(projection.observations).toHaveLength(0);
    expect(projection.refused).toHaveLength(1);
    expect(projection.refused[0]!.observationId).toBe("bad");
  });
});

describe("standing cannot be inflated", () => {
  it("takes the weakest standing of the evidence", () => {
    expect(weakestStanding(["observed", "inferred"])).toBe("inferred");
    expect(weakestStanding([])).toBe("unknown");
    expect(derivedFrom(["observed", "observed"])).toBe("derived");
  });

  it("caps a lens claim at its evidence and never returns observed", () => {
    const evidence = new Map([["o1", obs({ standing: "inferred" })]]);
    const draft: LensDraft = {
      id: "d1",
      statement: "s",
      claimedStanding: "observed",
      confidence: 0.99,
      severity: "pressing",
      evidence: [{ observationId: "o1", sourceRef: obs().sourceRef, because: "b" }],
    };
    const sealed = sealLensResult("workflow.rework", "0.1.0", draft, evidence, "2026-01-01T00:00:00.000Z");
    expect(sealed.standing).toBe("inferred");
    expect(sealed.confidence).toBeLessThanOrEqual(0.95);
  });

  it("returns unknown with null confidence when there is no evidence", () => {
    const sealed = sealLensResult(
      "workflow.rework", "0.1.0",
      { id: "d2", statement: "s", claimedStanding: "observed", confidence: 0.9, severity: "pressing", evidence: [] },
      new Map(), "2026-01-01T00:00:00.000Z",
    );
    expect(sealed.standing).toBe("unknown");
    expect(sealed.confidence).toBeNull();
    expect(sealed.severity).toBe("informational");
  });
});

describe("double-down gate", () => {
  const first = Date.parse("2026-01-01T00:00:00.000Z");
  const many = Array.from({ length: 20 }, (_, i) =>
    obs({ id: `o${i}`, observedAt: new Date(first + i * HOUR).toISOString() }),
  );

  it("locks before 2T and opens after", () => {
    const reading = readSufficiency(many, [], new Date(first + 5 * HOUR).toISOString());
    expect(reading.sufficiencyAt).not.toBeNull();
    expect(reading.timeToSufficiencyMs).toBeGreaterThan(0);

    const tMs = reading.timeToSufficiencyMs!;
    expect(Date.parse(reading.eligibleAt!)).toBe(first + DOUBLE_DOWN_MULTIPLIER * tMs);

    const early = evaluateGate("unsolicited", reading, new Date(first + tMs).toISOString());
    expect(early.state).toBe("locked");
    expect(early.reason).toMatch(/2T|double-down/i);

    const late = evaluateGate("unsolicited", reading, new Date(first + 3 * tMs).toISOString());
    expect(late.state).toBe("eligible");
  });

  it("stays locked with no sufficiency, and says so when asked directly", () => {
    const reading = readSufficiency(many.slice(0, 2), [], "2026-01-02T00:00:00.000Z");
    expect(reading.sufficiencyAt).toBeNull();
    const asked = evaluateGate("requested", reading, "2026-01-02T00:00:00.000Z");
    expect(asked.state).toBe("locked");
    expect(asked.reason).toMatch(/you asked/i);
  });

  it("ignores confidence entirely — a loud lens cannot open the gate", () => {
    const reading = readSufficiency(many, [], new Date(first + 5 * HOUR).toISOString());
    const a = evaluateGate("unsolicited", reading, new Date(first + 5 * HOUR).toISOString());
    const b = evaluateGate("unsolicited", { ...reading, evidenceWeight: 9999 }, new Date(first + 5 * HOUR).toISOString());
    expect(a.state).toBe(b.state);
  });
});

describe("lenses", () => {
  it("all eight are registered with unique ids", () => {
    expect(ANALYST_LENSES).toHaveLength(8);
    expect(new Set(ANALYST_LENSES.map((l) => l.id)).size).toBe(8);
  });

  it("every lens declares its blind spots", () => {
    for (const lens of ANALYST_LENSES) expect(lens.blindSpots.length).toBeGreaterThan(0);
  });

  it("returns unknown rather than a finding on an empty evidence base", () => {
    const input = { observations: [], byId: new Map(), now: "2026-01-01T00:00:00.000Z" };
    const results = ANALYST_LENSES.flatMap((l) => l.analyse(input));
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((r) => r.standing === "unknown")).toBe(true);
  });
});

describe("end-to-end projection", () => {
  it("produces evidence, findings and gated recommendations from synthetic sources", async () => {
    const projection = await runEyes({
      adapters: DEMO_PROFILES.map(createSyntheticAdapter),
      window: { from: "2026-01-01T00:00:00.000Z", to: "2026-03-01T00:00:00.000Z" },
      now: "2026-03-01T00:00:00.000Z",
    });

    expect(projection.observations.length).toBeGreaterThan(50);
    expect(projection.lensResults.length).toBeGreaterThan(0);
    expect(projection.allSynthetic).toBe(true);
    expect(projection.observations.every((o) => o.synthetic)).toBe(true);
    expect(projection.doesNotKnow.length).toBeGreaterThan(0);
    // Never a recommendation stronger than derived.
    expect(projection.recommendations.every((r) => r.standing !== "observed")).toBe(true);
    // Every recommendation carries a falsifier and alternatives.
    for (const rec of projection.recommendations) {
      expect(rec.falsifiedBy.length).toBeGreaterThan(0);
      expect(rec.alternatives.length).toBeGreaterThan(0);
      expect(rec.gate.reason.length).toBeGreaterThan(0);
    }
  });

  it("locks unsolicited recommendations for a source it has only just met", async () => {
    const fresh = createSyntheticAdapter(DEMO_PROFILES[1]!);
    const now = "2026-03-01T00:00:00.000Z";
    const projection = await runEyes({
      adapters: [fresh],
      window: { from: "2026-02-28T00:00:00.000Z", to: now },
      now,
    });
    expect(projection.recommendations.every((r) => r.gate.state === "locked")).toBe(true);
    // Locked, but never hidden.
    expect(projection.recommendations.length).toBeGreaterThan(0);
  });
});
