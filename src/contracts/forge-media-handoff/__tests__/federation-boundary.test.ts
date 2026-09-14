import { describe, expect, it } from "vitest";
import { FORGE_MEDIA_HANDOFF_CONTRACT } from "@/contracts/forge-media-handoff/v1";
import { getFederationDeclaration } from "@/modules/software/federation";
import { RELATIONSHIPS } from "@/modules/holonarchy/relationships";
import { capabilityById } from "@/modules/holonarchy/capabilities";

const forge = () => getFederationDeclaration("world-weaver")!;
const edge = () => RELATIONSHIPS.find((r) => r.id === "r.atlas.federates.world-weaver")!;

describe("Forge media federation boundary", () => {
  it("keeps Forge as the canonical owner of its product truth", () => {
    expect(forge().classification).toBe("deep_product_holon");
    expect(forge().canonicalTruthOwner).toBe("product");
  });

  it("does not promote the federation edge merely because a handoff contract exists", () => {
    expect(FORGE_MEDIA_HANDOFF_CONTRACT).toBe("ForgeMediaHandoff/v1");
    expect(edge().standing).toBe("candidate");
    expect(edge().authorityGrant).toEqual({ kind: "none" });
  });

  it("reuses the existing media capability rather than creating a parallel Atlas capability", () => {
    const media = capabilityById("cap.media.narrative");
    expect(media).toBeDefined();
    expect(media!.ownerHolon).toEqual(expect.objectContaining({ kind: "known", value: "world-weaver" }));
    expect(media!.embodiments).toContain("svc.world-weaver.standalone");
  });

  it("keeps the Atlas mount unavailable until a runtime transport is actually implemented", () => {
    expect(forge().atlasMount.state).toBe("unavailable");
    expect(forge().embodimentState).toBe("standalone_only");
  });
});
