// Campaign Identity Lens — invariants. A lens may point; it may never invent.
import { describe, expect, it } from "vitest";
import {
  CAMPAIGN_IDENTITIES,
  CAMPAIGN_IDENTITY_LENS,
  CAMPAIGN_ROOT,
  campaignForSoftware,
  campaignLensViolations,
  getCampaignIdentity,
} from "@/modules/software/campaign-identity";
import { FEDERATION_REGISTRY } from "@/modules/software/federation";
import { buildCosmos } from "@/modules/cosmos";
import { bodyIds, buildCampaignCosmos } from "@/modules/cosmos/campaign-overlay";

describe("campaign identity lens", () => {
  it("resolves every software reference or types the absence", () => {
    expect(campaignLensViolations()).toEqual([]);
  });

  it("resolves every cosmos reference to a real body", () => {
    const ids = new Set(bodyIds(buildCosmos().universe));
    for (const identity of CAMPAIGN_IDENTITIES) {
      for (const m of identity.members) {
        if (m.ref.kind === "cosmos") expect(ids.has(m.ref.bodyId), m.label).toBe(true);
      }
    }
  });

  it("never grants authority", () => {
    for (const identity of CAMPAIGN_IDENTITIES) {
      expect(identity.grantsAuthority).toBe(false);
      expect(identity.lens).toBe(CAMPAIGN_IDENTITY_LENS);
    }
  });

  it("declares the kernel and the three outward campaigns", () => {
    expect(CAMPAIGN_IDENTITIES.map((c) => c.id)).toEqual([
      "atlas-kernel",
      "campaign.atlas",
      "campaign.alice",
      "campaign.a1a1",
    ]);
    expect(getCampaignIdentity("atlas-kernel")!.character).toBe("internal sovereign systems");
  });

  it("keeps the root a steward, not an owner", () => {
    expect(CAMPAIGN_ROOT.ontologyRole).toBe("steward");
    expect(CAMPAIGN_ROOT.note).toMatch(/not ownership/i);
  });

  it("places World Weaver under ALICE without moving its truth ownership", () => {
    expect(campaignForSoftware("world-weaver")?.id).toBe("campaign.alice");
    const d = FEDERATION_REGISTRY.find((x) => x.softwareId === "world-weaver")!;
    expect(d.canonicalTruthOwner).toBe("product");
    expect(d.authority.grantsAuthority).toBe(false);
  });

  it("keeps unbuilt members as typed absences rather than invented ids", () => {
    const a1 = getCampaignIdentity("campaign.a1a1")!;
    for (const m of a1.members) {
      expect(m.ref.kind).toBe("absent");
      if (m.ref.kind === "absent") expect(m.ref.absence.kind).toBe("unknown");
    }
  });
});

describe("campaign cosmos overlay", () => {
  const canonical = buildCosmos();
  const overlay = buildCampaignCosmos(canonical);

  it("conserves every canonical body — nothing lost, nothing invented", () => {
    const canonicalIds = bodyIds(canonical.universe).sort();
    const overlayIds = bodyIds(overlay.universe)
      .filter((id) => !id.startsWith("campaign:"))
      .sort();
    expect(overlayIds).toEqual(canonicalIds);
  });

  it("leaves the canonical map untouched", () => {
    expect(bodyIds(buildCosmos().universe)).toEqual(bodyIds(canonical.universe));
    expect(canonical.universe.id).toBe("universe:atlas");
  });

  it("shows unassigned bodies instead of hiding them", () => {
    const claimedByCampaign = overlay.universe.children
      .filter((c) => c.id !== "campaign:unassigned")
      .flatMap((c) => c.children.map((g) => g.id));
    const unassigned = overlay.universe.children.find((c) => c.id === "campaign:unassigned");
    const total =
      claimedByCampaign.length + (unassigned ? unassigned.children.length : 0);
    expect(total).toBe(canonical.universe.children.length);
  });

  it("carries constellations through unchanged", () => {
    expect(overlay.constellations).toEqual(canonical.constellations);
  });
});
