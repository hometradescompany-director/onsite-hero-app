import { describe, expect, it } from "vitest";
import {
  DEVELOPMENT_TIER_REVIEW,
  evaluateDevelopmentStep,
  isBackdatedWitness,
  permittedStandings,
  HISTORICAL_INGESTION_SEAM,
  type DevelopmentStep,
  type ReviewRecord,
} from "..";

const step = (over: Partial<DevelopmentStep> = {}): DevelopmentStep => ({
  aspect: "doctrine",
  summary: "Record an incubating doctrine article.",
  declaredTier: "incubating",
  proposedBy: "steward-jarrod",
  zone: "internal",
  standing: "observed",
  reversible: true,
  ...over,
});

const PROV = {
  authorityBasis: "appointed steward",
  provenanceRef: "docs/integration/atlas-consolidation-2026-09-11.md",
  recordedAt: "2026-09-11T00:00:00.000Z",
} as const;

const approve = (id: string, independent = true): ReviewRecord => ({
  reviewerId: id,
  position: "approve",
  independent,
  ...PROV,
});

describe("self-provenance epistemic standing", () => {
  it("refuses 'observed' for external retrospective evidence", () => {
    expect(isBackdatedWitness("external", "observed")).toBe(true);
    const out = evaluateDevelopmentStep({
      step: step({ zone: "external", standing: "observed" }),
      reviews: [approve("steward-b")],
    });
    expect(out.permitted).toBe(false);
    expect(out.refusals.some((r) => r.includes("may not claim standing 'observed'"))).toBe(true);
  });

  it("refuses 'observed' for boundary-zone evidence", () => {
    expect(isBackdatedWitness("boundary", "observed")).toBe(true);
    expect(permittedStandings("boundary")).not.toContain("observed");
  });

  it("permits derived and asserted standing outside the internal zone", () => {
    const out = evaluateDevelopmentStep({
      step: step({ zone: "external", standing: "derived" }),
      reviews: [approve("steward-b")],
    });
    expect(out.permitted).toBe(true);
  });

  it("permits 'observed' for internally witnessed runtime evidence", () => {
    expect(isBackdatedWitness("internal", "observed")).toBe(false);
    const out = evaluateDevelopmentStep({ step: step(), reviews: [approve("steward-b")] });
    expect(out.permitted).toBe(true);
  });
});

describe("self-provenance guardian fails closed", () => {
  it("refuses an unrecognised consequence tier", () => {
    const out = evaluateDevelopmentStep({
      // deliberately outside the ladder
      step: step({ declaredTier: "cosmic" as never }),
      reviews: [approve("steward-b")],
    });
    expect(out.permitted).toBe(false);
    expect(out.tier).toBe("unrecognised");
    expect(out.requirement).toBeNull();
    expect(out.reason).toContain("blocked until the required review body exists");
  });

  it("refuses an unrecognised transition aspect", () => {
    const out = evaluateDevelopmentStep({
      step: step({ aspect: "vibes" as never }),
      reviews: [approve("steward-b")],
    });
    expect(out.permitted).toBe(false);
    expect(out.refusals.some((r) => r.includes("Unrecognised self-aspect"))).toBe(true);
  });

  it("refuses when Atlas approves her own step", () => {
    const out = evaluateDevelopmentStep({
      step: step({ proposedBy: "atlas-runtime", proposedByAtlas: true }),
      reviews: [approve("atlas-runtime", false)],
    });
    expect(out.permitted).toBe(false);
    expect(out.refusals.some((r) => r.includes("may not approve her own development step"))).toBe(true);
  });

  it("refuses when the proposer approves their own step", () => {
    const out = evaluateDevelopmentStep({
      step: step(),
      reviews: [approve("steward-jarrod")],
    });
    expect(out.permitted).toBe(false);
    expect(out.refusals.some((r) => r.includes("may not also approve it"))).toBe(true);
  });

  it("refuses when quorum or independence is insufficient", () => {
    const out = evaluateDevelopmentStep({
      step: step({ declaredTier: "external_reach" }),
      reviews: [approve("steward-b")],
    });
    expect(out.permitted).toBe(false);
    expect(out.refusals.some((r) => r.includes("Quorum not met"))).toBe(true);

    const conflicted = evaluateDevelopmentStep({
      step: step({ declaredTier: "external_reach" }),
      reviews: [
        approve("steward-b", false),
        { reviewerId: "steward-c", position: "approve", independent: true, declaredConflicts: ["vendor relationship"], ...PROV },
      ],
    });
    expect(conflicted.permitted).toBe(false);
    expect(conflicted.refusals.some((r) => r.includes("Independence not met"))).toBe(true);
    expect(conflicted.tally.approvals).toBe(2);
    expect(conflicted.tally.independentApprovals).toBe(0);
    expect(conflicted.tally.declaredConflicts).toBe(1);
  });
});

describe("self-provenance guardian never collapses to silent consensus", () => {
  it("preserves dissent, abstention, refusal and missing reviews", () => {
    const out = evaluateDevelopmentStep({
      step: step({ declaredTier: "external_reach" }),
      reviews: [
        approve("steward-b"),
        approve("steward-c"),
        { reviewerId: "steward-d", position: "dissent", independent: true, reason: "reach unclear", ...PROV },
        { reviewerId: "steward-e", position: "abstain", independent: true, ...PROV },
        { reviewerId: "steward-f", position: "refuse", independent: true, ...PROV },
        { reviewerId: "steward-g", position: "missing", independent: true },
      ],
    });
    expect(out.permitted).toBe(false);
    expect(out.tally).toMatchObject({
      approvals: 2,
      independentApprovals: 2,
      dissents: 1,
      abstentions: 1,
      refusals: 1,
      missing: 1,
    });
    expect(out.refusals.some((r) => r.includes("refusal"))).toBe(true);
    // Unratified dissent is preserved as evidence, not an automatic veto.
    expect(out.satisfied.some((r) => r.includes("dissent"))).toBe(true);
    expect(out.refusals.some((r) => r.includes("missing"))).toBe(true);
    expect(out.satisfied.some((s) => s.includes("abstention"))).toBe(true);
  });
});

describe("self-provenance consequence ladder", () => {
  it("satisfies the low tier with the declared steward review", () => {
    const out = evaluateDevelopmentStep({ step: step(), reviews: [approve("steward-b")] });
    expect(out.permitted).toBe(true);
    expect(out.requirement).toEqual(DEVELOPMENT_TIER_REVIEW.get("incubating"));
  });

  it("requires a stronger independent burden as consequence rises", () => {
    const reach = DEVELOPMENT_TIER_REVIEW.get("external_reach")!;
    const societal = DEVELOPMENT_TIER_REVIEW.get("societal")!;
    expect(societal.quorum).toBeGreaterThan(reach.quorum);
    expect(societal.independentApprovals).toBeGreaterThan(reach.independentApprovals);
    expect(societal.requiresConstitutedPanel).toBe(true);

    const out = evaluateDevelopmentStep({
      step: step({ declaredTier: "autonomous_or_economic" }),
      reviews: [approve("a"), approve("b"), approve("c")],
    });
    expect(out.permitted).toBe(false);
    expect(out.refusals.some((r) => r.includes("No constituted independent review body is evidenced"))).toBe(true);
  });
});

describe("self-provenance guardian is judgement-only", () => {
  it("is pure: same input, same output, no mutation of the input", () => {
    const input = { step: step(), reviews: [approve("steward-b")] } as const;
    const a = evaluateDevelopmentStep(input);
    const b = evaluateDevelopmentStep(input);
    expect(a).toEqual(b);
    expect(input.reviews).toHaveLength(1);
    expect(a).not.toHaveProperty("granted");
  });

  it("keeps the historical ingestion seam declared-only", () => {
    expect(HISTORICAL_INGESTION_SEAM.status).toBe("declared_only");
    expect(HISTORICAL_INGESTION_SEAM.retainsSourceMedia).toBe(false);
    expect(HISTORICAL_INGESTION_SEAM.neverClaims).toBe("observed");
  });
});
