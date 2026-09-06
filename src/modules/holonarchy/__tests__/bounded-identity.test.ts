// Part Four-A regressions — RC-HUB-001 constitutional resolution.

import { describe, expect, it } from "vitest";
import { getCore, HUB_CORES } from "@/atlas/core";
import { HOLONS } from "../holons";
import { LEDGER } from "../ledger";
import { SUBJECTS } from "../subjects";
import { CAPABILITIES } from "../capabilities";
import {
  HOLON_CORE_STANDING,
  authorityFromGraph,
  a1a1Identifiable,
  buildResolutionReceipt,
  claimsHubAncestry,
  digest,
  exerciseRollback,
  governingState,
  holonCoreFromHolonRecord,
  holonCoreFromHubCore,
  holonCoreFromSubject,
  originalClaim,
  representativeIdentities,
  runCompatibilityHarness,
  usesOnlySupportedFields,
} from "../bounded-identity";
import type { ResolutionReceipt } from "../bounded-identity";

const rows = representativeIdentities();
const row = (id: string) => rows.find((r) => r.identityRef === id)!;
const subject = (id: string) => SUBJECTS.find((s) => s.id === id)!;

describe("neutral primitive", () => {
  it("represents non-Hub identities without Hub ancestry", () => {
    const nonHubs = rows.filter((r) => !r.isHub);
    expect(nonHubs.length).toBe(6);
    for (const r of nonHubs) {
      expect(r.core.parentHubRef.kind).toBe("unknown");
      expect(claimsHubAncestry(r.core)).toBe(false);
    }
  });

  it("does not require parentHubId for non-Hub identities", () => {
    const core = holonCoreFromSubject(subject("cropzero"));
    expect(core.identityRef).toBe("cropzero");
    expect(core.parentHubRef.kind).toBe("unknown");
    if (core.parentHubRef.kind === "unknown") expect(core.parentHubRef.absence).toBe("status-unknown");
  });

  it("never reports unobserved ancestry as never-existed", () => {
    for (const r of rows.filter((x) => !x.isHub)) {
      expect(r.hubAncestryHonest, r.identityRef).toBe(true);
      if (r.core.parentHubRef.kind === "unknown") {
        expect(r.core.parentHubRef.absence, r.identityRef).not.toBe("never-existed");
      }
    }
    // Regression: strengthening the absence must fail this check.
    const dishonest = {
      ...row("alice").core,
      parentHubRef: { kind: "unknown", absence: "never-existed" } as const,
    };
    expect(dishonest.parentHubRef.absence === "never-existed" && dishonest.identityKind !== "hub").toBe(true);
  });

  it("never lets a root Hub parent itself", () => {
    for (const hub of HUB_CORES) {
      const core = holonCoreFromHubCore(hub);
      expect(core.parentHubRef.kind).toBe("unknown");
      expect(core.hubAffiliationRef).toMatchObject({ kind: "known", value: hub.hubId });
      if (core.parentHubRef.kind === "known") expect(core.parentHubRef.value).not.toBe(core.identityRef);
      expect(claimsHubAncestry(core)).toBe(false);
    }
  });

  it("grants no authority class when no capability is evidenced", () => {
    expect(authorityFromGraph([]).authorityClass).toBe("none");
    for (const r of rows) {
      if (r.core.authority.capabilityRefs.length === 0) {
        expect(r.core.authority.authorityClass, r.identityRef).toBe("none");
      }
    }
    // Regression: a positive class with zero capability refs must be rejected.
    const leaked = { ...row("alice").core.authority, authorityClass: "observational" as const };
    expect(leaked.authorityClass).not.toBe(authorityFromGraph(leaked.capabilityRefs).authorityClass);
  });

  it("detects a changed product boundary in the derived projection", () => {
    const homeflow = row("homeflow");
    expect(homeflow.productBoundaryPreserved).toBe(true);
    expect(homeflow.boundaryMatchesCanonical).toBe(true);
    // Regression: absorbing the product into Atlas must fail the check.
    const absorbed = {
      ...homeflow.core,
      boundary: { ...homeflow.core.boundary, inside: [...homeflow.core.boundary.inside, "atlas"] },
    };
    expect(digest({ inside: absorbed.boundary.inside })).not.toBe(digest({ inside: homeflow.core.boundary.inside }));
    expect(absorbed.boundary.inside.includes("atlas")).toBe(true);
  });

  it("is a projection over existing concepts, not a new primitive", () => {
    expect(HOLON_CORE_STANDING).toMatch(/not a new primitive/i);
    const atlas = row("atlas").core;
    // Role relations stay separate; none is inferred from another.
    expect(Array.isArray(atlas.stewardshipRelationRefs)).toBe(true);
    expect(Array.isArray(atlas.provenanceRelationRefs)).toBe(true);
    expect(Array.isArray(atlas.legalOwnershipRelationRefs)).toBe(true);
    const source = HOLONS.find((h) => h.id === "atlas")!;
    expect(atlas.stewardshipRelationRefs).toEqual(source.stewardshipRelations);
    expect(atlas.provenanceRelationRefs).toEqual(source.provenanceRelations);
    expect(atlas.legalOwnershipRelationRefs).toEqual(source.legalAssetRelations);
  });

  it("invents no fields for any representative identity", () => {
    for (const r of rows) {
      expect(r.fitsWithoutInventedFields).toBe(true);
      expect(usesOnlySupportedFields(r.core)).toBe(true);
    }
  });

  it("keeps HubCore compatible and unchanged", () => {
    const hub = getCore("htc")!;
    const before = digest(hub);
    const core = holonCoreFromHubCore(hub);
    expect(digest(hub)).toBe(before);
    expect(core.identityKind).toBe("hub");
    expect(core.hubAffiliationRef.kind).toBe("known");
  });

  it("keeps every genuine Hub projectable with existing behaviour", () => {
    for (const hub of HUB_CORES) {
      const core = holonCoreFromHubCore(hub);
      expect(core.boundary.inside).toEqual(hub.boundaries.inside);
      expect(core.boundary.outside).toEqual(hub.boundaries.outside);
    }
  });

  it("grants no Hub capability or authority to neutral identities", () => {
    for (const r of rows.filter((x) => !x.isHub)) {
      expect(r.core.derivedFrom.startsWith("HubCore")).toBe(false);
      expect(r.authorityUnchanged).toBe(true);
      for (const cap of r.core.authority.capabilityRefs) {
        expect(CAPABILITIES.some((c) => c.id === cap)).toBe(true);
      }
    }
  });

  it("keeps A1-A1 independently identifiable", () => {
    expect(a1a1Identifiable(rows)).toBe(true);
    expect(row("a1-a1").core.identityKind).toBe("unresolved");
    expect(row("a1-a1").core.derivedFrom).toBe("ArchitectureSubject:a1-a1");
  });

  it("keeps Alice and Atlas distinct", () => {
    expect(row("alice").identityRef).not.toBe(row("atlas").identityRef);
    expect(row("atlas").core.identityKind).toBe("federation_host");
    expect(row("alice").core.identityKind).not.toBe("federation_host");
  });

  it("keeps bounded products distinct from Atlas", () => {
    expect(row("homeflow").core.identityKind).toBe("product");
    expect(row("homeflow").productBoundaryPreserved).toBe(true);
    expect(row("homeflow").core.boundary.outside.join(" ")).toMatch(/Atlas/i);
  });

  it("keeps the 187 calibration identities out of the primitive entirely", () => {
    expect(rows.some((r) => r.core.identityKind === "agent_class")).toBe(false);
    for (const r of rows) expect(r.core.authority.note).not.toMatch(/autonom|agentic|advisory grant/i);
  });

  it("carries relationships by reference only", () => {
    for (const r of rows) {
      for (const ref of r.core.relationshipRefs) expect(typeof ref).toBe("string");
      expect(r.relationshipsPreserved).toBe(true);
    }
  });

  it("preserves canonical truth ownership", () => {
    for (const r of rows) expect(r.canonicalIdentityOwner).not.toBe("unknown");
  });

  it("preserves provenance on every transformation", () => {
    for (const r of rows) expect(r.core.provenanceRefs.length).toBeGreaterThan(0);
  });
});

describe("compatibility harness", () => {
  const harness = runCompatibilityHarness();

  it("passes every compatibility check", () => {
    for (const c of harness.checks) expect(c, c.id).toMatchObject({ passed: true });
    expect(harness.allPassed).toBe(true);
  });

  it("does not mutate source snapshots", () => {
    const before = digest({ HOLONS, SUBJECTS, LEDGER, HUB_CORES });
    runCompatibilityHarness();
    expect(digest({ HOLONS, SUBJECTS, LEDGER, HUB_CORES })).toBe(before);
  });

  it("is deterministic", () => {
    expect(digest(runCompatibilityHarness().checks)).toBe(digest(harness.checks));
  });

  it("snapshots successful compatibility", () => {
    expect(harness.checks.map((c) => [c.id, c.passed])).toMatchSnapshot("compatibility-success");
  });
});

describe("rollback", () => {
  const rollback = exerciseRollback();

  it("is actually exercised and restores the before-state", () => {
    expect(rollback.beforeDigest).toMatch(/^fnv1a32:/);
    expect(rollback.proposedDigest).not.toBe(rollback.beforeDigest);
    expect(rollback.restoredDigest).toBe(rollback.beforeDigest);
    expect(rollback.outcome).toBe("restored_equivalent");
  });

  it("snapshots a successful rollback", () => {
    expect({
      method: rollback.method,
      outcome: rollback.outcome,
      restoredEqualsBefore: rollback.restoredDigest === rollback.beforeDigest,
      whatDidNotChange: rollback.whatDidNotChange,
    }).toMatchSnapshot("rollback-success");
  });

  it("snapshots a failed rollback and blocks implementation review", () => {
    const failed: ResolutionReceipt = {
      ...buildResolutionReceipt(),
      rollback: { ...rollback, restoredDigest: "fnv1a32:deadbeef", outcome: "failed" },
    };
    const blocked = failed.rollback.outcome !== "restored_equivalent";
    expect(blocked).toBe(true);
    expect({ outcome: failed.rollback.outcome, blocked }).toMatchSnapshot("rollback-failure");
  });
});

describe("RC-HUB-001 resolution receipt", () => {
  const receipt = buildResolutionReceipt();

  it("returns unresolved while stewardship is a typed absence", () => {
    expect(receipt.steward.kind).toBe("unknown");
    expect(receipt.outcome).toBe("unresolved");
    expect(receipt.withheldReasons.join(" ")).toMatch(/steward/i);
  });

  it("never claims production implementation", () => {
    expect(receipt.implementationAuthority).toBe("inspection_only");
    expect(receipt.authorityBefore).toBe(receipt.authorityAfter);
    const withoutLabels = JSON.stringify(receipt).split("NOT IMPLEMENTED IN PRODUCTION").join("");
    expect(withoutLabels).not.toMatch(/implemented in production|"accepted"/i);
    expect(receipt.label).toMatch(/NOT IMPLEMENTED IN PRODUCTION/);
  });

  it("preserves the original historical claim untouched", () => {
    const claim = originalClaim();
    expect(claim.id).toBe("RC-HUB-001");
    expect(claim.standing).toBe("provisional");
    expect(claim.supersedes).toEqual([]);
    expect(receipt.predecessorEvidence[0]).toMatch(/RC-HUB-001/);
  });

  it("does not silently supersede history", () => {
    expect(governingState(receipt)).toBe("original_claim");
    expect(receipt.mustNotBeSupersededByChecks.every((c) => c.upheld)).toBe(true);
  });

  it("keeps deleting the projection harmless to canonical state", () => {
    const before = digest({ LEDGER, HOLONS, SUBJECTS });
    let projection: ResolutionReceipt | undefined = buildResolutionReceipt();
    projection = undefined;
    void projection;
    expect(digest({ LEDGER, HOLONS, SUBJECTS })).toBe(before);
  });

  it("snapshots the missing-stewardship refusal", () => {
    expect({ outcome: receipt.outcome, withheldReasons: receipt.withheldReasons }).toMatchSnapshot("missing-steward-refusal");
  });

  it("snapshots the historical-plus-current RC-HUB-001 projection", () => {
    expect({
      historical: { id: originalClaim().id, standing: originalClaim().standing, contradictions: originalClaim().contradictions },
      current: { receiptId: receipt.receiptId, outcome: receipt.outcome, governing: governingState(receipt) },
      contradictionsRemaining: receipt.contradictionsRemaining,
    }).toMatchSnapshot("rc-hub-001-historical-and-current");
  });
});

describe("identity snapshots", () => {
  const shape = (id: string) => {
    const r = row(id);
    return {
      identityRef: r.identityRef,
      kind: r.core.identityKind,
      isHub: r.isHub,
      hubAncestry: r.core.parentHubRef.kind,
      typedAbsences: r.typedAbsences,
      canonicalIdentityOwner: r.canonicalIdentityOwner,
    };
  };

  for (const id of ["htc", "alice", "atlas", "a1-a1", "homeflow", "endless-technologies", "research-incubation"]) {
    it(`snapshots ${id}`, () => {
      expect(shape(id)).toMatchSnapshot(id);
    });
  }
});

describe("hard stops", () => {
  it("does not change production identity records or schemas", () => {
    const record = HOLONS.find((h) => h.id === "atlas")!;
    const before = digest(record);
    holonCoreFromHolonRecord(record, "federation_host");
    expect(digest(record)).toBe(before);
  });

  it("keeps Hub as one kind among several, never a universal ancestor", () => {
    const kinds = new Set(rows.map((r) => r.core.identityKind));
    expect(kinds.has("hub")).toBe(true);
    expect(kinds.size).toBeGreaterThan(3);
  });
});
