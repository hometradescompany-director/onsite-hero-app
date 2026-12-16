// Product Federation Registry — account-level topology invariants.
import { describe, expect, it } from "vitest";
import {
  FEDERATION_REGISTRY,
  federationProjects,
  federationViolations,
  getFederationDeclaration,
} from "@/modules/software/federation";
import { PRODUCT_FEDERATION_CONTRACT } from "@/contracts/product-federation/v0";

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
};

describe("federation registry", () => {
  it("satisfies every contract invariant", () => {
    expect(federationViolations()).toEqual([]);
  });

  it("declares the nine current Lovable projects with exact ids", () => {
    const projects = federationProjects();
    expect(projects).toHaveLength(9);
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

  it("reconciles Diamond Security Suite as an implemented standalone product boundary", () => {
    const d = getFederationDeclaration("diamond-security-suite")!;
    expect(d.embodimentState).toBe("standalone_only");
    expect(d.lovableProjectId.kind).toBe("unknown");
    expect(d.standalone.state).toBe("implemented");
    expect(d.atlasMount.state).toBe("unavailable");
    expect(d.canonicalTruthOwner).toBe("product");
    expect(d.compatibility.kind).toBe("known");
    expect(d.releaseStatus).toBe("internal");
    expect(d.authority.grantsAuthority).toBe(false);
    expect(d.eventHandoff.direction).toBe("none");
    expect(d.uncertainty.join(" ")).toContain("runtime-expansion");
    expect(d.lineage).toContain("Diamond bounded interface (seed.diamond-bounded-interface)");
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

  it("ratifies the current repository circumference without inventing runtime seams", () => {
    for (const softwareId of ["skills-foundry", "trade-hubs", "property-hubs", "swarm-home-hub"]) {
      const d = getFederationDeclaration(softwareId);
      expect(d, softwareId).toBeDefined();
      expect(d!.standalone.entry.kind).toBe("known");
      expect(d!.atlasMount.state).toBe("unavailable");
      expect(d!.authority.grantsAuthority).toBe(false);
    }

    expect(getFederationDeclaration("trade-hubs")!.embodimentState).toBe("declared_planned");
    expect(getFederationDeclaration("property-hubs")!.embodimentState).toBe("declared_planned");
    expect(getFederationDeclaration("skills-foundry")!.canonicalTruthOwner).toBe("product");
    const swarm = getFederationDeclaration("swarm-home-hub")!;
    expect(swarm.canonicalTruthOwner).toBe("product");
    expect(swarm.embodimentState).toBe("standalone_only");
    expect(swarm.capabilitiesConsumed.map((cap) => cap.scope)).toContain("authority.swarm.residence");
    // Metropolis Wire v1 (2026-09-20) evidenced a product-owned, journal-derived
    // atlas-event/v1 publisher: handoff is outbound custody, never an Atlas mount.
    expect(swarm.eventHandoff.direction).toBe("outbound");
    expect(swarm.eventHandoff.contracts).toContain("atlas-event/v1");
  });

  it("records the Cloudflare admin template as an observed deployment, never a live product or seam", () => {
    const d = getFederationDeclaration("saas-admin-template")!;
    expect(d.classification).toBe("prototype_lineage");
    expect(d.embodimentState).toBe("prototype");
    expect(d.lovableProjectId.kind).toBe("unknown");
    expect(d.canonicalTruthOwner).toBe("unresolved");
    expect(d.atlasMount.state).toBe("unavailable");
    expect(d.authority.grantsAuthority).toBe(false);
    expect(d.eventHandoff.direction).toBe("none");
    // One dated build log is not a health reading or a release claim.
    expect(d.health.kind).toBe("unknown");
    expect(d.releaseStatus).toBe("unknown");
    expect(d.capabilitiesOffered).toEqual([]);
    expect(d.capabilitiesConsumed).toEqual([]);
  });

  it("maps Media Forge repository custody onto the existing World Weaver identity", () => {
    const d = getFederationDeclaration("world-weaver")!;
    expect(d.standalone.entry.kind).toBe("known");
    if (d.standalone.entry.kind === "known") {
      expect(d.standalone.entry.value).toContain("media-forge");
    }
    expect(d.lineage).toContain("Media Forge");
  });

  it("tags every declaration with the v0 contract", () => {
    for (const d of FEDERATION_REGISTRY) expect(d.contract).toBe(PRODUCT_FEDERATION_CONTRACT);
  });
});
