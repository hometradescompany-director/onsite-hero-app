// Derivation of HolonCore from canonical sources.
//
// Three adapters, one per canonical source that already owns identity truth:
//   HubCore          (src/atlas/core.ts)          — Hub specialisation
//   HolonRecord      (src/modules/holonarchy)     — promoted bounded identities
//   ArchitectureSubject (…/subjects.ts)           — subjects not yet promoted
//
// HubCore is neither replaced nor modified. The adapter pattern was chosen as
// the smallest compatible approach: src/atlas/core.ts is untouched, so no Hub
// runtime behaviour can change.

import type { HubCore } from "@/atlas/core";
import { absent, declared, type ArchitectureSubject, type HolonRecord } from "../types";
import { CAPABILITIES } from "../capabilities";
import { RELATIONSHIPS } from "../relationships";
import {
  NOT_IMPLEMENTED_LABEL,
  type BoundedIdentityKind,
  type HolonCore,
  type HolonCoreAuthority,
} from "./types";

const P = (source: string) => ({ source, confidence: "observed" as const });

/**
 * Keep only values that resolve to a real relationship record. HubCore's
 * `stewardship` is declared prose, not a relationship id; rendering prose as a
 * relation reference would leave a dangling pointer in the projection. The
 * prose survives untouched in the `stewardship` field.
 */
function resolvedRelationRefs(values: readonly string[]): string[] {
  return values.filter((v) => RELATIONSHIPS.some((r) => r.id === v));
}

function relIdsFor(id: string): string[] {
  return RELATIONSHIPS.filter((r) => r.from === id || r.to === id).map((r) => r.id);
}

export function authorityFromGraph(capabilityRefs: string[]): HolonCoreAuthority {
  const classes = capabilityRefs
    .map((c) => CAPABILITIES.find((x) => x.id === c)?.authorityClass)
    .filter((x): x is NonNullable<typeof x> => Boolean(x));
  // The envelope is the widest class the canonical graph ALREADY records.
  const order = ["observational", "advisory", "propositional", "delegated", "transactional", "administrative"] as const;
  let widest: (typeof order)[number] | "unresolved" = "observational";
  for (const c of classes) {
    if (c === "unresolved") return { authorityClass: "unresolved" as const, capabilityRefs, note: "Authority class unresolved in the capability graph; derivation does not settle it." };
    if (order.indexOf(c) > order.indexOf(widest as (typeof order)[number])) widest = c;
  }
  if (classes.length === 0) {
    // No evidenced capability means NO authority. It must not be rendered as
    // `observational`, which is a real, occupied authority class in the
    // capability graph. Absence of capability evidence never becomes a grant.
    return {
      authorityClass: "none" as const,
      capabilityRefs,
      note: "No capability offered by the canonical source; no authority of any class is evidenced or granted.",
    };
  }
  return {
    authorityClass: widest,
    capabilityRefs,
    note: "Copied from the capability graph. Derivation may not widen this envelope.",
  };
}

/** Hub → neutral contract. Lossless for the neutral fields; HubCore keeps the rest. */
export function holonCoreFromHubCore(core: HubCore): HolonCore {
  return {
    identityRef: core.hubId,
    name: core.identity,
    identityKind: "hub",
    boundary: { inside: [...core.boundaries.inside], outside: [...core.boundaries.outside], unresolved: core.frontiers.map((f) => f.question) },
    continuity: { horizon: declared(core.continuityHorizon, P("src/atlas/core.ts")), lineage: [] },
    stewardship:
      core.stewardship.length > 0
        ? declared(core.stewardship.join(" · "), P("src/atlas/core.ts"))
        : absent("not-yet-declared", "Hub Core declares no stewardship."),
    authority: {
      authorityClass: "none",
      capabilityRefs: [],
      note: "HubCore declares responsibilities, not capability grants. Derivation adds none.",
    },
    stewardshipRelationRefs: resolvedRelationRefs(core.stewardship),
    provenanceRelationRefs: [],
    legalOwnershipRelationRefs: [],
    relationshipRefs: relIdsFor(core.hubId),
    provenanceRefs: ["src/atlas/core.ts"],
    standing: "established",
    // A Hub is a root: HubCore declares no parent Hub, so ancestry is a typed
    // `never-existed` and NOT a self-reference. Membership of the Hub itself is
    // recorded separately as affiliation.
    parentHubRef: absent("never-existed", "Root Hub: HubCore declares no parent Hub for this identity."),
    hubAffiliationRef: declared(core.hubId, P("src/atlas/core.ts")),
    derivedFrom: `HubCore:${core.hubId}`,
    label: NOT_IMPLEMENTED_LABEL,
  };
}

const KIND_FROM_CLASSIFICATION: Record<string, BoundedIdentityKind> = {
  holon: "product",
  product: "product",
  protocol: "protocol",
  agent_class: "agent_class",
  research_programme: "research_programme",
  federation_host: "federation_host",
  domain_hub: "hub",
  policy: "perspective",
  projection: "perspective",
  unresolved: "unresolved",
};

export function holonCoreFromHolonRecord(record: HolonRecord, kind: BoundedIdentityKind = "product"): HolonCore {
  return {
    identityRef: record.id,
    name: record.name,
    identityKind: kind,
    boundary: {
      inside: [...record.boundary.inside],
      outside: [...record.boundary.outside],
      unresolved: [...record.boundary.unresolved],
    },
    continuity: { horizon: record.continuity.continuityHorizon, lineage: [...record.continuity.lineage] },
    stewardship:
      record.stewardshipRelations.length > 0
        ? declared(record.stewardshipRelations.join(" · "), P("src/modules/holonarchy/holons.ts"))
        : absent("not-yet-declared", "No stewardship relation declared for this identity."),
    authority: authorityFromGraph(record.capabilitiesOffered),
    // Role relations stay separate — identity, provenance/genealogy, stewardship
    // and legal asset ownership are never inferred from one another
    // (mem/doctrine/identity-parentage-stewardship-ownership.md).
    stewardshipRelationRefs: resolvedRelationRefs(record.stewardshipRelations),
    provenanceRelationRefs: resolvedRelationRefs(record.provenanceRelations),
    legalOwnershipRelationRefs: resolvedRelationRefs(record.legalAssetRelations),
    relationshipRefs: [...record.relationships],
    provenanceRefs: [...record.provenanceRefs],
    standing: record.epistemicStanding,
    // No Hub ancestry is invented, and non-observation is NOT nonexistence.
    parentHubRef: absent("status-unknown", "No Hub ancestry is recorded for this identity in the inspected canonical sources."),
    hubAffiliationRef: absent("not-yet-declared", "No Hub affiliation is declared for this identity."),
    derivedFrom: `HolonRecord:${record.id}`,
    label: NOT_IMPLEMENTED_LABEL,
  };
}

export function holonCoreFromSubject(subject: ArchitectureSubject): HolonCore {
  return {
    identityRef: subject.id,
    name: subject.name,
    identityKind: KIND_FROM_CLASSIFICATION[subject.currentClassification] ?? "unresolved",
    boundary: {
      inside: [],
      outside: [],
      unresolved: [...subject.unresolvedQuestions],
    },
    continuity: {
      horizon: absent("not-yet-declared", "No continuity horizon declared for this subject."),
      lineage: [],
    },
    stewardship: absent("not-yet-declared", "No steward declared for this subject."),
    authority: {
      authorityClass: "none",
      capabilityRefs: [],
      note: "Subject has not been promoted to a Holon; no capability is evidenced and no authority is granted.",
    },
    stewardshipRelationRefs: [],
    provenanceRelationRefs: [],
    legalOwnershipRelationRefs: [],
    relationshipRefs: relIdsFor(subject.id),
    provenanceRefs: subject.evidence.map((e) => e.source),
    standing: subject.standing,
    parentHubRef: absent("status-unknown", "No Hub ancestry observed for this subject; non-observation is not proof of nonexistence."),
    hubAffiliationRef: absent("not-yet-declared", "No Hub affiliation is declared for this subject."),
    derivedFrom: `ArchitectureSubject:${subject.id}`,
    label: NOT_IMPLEMENTED_LABEL,
  };
}

/** True when a core claims Hub ancestry. Non-Hubs must never claim it. */
export function claimsHubAncestry(core: HolonCore): boolean {
  return core.parentHubRef.kind === "known";
}

/** Every field of the neutral contract is populated from a canonical source. */
export function usesOnlySupportedFields(core: HolonCore): boolean {
  const allowed = new Set([
    "identityRef", "name", "identityKind", "boundary", "continuity", "stewardship",
    "authority", "relationshipRefs", "provenanceRefs", "standing", "parentHubRef",
    "hubAffiliationRef", "stewardshipRelationRefs", "provenanceRelationRefs",
    "legalOwnershipRelationRefs", "derivedFrom", "label",
  ]);
  return Object.keys(core).every((key) => allowed.has(key));
}
