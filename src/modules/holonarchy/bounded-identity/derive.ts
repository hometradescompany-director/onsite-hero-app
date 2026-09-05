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
} from "./types";

const P = (source: string) => ({ source, confidence: "observed" as const });

function relIdsFor(id: string): string[] {
  return RELATIONSHIPS.filter((r) => r.from === id || r.to === id).map((r) => r.id);
}

export function authorityFromGraph(capabilityRefs: string[]) {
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
    return {
      authorityClass: "observational" as const,
      capabilityRefs,
      note: "No capability offered by the canonical source; derivation grants none.",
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
      authorityClass: "observational",
      capabilityRefs: [],
      note: "HubCore declares responsibilities, not capability grants. Derivation adds none.",
    },
    relationshipRefs: relIdsFor(core.hubId),
    provenanceRefs: ["src/atlas/core.ts"],
    standing: "established",
    parentHubRef: declared(core.hubId, P("src/atlas/core.ts")),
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
    relationshipRefs: [...record.relationships],
    provenanceRefs: [...record.provenanceRefs],
    standing: record.epistemicStanding,
    // No Hub ancestry is invented. Absence is typed, never filled.
    parentHubRef: absent("never-existed", "This identity holds bounded identity without Hub ancestry."),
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
      authorityClass: "observational",
      capabilityRefs: [],
      note: "Subject has not been promoted to a Holon; derivation grants no capability.",
    },
    relationshipRefs: relIdsFor(subject.id),
    provenanceRefs: subject.evidence.map((e) => e.source),
    standing: subject.standing,
    parentHubRef: absent("never-existed", "No Hub ancestry observed for this subject."),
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
    "derivedFrom", "label",
  ]);
  return Object.keys(core).every((key) => allowed.has(key));
}
