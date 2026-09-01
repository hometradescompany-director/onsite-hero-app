import { describe, expect, it } from "vitest";

import {
  CAPABILITIES,
  CONTRADICTIONS,
  HOLONS,
  LEDGER,
  MIGRATION,
  PROJECTIONS,
  RELATIONSHIPS,
  SERVICES,
  SUBJECTS,
  UNRESOLVED_QUESTIONS,
  buildSnapshot,
  claimsGrantingImplementation,
  contradictionWeight,
  executableMigrationItems,
  implicitAuthorityEdges,
  orphanHolons,
  promotionViolations,
  rankedContradictions,
  servicesWithoutCapability,
  snapshotSummary,
  unprovenancedEdges,
  unstewardedCapabilities,
  unsupportedRealityClaims,
  unwrittenPromotions,
} from "..";

describe("snapshot integrity", () => {
  it("assembles without inventing entries", () => {
    const s = buildSnapshot();
    expect(s.name).toBe("ObservedHolonCapabilityGraphSnapshot");
    expect(s.version).toBe("v0.1");
    expect(s.subjects.length).toBeGreaterThanOrEqual(20);
    expect(s.generatedFrom.length).toBeGreaterThan(0);
  });

  it("reports a summary derived from the parts", () => {
    const sum = snapshotSummary();
    expect(sum.subjects).toBe(SUBJECTS.length);
    expect(sum.holons).toBe(HOLONS.length);
    expect(sum.capabilities).toBe(CAPABILITIES.length);
    expect(sum.unresolvedQuestions).toBe(UNRESOLVED_QUESTIONS.length);
  });

  it("uses unique ids across every collection", () => {
    for (const list of [SUBJECTS, HOLONS, RELATIONSHIPS, CAPABILITIES, SERVICES, LEDGER, CONTRADICTIONS, MIGRATION, UNRESOLVED_QUESTIONS]) {
      const ids = (list as { id: string }[]).map((x) => x.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});

describe("inspection-only invariant", () => {
  it("grants no implementation authority in the ledger", () => {
    expect(claimsGrantingImplementation()).toEqual([]);
  });

  it("has no executable migration items", () => {
    expect(executableMigrationItems()).toEqual([]);
  });

  it("keeps at least one DO_NOT_TOUCH item covering production", () => {
    expect(MIGRATION.some((m) => m.classification === "DO_NOT_TOUCH")).toBe(true);
  });
});

describe("promotion discipline", () => {
  it("promotes no subject that fails the evidence gate", () => {
    expect(promotionViolations().map((s) => s.id)).toEqual([]);
  });

  it("keeps holons and promoted subjects in parity", () => {
    expect(orphanHolons()).toEqual([]);
    expect(unwrittenPromotions()).toEqual([]);
  });

  it("supports every reality claim with non-prominence evidence", () => {
    expect(unsupportedRealityClaims(SUBJECTS).map((s) => s.id)).toEqual([]);
  });

  it("leaves genuinely unresolved subjects unresolved", () => {
    const unresolved = SUBJECTS.filter((s) => s.currentClassification === "unresolved").map((s) => s.id);
    expect(unresolved).toContain("alice");
    expect(unresolved).toContain("a1-a1");
    expect(HOLONS.map((h) => h.id)).not.toContain("alice");
  });
});

describe("relationships", () => {
  it("grants no implicit authority", () => {
    expect(implicitAuthorityEdges()).toEqual([]);
    expect(RELATIONSHIPS.every((r) => r.authorityGrant.kind === "none")).toBe(true);
  });

  it("provenances every edge", () => {
    expect(unprovenancedEdges()).toEqual([]);
  });

  it("references only known endpoints or capability ids", () => {
    const known = new Set([
      ...SUBJECTS.map((s) => s.id),
      ...CAPABILITIES.map((c) => c.id),
      "htc.jobs-quotes-customers",
      "homeflow.spatial-design",
      "federation.topology",
      "bounded-identity",
    ]);
    for (const r of RELATIONSHIPS) {
      expect(known.has(r.from), `from ${r.from}`).toBe(true);
      expect(known.has(r.to), `to ${r.to}`).toBe(true);
    }
  });
});

describe("capabilities and services", () => {
  it("types stewardship absence rather than defaulting to Atlas", () => {
    const cz = CAPABILITIES.find((c) => c.id === "cap.image.transform")!;
    expect(cz.ownerHolon.kind).toBe("unknown");
    expect(unstewardedCapabilities()).toEqual([]);
  });

  it("binds every service to an existing capability", () => {
    expect(servicesWithoutCapability(CAPABILITIES.map((c) => c.id))).toEqual([]);
  });

  it("keeps one truth owner per capability across many expressions", () => {
    for (const cap of CAPABILITIES) {
      const owners = new Set(SERVICES.filter((s) => s.capabilityRef === cap.id).map((s) => s.truthOwner));
      expect(owners.size).toBeLessThanOrEqual(1);
    }
  });

  it("records commercial standing as eligibility, with blockers when ineligible", () => {
    for (const cap of CAPABILITIES) {
      for (const cs of cap.commercialStanding) {
        if (!cs.eligible) expect(cs.blockers.length).toBeGreaterThan(0);
      }
    }
  });

  it("states a consequence boundary for every authority-bearing capability", () => {
    for (const cap of CAPABILITIES.filter((c) => c.authorityClass === "administrative" || c.authorityClass === "transactional")) {
      expect(cap.purposeEnvelope.length).toBeGreaterThan(0);
    }
  });
});

describe("ledger and contradictions", () => {
  it("states a consequence and resolution conditions for every claim", () => {
    for (const c of LEDGER) {
      expect(c.consequenceIfWrong.length).toBeGreaterThan(10);
      expect(c.resolutionConditions.length).toBeGreaterThan(0);
    }
  });

  it("keeps RC-HUB-001 provisional with evidence on both sides", () => {
    const c = LEDGER.find((x) => x.id === "RC-HUB-001")!;
    expect(c.standing).toBe("provisional");
    expect(c.evidenceFor.length).toBeGreaterThan(0);
    expect(c.evidenceAgainst.length).toBeGreaterThan(0);
  });

  it("ranks constitutional consequence above implementation cost", () => {
    const ranked = rankedContradictions();
    expect(ranked[0]!.ranking.constitutional).toBe(3);
    const cheapLow = contradictionWeight({ constitutional: 0, authority: 0, truthDuplication: 0, continuityLoss: 0, commercial: 0, implementationCost: 0 });
    const costlyHigh = contradictionWeight({ constitutional: 3, authority: 0, truthDuplication: 0, continuityLoss: 0, commercial: 0, implementationCost: 3 });
    expect(costlyHigh).toBeGreaterThan(cheapLow);
  });

  it("links every contradiction claim ref to a real ledger entry", () => {
    const ids = new Set(LEDGER.map((c) => c.id));
    for (const c of CONTRADICTIONS) for (const r of c.claimRefs) expect(ids.has(r)).toBe(true);
  });
});

describe("projections", () => {
  it("carries a caveat on every lens", () => {
    for (const p of PROJECTIONS) expect(p.caveat.length).toBeGreaterThan(10);
  });

  it("marks the hub lens as disputed", () => {
    const hub = PROJECTIONS.find((p) => p.id === "projection.hub-topology")!;
    expect(hub.caveat).toMatch(/RC-HUB-001/);
  });
});
