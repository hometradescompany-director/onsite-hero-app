// Compass maturity mapping — derivation is one-way.
import { describe, expect, it } from "vitest";
import {
  COMPASS_STATUS_MEANING,
  COMPASS_STATUS_ORDER,
  compassClaimOverstates,
  compassStatusFor,
  edgeStateForCompassClaim,
} from "@/modules/software/compass-status";
import { FEDERATION_REGISTRY, getFederationDeclaration } from "@/modules/software/federation";

describe("compass status mapping", () => {
  it("gives every rung a written meaning, including the typed-absence rung", () => {
    for (const s of COMPASS_STATUS_ORDER) expect(COMPASS_STATUS_MEANING[s]).toBeTruthy();
    expect(COMPASS_STATUS_MEANING.UNKNOWN).toContain("Not assessed");
  });

  it("derives a status for every declaration without throwing", () => {
    for (const d of FEDERATION_REGISTRY) {
      expect(COMPASS_STATUS_ORDER).toContain(compassStatusFor(d));
    }
  });

  // `alice-compass-legacy` was asserted before the Compass-era declarations were
  // superseded by the repository-evidenced registry; the historical/tooling rule is
  // preserved here against the identities that still exist.
  it("never lets a historical or tooling identity present as live", () => {
    for (const id of ["mythic-companions", "atlas-harmony-hub", "hub-architect-helper"]) {
      expect(compassStatusFor(getFederationDeclaration(id)!)).not.toBe("LIVE");
    }
  });

  it("reserves LIVE for a published identity with a live embodiment", () => {
    expect(compassStatusFor(getFederationDeclaration("alice-chess")!)).toBe("LIVE");
    expect(compassStatusFor(getFederationDeclaration("atlas")!)).toBe("BUILT");
  });

  it("caps an unevidenced embodiment at PLANNED or below", () => {
    // diamond-security-suite now carries repository evidence and is no longer the
    // unevidenced case; diamond-academia still is.
    expect(compassStatusFor(getFederationDeclaration("diamond-academia")!)).toBe("PLANNED");
  });

  it("treats a hand-authored Compass claim as declared, never as evidence", () => {
    expect(edgeStateForCompassClaim("LIVE")).toBe("declared");
    expect(edgeStateForCompassClaim("BUILT")).toBe("declared");
    expect(edgeStateForCompassClaim("UNKNOWN")).toBe("unknown");
  });

  it("flags an outward claim that outruns the registry", () => {
    const academia = getFederationDeclaration("diamond-academia")!;
    expect(compassClaimOverstates("BUILT", academia)).toBe(true);
    expect(compassClaimOverstates("PLANNED", academia)).toBe(false);
    expect(compassClaimOverstates("VISION", academia)).toBe(false);
  });
});
