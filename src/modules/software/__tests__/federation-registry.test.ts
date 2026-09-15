// Product Federation Registry — account-level topology invariants.
import { describe, expect, it } from "vitest";
import {
  FEDERATION_REGISTRY,
  federationProjects,
  federationViolations,
  getFederationDeclaration,
} from "@/modules/software/federation";
import { PRODUCT_FEDERATION_CONTRACT } from "@/contracts/product-federation/v0";

// Reconciled 2026-09-15 against live workspace topology: 12 workspace projects
// plus Diamond Shield Suite, which the registry previously recorded as
// never-existed. Display names drifted on two ids; the ids are the identity.
const LOVABLE_PROJECT_IDS: Record<string, string> = {
  atlas: "d387b620-9214-499c-9e87-1890a12131ad",
  homeflow: "bf557339-512f-4d4a-bd60-035578465ed6",
  "alice-chess": "f25ea24a-abe5-4aa1-8f38-e6e9718dbda6",
  "world-weaver": "995593f6-bb03-4373-a951-10f637970a0d",
  "founders-compass": "2429f7fa-3f0f-40b1-89d1-365074876afa",
  "reaction-canvas": "c649fc5e-deaf-457e-9240-ab0f3befe210",
  "mythic-companions": "3bf0067a-15dc-4a8e-b246-935d307bcbc6",
  "atlas-harmony-hub": "9daa321e-f5ed-4dfc-a51e-7ca72ae5680c",
  "hub-architect-helper": "7560b936-c217-4100-bfe3-c0492b41c5fe",
  "diamond-security-suite": "bec95c8f-0369-45c6-80bb-9dfb0fea11ba",
  "alice-compass": "f9506b3e-8ccb-48cf-8f2e-fb3dfdb34f05",
  "alice-compass-legacy": "a11ac23f-ef21-4fc4-8c10-01c7644e3777",
  "causal-trajectory": "a722b468-b318-4190-aee9-503455604c8b",
};

describe("federation registry", () => {
  it("satisfies every contract invariant", () => {
    expect(federationViolations()).toEqual([]);
  });

  it("declares every current Lovable project with exact ids", () => {
    const projects = federationProjects();
    expect(projects).toHaveLength(Object.keys(LOVABLE_PROJECT_IDS).length);
    for (const [softwareId, id] of Object.entries(LOVABLE_PROJECT_IDS)) {
      const d = getFederationDeclaration(softwareId);
      expect(d, softwareId).toBeDefined();
      expect(d!.lovableProjectId).toEqual(expect.objectContaining({ kind: "known", value: id }));
    }
  });

  it("never fabricates a project id for an uncreated embodiment", () => {
    for (const softwareId of ["htc-hub", "diamond", "diamond-academia"]) {
      const d = getFederationDeclaration(softwareId)!;
      expect(d.lovableProjectId.kind).toBe("unknown");
    }
  });

  it("records HTC as fused pending extraction with valid standalone absence", () => {
    const htc = getFederationDeclaration("htc-hub")!;
    expect(htc.embodimentState).toBe("fused_pending_extraction");
    expect(htc.standalone.state).toBe("unavailable");
  });

  it("keeps Diamond's standalone embodiment unavailable rather than implemented", () => {
    const d = getFederationDeclaration("diamond")!;
    expect(d.standalone.state).toBe("unavailable");
  });

  // Superseded 2026-09-15: the anticipated project now exists (bec95c8f).
  // Recognition is not authorisation — the mount, capabilities and truth owner
  // stay exactly where they were, and the prior claim is preserved as history.
  it("recognises Diamond Shield Suite's project without granting it anything", () => {
    const d = getFederationDeclaration("diamond-security-suite")!;
    expect(d.lovableProjectId).toEqual(
      expect.objectContaining({ kind: "known", value: "bec95c8f-0369-45c6-80bb-9dfb0fea11ba" }),
    );
    expect(d.embodimentState).toBe("standalone_only");
    expect(d.standalone.state).toBe("declared");
    expect(d.atlasMount.state).toBe("unavailable");
    expect(d.canonicalTruthOwner).toBe("unresolved");
    expect(d.compatibility.kind).toBe("unknown");
    expect(d.capabilitiesOffered).toEqual([]);
    expect(d.capabilitiesConsumed).toEqual([]);
    expect(d.lineage).toContain("Diamond bounded interface (seed.diamond-bounded-interface)");
    expect(d.provenance.supersedes.join(" ")).toContain("declared_planned");
    expect(d.uncertainty.join(" ")).toContain("uninspected");
  });

  it("declares both Compass claim surfaces without letting them own domain truth", () => {
    const current = getFederationDeclaration("alice-compass")!;
    const legacy = getFederationDeclaration("alice-compass-legacy")!;

    expect(current.canonicalTruthOwner).not.toBe("atlas");
    expect(current.atlasMount.state).toBe("unavailable");
    expect(current.capabilitiesOffered).toEqual([]);
    expect(current.capabilitiesConsumed).toEqual([]);

    // The earlier generation is preserved as history, never presented as live.
    expect(legacy.classification).toBe("historical_artifact");
    expect(legacy.embodimentState).toBe("historical");
    expect(legacy.releaseStatus).not.toBe("published");
    expect(legacy.lineage.join(" ")).toContain("f9506b3e");
    expect(current.lineage.join(" ")).toContain("a11ac23f");
    // The contradicting outward claim is recorded, not silently corrected.
    expect(legacy.uncertainty.join(" ")).toContain("Property Hubs");
  });

  it("declares Causal Trajectory with its classification held provisional", () => {
    const d = getFederationDeclaration("causal-trajectory")!;
    expect(d.releaseStatus).toBe("published");
    expect(d.atlasMount.state).toBe("unavailable");
    expect(d.truthOwnerNote.kind).toBe("unknown");
    expect(d.uncertainty.length).toBeGreaterThan(0);
  });

  it("preserves renamed identities by id, recording the old display name", () => {
    const reaction = getFederationDeclaration("reaction-canvas")!;
    expect(reaction.displayName).toBe("Reaction Studio");
    expect(reaction.provenance.supersedes.join(" ")).toContain("Reaction Canvas");

    const foundry = getFederationDeclaration("hub-architect-helper")!;
    expect(foundry.displayName).toContain("Skills Foundry");
    expect(foundry.provenance.supersedes.join(" ")).toContain("Hub Architect Helper");
  });

  it("declares Diamond Academia as planned only", () => {
    const d = getFederationDeclaration("diamond-academia")!;
    expect(d.embodimentState).toBe("declared_planned");
    expect(d.atlasMount.state).toBe("unavailable");
  });

  it("keeps Alice Chess's Atlas mount declared, not tested", () => {
    const d = getFederationDeclaration("alice-chess")!;
    expect(d.atlasMount.state).toBe("declared");
    expect(d.canonicalTruthOwner).toBe("product");
  });

  it("leaves the Mythic Companions source-of-truth review unresolved and visible", () => {
    const d = getFederationDeclaration("mythic-companions")!;
    // Superseded 2026-08-28: closed on in-repo transplant evidence.
    expect(d.canonicalTruthOwner).toBe("atlas");
    expect(d.truthOwnerNote.kind).toBe("known");
    expect(d.uncertainty.length).toBeGreaterThan(0);
  });

  it("never lets Atlas own a deep product's domain truth", () => {
    for (const d of FEDERATION_REGISTRY) {
      if (d.classification === "deep_product_holon") expect(d.canonicalTruthOwner).not.toBe("atlas");
    }
  });

  it("preserves superseded claims instead of deleting them", () => {
    const homeflow = getFederationDeclaration("homeflow")!;
    expect(homeflow.provenance.supersedes.join(" ")).toContain("onsite-hero-app");
    const atlas = getFederationDeclaration("atlas")!;
    expect(atlas.provenance.supersedes.join(" ")).toContain("stale");
  });

  it("tags every declaration with the v0 contract", () => {
    for (const d of FEDERATION_REGISTRY) expect(d.contract).toBe(PRODUCT_FEDERATION_CONTRACT);
  });
});
