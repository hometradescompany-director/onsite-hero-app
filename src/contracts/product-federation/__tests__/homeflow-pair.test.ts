// Federation pair proof: HomeFlow <-> Atlas, host side only.
//
// The HomeFlow project is not modified. This proves, from inside Atlas, that
// the most mature existing seam actually satisfies the ProductFederation
// invariants: narrow capability, no duplicate truth, no implicit authority,
// absent host is valid, and provenance stays attributable.
import { describe, expect, it } from "vitest";
import { getFederationDeclaration } from "@/modules/software/federation";
import { validateFederationDeclaration } from "@/contracts/product-federation/v0";
import { evaluateRemoteSync, type RemoteSyncInputs } from "@/contracts/homeflow-boundary/v1/remote-sync";

const homeflow = getFederationDeclaration("homeflow")!;

describe("HomeFlow <-> Atlas federation pair", () => {
  it("declares a valid federation edge", () => {
    expect(validateFederationDeclaration(homeflow)).toEqual([]);
    expect(homeflow.atlasMount.state).toBe("tested");
  });

  it("keeps the product independently the owner of its domain truth", () => {
    expect(homeflow.canonicalTruthOwner).toBe("product");
    expect(homeflow.embodimentState).toBe("dual_embodiment");
    expect(homeflow.standalone.state).toBe("implemented");
  });

  it("carries only narrow read/observe capabilities across the edge", () => {
    const verbs = new Set(
      [...homeflow.capabilitiesOffered, ...homeflow.capabilitiesConsumed].map((c) => c.verb),
    );
    expect([...verbs].sort()).toEqual(["observe", "read"]);
    for (const cap of homeflow.capabilitiesConsumed) expect(cap.scope).not.toBe("*");
  });

  it("grants no authority merely because the connection exists", () => {
    expect(homeflow.authority.grantsAuthority).toBe(false);
    expect(homeflow.authority.atlasMayNot.length).toBeGreaterThan(0);
  });

  it("keeps event handoff attributable and idempotent", () => {
    expect(homeflow.eventHandoff.contracts).toContain("atlas-event/v1");
    expect(homeflow.eventHandoff.idempotency.kind).toBe("known");
    expect(homeflow.provenance.pseudonymousOnly).toBe(true);
  });

  it("treats an absent or unproven host as a valid, non-fatal state", () => {
    const blocked = evaluateRemoteSync({
      operatorEnabled: false,
      conformance: null,
      negotiation: { usable: false, divergences: ["No Atlas surface observed."] } as RemoteSyncInputs["negotiation"],
      capabilityIssued: false,
    });
    expect(blocked.enabled).toBe(false);
    expect(blocked.reasons).toContain("conformance-missing");
  });
});
