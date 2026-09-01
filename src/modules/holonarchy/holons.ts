// Holon records — subjects that met the promotion gate only.
//
// Absence of a subject here is not a denial of its existence; it means the
// evidence does not yet establish it as a bounded identity with continuity.

import { RELATIONSHIPS } from "./relationships";
import { SUBJECTS } from "./subjects";
import { absent, declared, type HolonRecord } from "./types";

const src = (source: string) => ({ source, confidence: "observed" as const });

function relIdsFor(holonId: string): string[] {
  return RELATIONSHIPS.filter((r) => r.from === holonId || r.to === holonId).map((r) => r.id);
}

export const HOLONS: HolonRecord[] = [
  {
    id: "atlas",
    name: "Atlas",
    identityRef: "atlas",
    purpose: "Constitutional orchestration and interoperability across bounded identities.",
    architecturalStanding: "policy",
    epistemicStanding: "established",
    boundary: {
      inside: ["identity", "events", "relationships", "evidence", "stewardship", "federation declaration"],
      outside: ["product-layer workflows", "customer-facing spatial design", "domain pricing rules"],
      unresolved: ["Whether Atlas itself is a Holon or the Policy layer between Holons"],
    },
    stewardshipRelations: ["r.atlas.owns.federation-topology"],
    provenanceRelations: ["r.atlas.supersedes.harmony-hub"],
    legalAssetRelations: [],
    continuity: {
      origin: declared("HTC CRM-era repository, evolved into federation host", src("src/modules/ARCHITECTURE.md")),
      predecessors: ["atlas-harmony-hub"],
      successors: [],
      lineage: ["onsite-hero-app", "atlas"],
      continuityHorizon: declared("Multi-generational; continuity outlives any interface", src("src/atlas/core.ts")),
    },
    truth: {
      canonicalTruthOwner: declared("atlas", src("src/modules/software/federation.ts")),
      truthOwnerEvidence: ["e.atlas.fed", "e.atlas.core"],
    },
    relationships: relIdsFor("atlas"),
    capabilitiesOffered: ["cap.identity.register", "cap.event.spine", "cap.federation.declare", "cap.provenance.verify", "cap.snapshot.read"],
    capabilitiesConsumed: ["cap.evidence.hash"],
    capabilitiesDelegated: [],
    embodiments: ["svc.federation.console", "svc.gateway.api"],
    perspectives: ["projection.hub-topology", "projection.perspective"],
    provenanceRefs: ["e.atlas.core", "e.atlas.arch"],
    contradictions: ["cq.hub-universal", "cq.htc-fusion"],
    unresolvedQuestions: ["Does hosting HTC's runtime make Atlas its truth owner? Evidence says no; topology implies yes."],
  },
  {
    id: "htc",
    name: "HTC / Home Trades Hub",
    identityRef: "htc",
    purpose: "Procedural operating system for residential construction and maintenance.",
    architecturalStanding: "projection",
    epistemicStanding: "established",
    boundary: {
      inside: ["jobs", "quotes", "customers", "pricing", "procurement", "property workflows", "SOPs"],
      outside: ["Atlas constitutional layer", "HomeFlow spatial design"],
      unresolved: ["Runtime boundary — HTC code is physically fused inside Atlas"],
    },
    stewardshipRelations: ["r.htc.owns.jobs"],
    provenanceRelations: [],
    legalAssetRelations: [],
    continuity: {
      origin: declared("HTC CRM origin of this repository", src("src/modules/ARCHITECTURE.md")),
      predecessors: [],
      successors: [],
      lineage: ["htc-crm", "htc-hub"],
      continuityHorizon: absent("not-yet-declared", "Extraction not authorised; horizon undeclared."),
    },
    truth: {
      canonicalTruthOwner: declared("htc", src("src/modules/software/federation.ts")),
      truthOwnerEvidence: ["e.htc.fused"],
    },
    relationships: relIdsFor("htc"),
    capabilitiesOffered: ["cap.workflow.job", "cap.calculation.pricing"],
    capabilitiesConsumed: ["cap.identity.register", "cap.event.spine", "cap.permission.check"],
    capabilitiesDelegated: [],
    embodiments: ["svc.htc.hub"],
    perspectives: ["projection.hub-topology", "projection.implementation"],
    provenanceRefs: ["e.htc.fused", "e.htc.code"],
    contradictions: ["cq.htc-fusion"],
    unresolvedQuestions: ["Is `fused_pending_extraction` an accurate description or a deferred contradiction?"],
  },
  {
    id: "homeflow",
    name: "HomeFlow",
    identityRef: "homeflow",
    purpose: "Customer-facing spatial design, redesign and renovation product.",
    architecturalStanding: "reality",
    epistemicStanding: "established",
    boundary: {
      inside: ["spatial design state", "customer renovation artefacts"],
      outside: ["Atlas registries", "HTC job truth", "PII crossing the federation seam"],
      unresolved: [],
    },
    stewardshipRelations: ["r.homeflow.owns.spatial"],
    provenanceRelations: [],
    legalAssetRelations: [],
    continuity: {
      origin: declared("Independent Lovable project bf557339", src("src/modules/software/federation.ts")),
      predecessors: [],
      successors: [],
      lineage: ["home-flow-ai"],
      continuityHorizon: declared("Independent of Atlas release cycle", src("src/contracts/homeflow-boundary/v1/index.ts")),
    },
    truth: {
      canonicalTruthOwner: declared("homeflow", src("src/contracts/homeflow-boundary/v1/index.ts")),
      truthOwnerEvidence: ["e.hf.contract"],
    },
    relationships: relIdsFor("homeflow"),
    capabilitiesOffered: ["cap.spatial.redesign"],
    capabilitiesConsumed: ["cap.event.spine", "cap.identity.register"],
    capabilitiesDelegated: [],
    embodiments: ["svc.homeflow.standalone", "svc.homeflow.bridge"],
    perspectives: ["projection.federation", "projection.hub-topology"],
    provenanceRefs: ["e.hf.contract", "e.hf.bridge"],
    contradictions: [],
    unresolvedQuestions: [],
  },
  {
    id: "alice-chess",
    name: "Alice's Chess Companion",
    identityRef: "alice-chess",
    purpose: "Standalone learning product; first declared guest of AtlasHostContract/v1.",
    architecturalStanding: "reality",
    epistemicStanding: "established",
    boundary: {
      inside: ["learner state", "chess pedagogy"],
      outside: ["Atlas registries", "Atlas authority", "the identity named 'Alice'"],
      unresolved: ["Whether the guest seam is implemented or only declared"],
    },
    stewardshipRelations: [],
    provenanceRelations: [],
    legalAssetRelations: [],
    continuity: {
      origin: declared("Independent Lovable project f25ea24a", src("src/modules/software/federation.ts")),
      predecessors: [],
      successors: [],
      lineage: ["alice-chess"],
      continuityHorizon: absent("not-yet-declared", "No horizon declared for the guest product."),
    },
    truth: {
      canonicalTruthOwner: declared("alice-chess", src("src/contracts/atlas-host-contract.v1.ts")),
      truthOwnerEvidence: ["e.ac.host", "e.ac.fed"],
    },
    relationships: relIdsFor("alice-chess"),
    capabilitiesOffered: ["cap.education.practice"],
    capabilitiesConsumed: ["cap.identity.register", "cap.provenance.verify"],
    capabilitiesDelegated: [],
    embodiments: ["svc.alice-chess.standalone"],
    perspectives: ["projection.federation"],
    provenanceRefs: ["e.ac.host"],
    contradictions: ["cq.lineage-identity"],
    unresolvedQuestions: ["Naming proximity to the unresolved subject 'Alice' must not become identity."],
  },
  {
    id: "world-weaver",
    name: "The Forge / World Weaver",
    identityRef: "world-weaver",
    purpose: "Deep narrative and worldbuilding product.",
    architecturalStanding: "reality",
    epistemicStanding: "provisional",
    boundary: {
      inside: ["narrative world state"],
      outside: ["Atlas registries"],
      unresolved: ["No implemented federation edge located"],
    },
    stewardshipRelations: [],
    provenanceRelations: [],
    legalAssetRelations: [],
    continuity: {
      origin: declared("Independent Lovable project 995593f6", src("src/modules/software/federation.ts")),
      predecessors: [],
      successors: [],
      lineage: ["world-weaver"],
      continuityHorizon: absent("not-yet-declared", "Undeclared."),
    },
    truth: {
      canonicalTruthOwner: declared("world-weaver", src("src/modules/software/federation.ts")),
      truthOwnerEvidence: ["e.ww.fed"],
    },
    relationships: relIdsFor("world-weaver"),
    capabilitiesOffered: ["cap.media.narrative"],
    capabilitiesConsumed: [],
    capabilitiesDelegated: [],
    embodiments: ["svc.world-weaver.standalone"],
    perspectives: ["projection.federation"],
    provenanceRefs: ["e.ww.fed"],
    contradictions: [],
    unresolvedQuestions: ["Edge state 'declared' — do not read as implemented."],
  },
];

/** Promotion parity: every holon must trace back to a promoted subject. */
export function orphanHolons(): string[] {
  const promoted = new Set(SUBJECTS.filter((s) => s.promotedToHolon).map((s) => s.id));
  return HOLONS.filter((h) => !promoted.has(h.id)).map((h) => h.id);
}

/** Promoted subjects that never received a HolonRecord. */
export function unwrittenPromotions(): string[] {
  const written = new Set(HOLONS.map((h) => h.id));
  return SUBJECTS.filter((s) => s.promotedToHolon && !written.has(s.id)).map((s) => s.id);
}
