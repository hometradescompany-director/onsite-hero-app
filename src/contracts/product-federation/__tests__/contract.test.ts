// ProductFederationContract/v0 — executable invariants.
import { describe, expect, it } from "vitest";
import { k, u } from "@/modules/software/types";
import {
  ATLAS_HOST_CONTRACT,
} from "@/contracts/atlas-host-contract.v1";
import {
  EDGE_STATES,
  EMBODIMENT_STATES,
  HUMAN_AGENCY_BOUNDARY_CONTRACT,
  HUMAN_AGENCY_EVIDENCE_CONTRACT,
  PRODUCT_FEDERATION_CONTRACT,
  RELATED_CONTRACTS,
  validateFederationDeclaration,
  validateFederationSet,
  type ProductFederationDeclaration,
} from "@/contracts/product-federation/v0";

const prov = { source: "test", confidence: "declared" as const };

function base(over: Partial<ProductFederationDeclaration> = {}): ProductFederationDeclaration {
  return {
    contract: PRODUCT_FEDERATION_CONTRACT,
    softwareId: "example",
    displayName: "Example",
    lovableProjectId: k("proj-1", prov),
    classification: "deep_product_holon",
    embodimentState: "standalone_only",
    canonicalTruthOwner: "product",
    truthOwnerNote: k("Product owns its domain.", prov),
    standalone: {
      state: "implemented",
      entry: k("https://example.test", prov),
      contract: k("example/v1", prov),
      evidence: [{ source: "repo", kind: "code" }],
    },
    atlasMount: {
      state: "unavailable",
      entry: u("never-existed"),
      contract: u("never-existed"),
      evidence: [],
    },
    capabilitiesOffered: [],
    capabilitiesConsumed: [],
    sharedServicesConsumed: [],
    authority: {
      grantsAuthority: false,
      humanAgency: {
        contract: HUMAN_AGENCY_BOUNDARY_CONTRACT,
        evidenceContract: HUMAN_AGENCY_EVIDENCE_CONTRACT,
        requiresPersonalDataControl: true,
        requiresPortableExit: true,
        requiresProviderChoice: true,
        observedBehaviorGrantsAuthority: false,
        requiresCognitiveLiberty: true,
        requiresPurposeBoundPersonalization: true,
      },
      atlasMayNot: [],
      productMayNot: [],
    },
    provenance: { attribution: k("test", prov), pseudonymousOnly: true, supersedes: [] },
    eventHandoff: { contracts: [], direction: "none", idempotency: u("never-existed") },
    health: u("status-unknown"),
    compatibility: u("not-yet-declared"),
    releaseStatus: "internal",
    lineage: [],
    uncertainty: [],
    ...over,
  };
}

describe("contract shape", () => {
  it("declares the required embodiment states", () => {
    expect([...EMBODIMENT_STATES]).toEqual([
      "standalone_only",
      "nested_only",
      "dual_embodiment",
      "fused_pending_extraction",
      "prototype",
      "historical",
      "tooling",
      "declared_planned",
    ]);
  });

  it("declares the required edge states", () => {
    expect([...EDGE_STATES]).toEqual([
      "declared",
      "implemented",
      "tested",
      "degraded",
      "unavailable",
      "unknown",
    ]);
  });

  it("references AtlasHostContract/v1 without replacing it", () => {
    expect(RELATED_CONTRACTS.atlasHost).toBe(ATLAS_HOST_CONTRACT);
    expect(PRODUCT_FEDERATION_CONTRACT).not.toBe(ATLAS_HOST_CONTRACT);
  });

  it("accepts a well-formed declaration", () => {
    expect(validateFederationDeclaration(base())).toEqual([]);
  });
});

describe("invariants", () => {
  it("refuses Atlas as truth owner for a deep product holon", () => {
    const v = validateFederationDeclaration(base({ canonicalTruthOwner: "atlas" }));
    expect(v.map((x) => x.rule)).toContain("single-truth");
  });

  it("refuses a capability verb outside the narrow vocabulary", () => {
    const v = validateFederationDeclaration(
      // @ts-expect-error deliberately outside the union
      base({ capabilitiesConsumed: [{ verb: "write", scope: "everything" }] }),
    );
    expect(v.map((x) => x.rule)).toContain("no-authority");
  });

  it("refuses an authority-granting edge", () => {
    const v = validateFederationDeclaration(
      // @ts-expect-error grantsAuthority is structurally pinned false
      base({ authority: { grantsAuthority: true, atlasMayNot: [], productMayNot: [] } }),
    );
    expect(v.map((x) => x.rule)).toContain("no-authority");
  });

  it("accepts the human-agency boundary when every guarantee is pinned", () => {
    expect(validateFederationDeclaration(base())).toEqual([]);
  });

  it("refuses a human-agency boundary that points at an unexpected evidence contract", () => {
    const d = base();
    const v = validateFederationDeclaration({
      ...d,
      authority: {
        ...d.authority,
        humanAgency: {
          ...d.authority.humanAgency!,
          // @ts-expect-error deliberately violating a structurally pinned invariant
          evidenceContract: "OtherEvidence/v9",
        },
      },
    });
    expect(v.map((x) => x.rule)).toContain("human-agency");
  });

  it("refuses a federation edge that treats observed behaviour as authority", () => {
    const d = base();
    const v = validateFederationDeclaration({
      ...d,
      authority: {
        ...d.authority,
        humanAgency: {
          ...d.authority.humanAgency!,
          // @ts-expect-error deliberately violating a structurally pinned invariant
          observedBehaviorGrantsAuthority: true,
        },
      },
    });
    expect(v.map((x) => x.rule)).toContain("human-agency");
  });

  it("refuses weakened data control, exit, choice or purpose guarantees", () => {
    for (const key of [
      "requiresPersonalDataControl",
      "requiresPortableExit",
      "requiresProviderChoice",
      "requiresCognitiveLiberty",
      "requiresPurposeBoundPersonalization",
    ] as const) {
      const d = base();
      const agency = { ...d.authority.humanAgency!, [key]: false };
      const v = validateFederationDeclaration({
        ...d,
        authority: {
          ...d.authority,
          // @ts-expect-error deliberately violating structurally pinned guarantees
          humanAgency: agency,
        },
      });
      expect(v.map((x) => x.rule)).toContain("human-agency");
    }
  });

  it("allows standalone absence for nested-only, fused and planned states", () => {
    for (const state of ["nested_only", "fused_pending_extraction", "declared_planned"] as const) {
      const d = base({
        classification: "domain_hub",
        canonicalTruthOwner: "atlas",
        embodimentState: state,
        standalone: { state: "unavailable", entry: u("never-existed"), contract: u("never-existed"), evidence: [] },
      });
      expect(validateFederationDeclaration(d)).toEqual([]);
    }
  });

  it("requires a standalone entry for standalone_only and dual_embodiment", () => {
    const d = base({
      embodimentState: "dual_embodiment",
      standalone: { state: "unavailable", entry: u("never-existed"), contract: u("never-existed"), evidence: [] },
    });
    expect(validateFederationDeclaration(d).map((x) => x.rule)).toContain("standalone-presence");
  });

  it("requires identity, contract and evidence for a live Atlas mount", () => {
    const d = base({
      atlasMount: { state: "tested", entry: k("/mount", prov), contract: u("not-yet-declared"), evidence: [] },
    });
    const rules = validateFederationDeclaration(d).map((x) => x.rule);
    expect(rules).toContain("mount-identity");
  });

  it("keeps unknown unknown rather than inferring it from evidence", () => {
    const d = base({
      atlasMount: {
        state: "unknown",
        entry: u("cannot-locate"),
        contract: u("cannot-locate"),
        evidence: [{ source: "intent", kind: "human" }],
        note: "unclear",
      },
    });
    expect(validateFederationDeclaration(d).map((x) => x.rule)).toContain("unknown-stays-unknown");
  });

  it("refuses an implemented claim with no evidence", () => {
    const d = base({
      standalone: { state: "implemented", entry: k("x", prov), contract: k("y", prov), evidence: [] },
    });
    expect(validateFederationDeclaration(d).map((x) => x.rule)).toContain("unknown-stays-unknown");
  });

  it("stops historical, prototype and tooling from masquerading as live products", () => {
    for (const classification of ["prototype_lineage", "historical_artifact", "tooling"] as const) {
      const d = base({ classification, embodimentState: "dual_embodiment", releaseStatus: "published" });
      const rules = validateFederationDeclaration(d).map((x) => x.rule);
      expect(rules).toContain("no-masquerade");
    }
  });

  it("flags duplicate software identities across a set", () => {
    const v = validateFederationSet([base(), base()]);
    expect(v.map((x) => x.rule)).toContain("identity");
  });
});
