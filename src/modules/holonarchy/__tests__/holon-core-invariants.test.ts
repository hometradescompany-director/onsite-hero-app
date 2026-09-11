// Slice 6 — HolonCore invariants. These are verification tests: they prove the
// derived projection cannot quietly become a truth store, invent ancestry,
// manufacture authority, or dangle a relationship reference.
import { describe, expect, it } from "vitest";
import { RELATIONSHIPS } from "../relationships";
import { HOLONS } from "../holons";
import { SUBJECTS } from "../subjects";
import { HUB_CORES } from "@/atlas/core";
import {
  authorityFromGraph,
  claimsHubAncestry,
  holonCoreFromHolonRecord,
  holonCoreFromHubCore,
  holonCoreFromSubject,
  usesOnlySupportedFields,
} from "../bounded-identity/derive";
import type { HolonCore } from "../bounded-identity/types";

function absenceOf(f: { kind: string; absence?: string }): string | undefined {
  return f.kind === "known" ? undefined : f.absence;
}

const relationIds = new Set(RELATIONSHIPS.map((r) => r.id));

function allCores(): HolonCore[] {
  return [
    ...HUB_CORES.map((c) => holonCoreFromHubCore(c)),
    ...HOLONS.map((h) => holonCoreFromHolonRecord(h)),
    ...SUBJECTS.map((s) => holonCoreFromSubject(s)),
  ];
}

describe("HolonCore remains a derived projection", () => {
  it("names the canonical source it was derived from and adds no fields", () => {
    for (const core of allCores()) {
      expect(core.derivedFrom).toMatch(/^(HubCore|HolonRecord|ArchitectureSubject):/);
      expect(usesOnlySupportedFields(core)).toBe(true);
    }
  });

  it("carries the not-implemented label rather than posing as live state", () => {
    for (const core of allCores()) expect(core.label).toBeTruthy();
  });
});

describe("schema silence never becomes never-existed", () => {
  it("uses status-unknown, not never-existed, when ancestry was simply not recorded", () => {
    for (const holon of HOLONS) {
      const core = holonCoreFromHolonRecord(holon);
      if (core.parentHubRef.kind !== "known") {
        expect(absenceOf(core.parentHubRef)).not.toBe("never-existed");
        expect(absenceOf(core.parentHubRef)).toBe("status-unknown");
      }
    }
    for (const subject of SUBJECTS) {
      const core = holonCoreFromSubject(subject);
      expect(absenceOf(core.parentHubRef)).toBe("status-unknown");
    }
  });

  it("reserves never-existed for the root Hub, which genuinely has no parent", () => {
    const hub = holonCoreFromHubCore(HUB_CORES[0]!);
    expect(absenceOf(hub.parentHubRef)).toBe("never-existed");
  });
});

describe("a root Hub cannot self-parent", () => {
  it("records no parent rather than pointing at itself", () => {
    const hub = holonCoreFromHubCore(HUB_CORES[0]!);
    expect(claimsHubAncestry(hub)).toBe(false);
    expect(JSON.stringify(hub.parentHubRef)).not.toContain(hub.identityRef);
  });

  it("keeps Hub membership as affiliation, not ancestry", () => {
    const hub = holonCoreFromHubCore(HUB_CORES[0]!);
    expect(hub.hubAffiliationRef.kind).toBe("known");
  });
});

describe("zero capability cannot become positive authority", () => {
  it("returns authorityClass none for an empty capability set", () => {
    const a = authorityFromGraph([]);
    expect(a.authorityClass).toBe("none");
    expect(a.capabilityRefs).toEqual([]);
  });

  it("never renders absence as the occupied observational class", () => {
    for (const core of allCores()) {
      if (core.authority.capabilityRefs.length === 0) {
        expect(core.authority.authorityClass).not.toBe("observational");
        expect(["none", "unresolved"]).toContain(core.authority.authorityClass);
      }
    }
  });
});

describe("every relation reference resolves to a real relationship record", () => {
  it("resolves relationshipRefs", () => {
    for (const core of allCores()) {
      for (const ref of core.relationshipRefs) {
        expect(relationIds.has(ref), `${core.identityRef} → ${ref}`).toBe(true);
      }
    }
  });

  it("resolves the role-specific relation refs", () => {
    for (const core of allCores()) {
      const refs = [
        ...core.stewardshipRelationRefs,
        ...core.provenanceRelationRefs,
        ...core.legalOwnershipRelationRefs,
      ];
      for (const ref of refs) {
        expect(relationIds.has(ref), `${core.identityRef} → ${ref}`).toBe(true);
      }
    }
  });
});
