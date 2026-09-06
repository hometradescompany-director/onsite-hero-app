import { describe, expect, it } from "vitest";

import {
  CAPABILITIES,
  HOLONS,
  LEDGER,
  MIGRATION,
  RELATIONSHIPS,
  SERVICES,
  buildSnapshot,
  rehearsal,
} from "..";
import { HOLON_TEMPLATES } from "@/modules/holons";
import { validateWisdomEligibility } from "@/modules/saint-nick";
import type { MigrationItem } from "../types";
import { absent, declared } from "../types";

const AT = rehearsal.DEMONSTRATION_REHEARSAL_AT;
const run = () => rehearsal.rehearseMigration({ rehearsedAt: AT });

const src = (source: string) => ({ source, confidence: "observed" as const });
const ev = (id: string, source: string, note: string) => ({ id, source, note, confidence: "observed" as const });

function baseItem(over: Partial<MigrationItem>): MigrationItem {
  return {
    id: "mig.test",
    classification: "RECONCILE",
    subjects: ["atlas"],
    whatChanges: "Document a mapping.",
    why: "Two vocabularies coexist.",
    evidence: [ev("e.t", "src/test", "note")],
    architecturalLayerAffected: "policy",
    truthOwnerBefore: declared("atlas", src("src/atlas/core.ts")),
    truthOwnerAfter: declared("atlas", src("src/atlas/core.ts")),
    backwardsCompatibility: "Additive.",
    dependencies: [],
    runtimeRisk: "none",
    rollbackStrategy: "Revert the document.",
    unresolvedQuestions: [],
    implementationAuthority: "inspection_only",
    ...over,
  };
}

describe("rehearsal determinism and purity", () => {
  it("is deterministic for the same clock input", () => {
    expect(JSON.stringify(run())).toBe(JSON.stringify(run()));
  });

  it("does not mutate the source snapshots", () => {
    const before = JSON.stringify(buildSnapshot());
    run();
    expect(JSON.stringify(buildSnapshot())).toBe(before);
  });

  it("deleting the rehearsal output leaves canonical state intact", () => {
    const counts = [MIGRATION.length, LEDGER.length, CAPABILITIES.length, SERVICES.length, RELATIONSHIPS.length, HOLONS.length];
    let r: unknown = run();
    r = null;
    expect(r).toBeNull();
    expect([MIGRATION.length, LEDGER.length, CAPABILITIES.length, SERVICES.length, RELATIONSHIPS.length, HOLONS.length]).toEqual(counts);
  });

  it("emits nothing and never rises above inspection", () => {
    const r = run();
    expect(r.emits).toEqual([]);
    expect(r.implementationAuthority).toBe("inspection_only");
    for (const receipt of r.receipts) {
      expect(receipt.authorityBefore).toBe("inspection_only");
      expect(receipt.authorityAfter).toBe("inspection_only");
    }
  });

  it("produces exactly one receipt per migration item", () => {
    const r = run();
    expect(r.receipts).toHaveLength(MIGRATION.length);
    expect(new Set(r.receipts.map((x) => x.migrationItemId)).size).toBe(MIGRATION.length);
  });

  it("never uses 'accepted' as an outcome", () => {
    for (const receipt of run().receipts) {
      expect(receipt.outcome).not.toBe("accepted");
      expect(["safe_for_later_review", "deferred", "rejected_with_reason", "unresolved"]).toContain(receipt.outcome);
    }
  });
});

describe("hard stops fail closed", () => {
  const outcomeOf = (item: MigrationItem) =>
    rehearsal.rehearseMigration({ rehearsedAt: AT, migration: [item] }).receipts[0]!;

  it("rejects duplicated truth ownership", () => {
    const r = outcomeOf(baseItem({ id: "mig.dup", truthOwnerAfter: declared("htc", src("x")) }));
    expect(r.outcome).toBe("rejected_with_reason");
    expect(r.withheldReasons.map((w) => w.code)).toContain("TRUTH_OWNERSHIP_DUPLICATED");
  });

  it("cannot turn unknown ownership into a safe item", () => {
    const r = outcomeOf(baseItem({ id: "mig.unk", truthOwnerAfter: absent("not-yet-declared", "no owner") }));
    expect(r.outcome).toBe("unresolved");
  });

  it("refuses missing provenance", () => {
    const r = outcomeOf(baseItem({ id: "mig.noev", evidence: [] }));
    expect(r.outcome).toBe("rejected_with_reason");
    expect(r.withheldReasons.map((w) => w.code)).toContain("PROVENANCE_MISSING_OR_LOST");
  });

  it("enforces mustNotBeSupersededBy", () => {
    const r = outcomeOf(
      baseItem({
        id: "mig.super",
        classification: "MERGE",
        subjects: ["hub-core"],
        whatChanges: "Retire and supersede the Hub claim.",
      }),
    );
    expect(r.outcome).toBe("rejected_with_reason");
    expect(r.withheldReasons.map((w) => w.code)).toContain("MUST_NOT_BE_SUPERSEDED_VIOLATED");
    expect(r.mustNotBeSupersededByChecks.every((c) => !c.held)).toBe(true);
  });

  it("preserves A1-A1 against removal, absorption or silent rename", () => {
    for (const classification of ["MERGE", "RENAME", "REMOVE_IMPLEMENTATION_ONLY"] as const) {
      const r = outcomeOf(baseItem({ id: `mig.a1a1.${classification}`, classification, subjects: ["a1-a1"] }));
      expect(r.outcome).toBe("rejected_with_reason");
      expect(r.withheldReasons.map((w) => w.code)).toContain("A1A1_WOULD_BE_LOST");
    }
  });

  it("refuses advisory or autonomous capability for calibration identities", () => {
    const r = outcomeOf(
      baseItem({
        id: "mig.calib",
        whatChanges: "Let the 187 professional identities act as autonomous advisory agents.",
      }),
    );
    expect(r.outcome).toBe("rejected_with_reason");
    expect(r.withheldReasons.map((w) => w.code)).toContain("CALIBRATION_IDENTITY_WOULD_GAIN_AUTHORITY");
  });

  it("refuses collapsing a product boundary into Atlas", () => {
    const r = outcomeOf(baseItem({ id: "mig.collapse", classification: "MERGE", subjects: ["atlas", "homeflow"] }));
    expect(r.withheldReasons.map((w) => w.code)).toContain("PRODUCT_BOUNDARY_WOULD_COLLAPSE");
    expect(r.outcome).toBe("rejected_with_reason");
  });

  it("refuses a projection becoming a truth owner", () => {
    const r = outcomeOf(
      baseItem({ id: "mig.proj", architecturalLayerAffected: "projection", truthOwnerAfter: declared("homeflow", src("x")) }),
    );
    expect(r.withheldReasons.map((w) => w.code)).toContain("PROJECTION_WOULD_BECOME_TRUTH_OWNER");
  });

  it("refuses reading a relationship as permission", () => {
    const r = outcomeOf(
      baseItem({ id: "mig.perm", whatChanges: "Use the federation relationship to grant permission to read jobs." }),
    );
    expect(r.withheldReasons.map((w) => w.code)).toContain("RELATIONSHIP_INTERPRETED_AS_PERMISSION");
  });

  it("keeps deferred seeds deferred", () => {
    const r = outcomeOf(baseItem({ id: "mig.seed", subjects: ["threshold-guardian"] }));
    expect(r.outcome).not.toBe("safe_for_later_review");
    expect(r.withheldReasons.map((w) => w.code)).toContain("DEFERRED_SEED_WOULD_ACTIVATE");
  });

  it("defers when rollback is absent", () => {
    const r = outcomeOf(baseItem({ id: "mig.norollback", rollbackStrategy: "Not applicable." }));
    expect(r.withheldReasons.map((w) => w.code)).toContain("ROLLBACK_ABSENT_OR_UNTESTABLE");
    expect(r.outcome).toBe("deferred");
  });

  it("refuses PII crossing a boundary and unapproved schema change", () => {
    const pii = outcomeOf(baseItem({ id: "mig.pii", whatChanges: "Copy the customer email address across the boundary." }));
    expect(pii.withheldReasons.map((w) => w.code)).toContain("PII_WOULD_CROSS_BOUNDARY");
    const schema = outcomeOf(baseItem({ id: "mig.schema", whatChanges: "Requires a create table statement." }));
    expect(schema.withheldReasons.map((w) => w.code)).toContain("UNAPPROVED_SCHEMA_CHANGE_REQUIRED");
  });

  it("cannot mark a safe item without validation observing the benefit", () => {
    for (const receipt of run().receipts) {
      if (receipt.outcome === "safe_for_later_review") {
        expect(receipt.validationMethod).not.toMatch(/not applicable/i);
        expect(receipt.rollbackMethod.trim().length).toBeGreaterThan(0);
      }
    }
  });
});

describe("ordering", () => {
  it("orders prerequisites before dependants", () => {
    const { ordering } = run();
    for (const entry of ordering.ordered) {
      for (const pre of entry.prerequisites) {
        const p = ordering.ordered.find((e) => e.migrationItemId === pre);
        expect(p?.position ?? Infinity).toBeLessThan(entry.position!);
      }
    }
  });

  it("preserves a cycle rather than inventing an ordering", () => {
    const cyclic: MigrationItem[] = [
      baseItem({ id: "mig.a", dependencies: ["mig.b"] }),
      baseItem({ id: "mig.b", dependencies: ["mig.a"] }),
    ];
    const o = rehearsal.buildOrdering(cyclic);
    expect(o.refusedToOrder).toBe(true);
    expect(o.cycles.length).toBeGreaterThan(0);
    expect(o.ordered).toHaveLength(0);
    expect(o.unordered).toHaveLength(2);
  });
});

describe("fixtures and projections", () => {
  it("records a typed absence for the unregistered fencing fixture", () => {
    const fencing = run().fixtureCoverage.entries.find((e) => e.expectedIdentity === "Fencing business")!;
    expect(fencing.located).toBe(false);
    expect(fencing.typedAbsence?.absence).toBe("cannot-locate");
    expect(fencing.searchedLocations.length).toBeGreaterThan(0);
    expect(fencing.validWithoutPayload.length).toBeGreaterThan(0);
  });

  it("does not merge, rename or invent fixture identities", () => {
    const names = run().fixtureCoverage.entries.map((e) => e.expectedIdentity);
    expect(names).toEqual(["TestBrush painters", "Fencing business", "TestFlow plumbers", "TestBuilt Property Maintenance"]);
    expect(run().fixtureCoverage.mountedCount).toBe(0);
  });

  it("labels every after-state as hypothetical", () => {
    for (const receipt of run().receipts) {
      expect(receipt.projections.after.label).toBe("PROPOSED REHEARSAL PROJECTION — NOT IMPLEMENTED");
      expect(receipt.projections.before.label).toBeUndefined();
    }
  });
});

describe("boundaries preserved", () => {
  it("keeps every product boundary in the after-state it had before", () => {
    for (const receipt of run().receipts) {
      expect(receipt.projections.after.affectedProductBoundaries).toEqual(
        receipt.projections.before.affectedProductBoundaries,
      );
    }
  });

  it("grants no permission from any relationship edge", () => {
    for (const receipt of run().receipts) {
      for (const envelope of receipt.projections.after.permissionEnvelopes) {
        expect(envelope).toContain("authority none");
      }
    }
  });

  it("keeps all 187 professional identities as templates", () => {
    expect(HOLON_TEMPLATES).toHaveLength(187);
    for (const t of HOLON_TEMPLATES) {
      expect(JSON.stringify(t)).not.toMatch(/autonomous|agentic/i);
    }
  });

  it("Saint Nick still requires explicit accepted eligibility", () => {
    const verdict = validateWisdomEligibility({
      packageId: "pkg.rehearsal",
      title: "t",
      origin: "o",
      acceptedAt: AT,
      stage: "candidate",
      facets: [],
    } as never);
    expect(verdict.eligible).toBe(false);
  });

  it("mutates no production database, schema, event spine or route", () => {
    const r = run();
    expect(r.inputs.every((i) => i.startsWith("src/modules/"))).toBe(true);
    expect(JSON.stringify(r)).not.toMatch(/supabase|insert into|create table/i);
  });
});

describe("snapshots", () => {
  it("captures one receipt per outcome class and the key preservation cases", () => {
    const r = run();
    const pick = (o: string) => r.receipts.find((x) => x.outcome === o);
    const outcomeOf = (item: MigrationItem) =>
      rehearsal.rehearseMigration({ rehearsedAt: AT, migration: [item] }).receipts[0]!;

    expect({
      safe: pick("safe_for_later_review")?.migrationItemId,
      deferred: pick("deferred")?.migrationItemId,
      rejected: pick("rejected_with_reason")?.migrationItemId,
      unresolved: pick("unresolved")?.migrationItemId,
      missingFixture: r.fixtureCoverage.entries.find((e) => !e.located)?.typedAbsence,
      contradictoryOwnership: outcomeOf(
        baseItem({ id: "mig.snap.dup", truthOwnerAfter: declared("htc", src("x")) }),
      ).withheldReasons,
      a1a1: outcomeOf(baseItem({ id: "mig.snap.a1a1", classification: "RENAME", subjects: ["a1-a1"] })).withheldReasons,
      calibration: outcomeOf(
        baseItem({ id: "mig.snap.calib", whatChanges: "Give the 187 professional identities autonomous authority." }),
      ).withheldReasons,
      outcomeCounts: r.outcomeCounts,
    }).toMatchSnapshot();
  });
});

describe("single-snapshot context (no split-brain)", () => {
  it("labels the run a preflight and types post-state simulation as deferred", () => {
    const r = run();
    expect(r.mode).toBe("rehearsal_preflight");
    expect(r.postStateSimulation.status).toBe("deferred");
    expect(r.postStateSimulation.statement).toMatch(/not implemented/i);
  });

  it("evaluates hard stops against the supplied snapshot, not module globals", () => {
    const ctx = rehearsal.resolveContext({ claims: [], contradictions: [] });
    const item = rehearsal
      .resolveContext()
      .migration.find((m) => m.subjects.length > 0)!;
    const withGlobals = rehearsal.evaluateHardStops(item);
    const withEmpty = rehearsal.evaluateHardStops(item, ctx);
    expect(withEmpty.some((f) => f.code === "PROVENANCE_CONTRADICTORY")).toBe(false);
    expect(withEmpty.length).toBeLessThanOrEqual(withGlobals.length);
  });

  it("orders and detects orphans from the same context it was handed", () => {
    const ctx = rehearsal.resolveContext({ migration: [] });
    expect(rehearsal.buildOrdering(undefined, ctx).ordered).toEqual([]);
    const orphans = rehearsal.detectOrphans(ctx);
    expect(orphans.every((o) => o.kind !== "MIGRATION_DEPENDENCY_CYCLE")).toBe(true);
  });
});
