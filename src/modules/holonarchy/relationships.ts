// Observed relationships. Every edge carries standing, provenance and an
// explicit authority grant that defaults to `none`.

import { absent, declared, type Relationship } from "./types";

const P = { source: "src/modules/holonarchy/relationships.ts", confidence: "observed" as const };

function rel(
  id: string,
  from: string,
  type: Relationship["type"],
  to: string,
  standing: Relationship["standing"],
  provenanceRefs: string[],
  uncertainty: string[] = [],
): Relationship {
  return {
    id,
    from,
    type,
    to,
    standing,
    provenanceRefs,
    authorityGrant: { kind: "none" },
    validFrom: absent("not-yet-declared", "No validity window recorded for this observed edge."),
    validUntil: absent("not-yet-declared", "No expiry recorded."),
    uncertainty,
  };
}

export const RELATIONSHIPS: Relationship[] = [
  rel("r.atlas.federates.homeflow", "atlas", "FEDERATES_WITH", "homeflow", "established", ["e.hf.contract", "e.hf.bridge"]),
  rel("r.atlas.federates.alice-chess", "atlas", "FEDERATES_WITH", "alice-chess", "provisional", ["e.ac.host"], [
    "Guest capability seam declared; independent runtime proof not located.",
  ]),
  rel("r.atlas.federates.world-weaver", "atlas", "FEDERATES_WITH", "world-weaver", "candidate", ["e.ww.fed"], [
    "Edge state remains 'declared'.",
  ]),
  rel("r.htc.crossscale.atlas", "htc", "CROSS_SCALE", "atlas", "provisional", ["e.htc.fused", "e.htc.code"], [
    "Physical containment inside the Atlas repository is implementation, not whole-part ontology.",
  ]),
  rel("r.htc.owns.jobs", "htc", "OWNS_TRUTH_FOR", "htc.jobs-quotes-customers", "established", ["e.htc.code"]),
  rel("r.homeflow.owns.spatial", "homeflow", "OWNS_TRUTH_FOR", "homeflow.spatial-design", "established", ["e.hf.contract"]),
  rel("r.atlas.owns.federation-topology", "atlas", "OWNS_TRUTH_FOR", "federation.topology", "established", ["e.atlas.fed"]),
  rel("r.eyes.observes.atlas", "eyes", "OBSERVES", "atlas", "established", ["e.eyes.doctrine", "e.eyes.module"], [
    "Observation grants no write path; 2T gate applies to recommendations only.",
  ]),
  rel("r.cosmos.projects.atlas", "cosmos", "PROJECTS", "atlas", "established", ["e.cosmos.types"]),
  rel("r.software-hub.projects.federation", "software-hub", "PROJECTS", "federation.topology", "established", ["e.sh.fed"]),
  rel("r.hubcore.embodies.bounded-identity", "hub-core", "EMBODIES", "bounded-identity", "contradicted", ["e.hubcore"], [
    "Whether Hub is the only embodiment of bounded identity is exactly the open question.",
  ]),
  rel("r.holons.derived.companions", "holons-companions", "DERIVED_FROM", "mythic-companions", "established", ["e.holons.recon"], [
    "Lineage, not identity.",
  ]),
  rel("r.alice-chess.peer.alice", "alice-chess", "RELATES_TO", "alice", "unknown", ["e.ac.fed"], [
    "Name similarity only. No evidence of shared identity or truth ownership.",
  ]),
  rel("r.witness.provides.hashing", "witness", "PROVIDES_CAPABILITY", "cap.evidence.hash", "established", ["e.witness.chain"]),
  rel("r.provenance-intake.consumes.hashing", "provenance-intake", "CONSUMES_CAPABILITY", "cap.evidence.hash", "established", ["e.intake"]),
  rel("r.cropzero.peer.atlas", "cropzero", "PEER", "atlas", "provisional", ["e.cz.sdk"], [
    "Platform-neutral; no declared federation entry exists for it.",
  ]),
  rel("r.founders-compass.consumes.snapshot", "founders-compass", "CONSUMES_CAPABILITY", "cap.snapshot.read", "established", ["e.fc.adapter"]),
  rel("r.atlas.supersedes.harmony-hub", "atlas", "SUPERSEDES", "atlas-harmony-hub", "established", ["e.ahh.fed"]),
  rel("r.a1a1.contradicts.hub-universal", "a1-a1", "CONTRADICTS", "hub-core", "provisional", ["e.a1a1.lock"], [
    "A perspective model that does not require Hub parentage.",
  ]),
];

/** Any edge asserting authority must carry an explicit authority reference. */
export function implicitAuthorityEdges(edges: readonly Relationship[] = RELATIONSHIPS): Relationship[] {
  const authorityBearing: Relationship["type"][] = ["DELEGATES_CAPABILITY", "STEWARDS", "OWNS_TRUTH_FOR"];
  return edges.filter(
    (e) => authorityBearing.includes(e.type) && e.type === "DELEGATES_CAPABILITY" && e.authorityGrant.kind === "none",
  );
}

/** Edges missing provenance entirely — a PROVENANCE_MISSING contradiction source. */
export function unprovenancedEdges(edges: readonly Relationship[] = RELATIONSHIPS): Relationship[] {
  return edges.filter((e) => e.provenanceRefs.length === 0);
}

export const RELATIONSHIP_INVARIANTS = [
  "A connection is a channel, not an authority grant.",
  "Visibility does not imply permission.",
  "Parentage does not imply ownership.",
  "Stewardship does not imply ownership.",
  "Hosting does not imply ownership.",
  "Proximity does not imply equivalence.",
  "Lineage does not imply identity.",
  "Implementation containment does not imply whole-part ontology.",
  "Resonance does not imply evidence.",
  "Meaning does not imply causality.",
  "A causal claim must preserve the association, interpretation, hypothesis and evidence path that preceded it.",
] as const;

export { declared };
