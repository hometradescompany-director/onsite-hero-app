// Holonarchy reconciliation — public barrel and snapshot assembly.
//
// ObservedHolonCapabilityGraphSnapshot v0.1. Inspection only.

import { CAPABILITIES } from "./capabilities";
import { CONTRADICTIONS } from "./contradictions";
import { HOLONS } from "./holons";
import { LEDGER } from "./ledger";
import { MIGRATION } from "./migration";
import { RELATIONSHIPS } from "./relationships";
import { SERVICES } from "./services";
import { SUBJECTS } from "./subjects";
import { SNAPSHOT_NAME, SNAPSHOT_VERSION, type HolonarchySnapshot, type UnresolvedQuestion } from "./types";

export * from "./types";
export * from "./discriminator";
export { SUBJECTS, promotionViolations, ev } from "./subjects";
export { HOLONS, orphanHolons, unwrittenPromotions } from "./holons";
export { RELATIONSHIPS, RELATIONSHIP_INVARIANTS, implicitAuthorityEdges, unprovenancedEdges } from "./relationships";
export { CAPABILITIES, capabilityById, unstewardedCapabilities } from "./capabilities";
export { SERVICES, servicesWithoutCapability } from "./services";
export { LEDGER, claimById, claimsGrantingImplementation } from "./ledger";
export { CONTRADICTIONS, rankedContradictions, contradictionWeight } from "./contradictions";
export { MIGRATION, executableMigrationItems } from "./migration";
export { PROJECTIONS, projectionById } from "./projections";

/** Questions the artefact refuses to answer without evidence. */
export const UNRESOLVED_QUESTIONS: UnresolvedQuestion[] = [
  {
    id: "uq.atlas-holon",
    subjects: ["atlas"],
    question: "Is Atlas a Holon, or the Policy layer through which Holons relate?",
    whyUnresolved: "Atlas both holds bounded identity and functions as the rule layer between identities.",
    resolvesWhen: "The generalised definition of bounded identity from RC-HUB-001 is written and applied to Atlas itself.",
  },
  {
    id: "uq.alice",
    subjects: ["alice"],
    question: "Does 'Alice' name an institutional-scale perspective, an identity, or only a product lineage?",
    whyUnresolved: "The only repository evidence is the product name 'Alice's Chess Companion'.",
    resolvesWhen: "A doctrine file declares Alice's layer, boundary and truth owner.",
  },
  {
    id: "uq.a1a1",
    subjects: ["a1-a1"],
    question: "Is A1-A1 Reality, Policy, Projection or an agent class?",
    whyUnresolved: "It exists in doctrine as a perspective lock, with no observed runtime expression.",
    resolvesWhen: "It passes the regeneration test at both macro and micro scale, or is recorded as non-architectural.",
  },
  {
    id: "uq.eyes-holon",
    subjects: ["eyes"],
    question: "Is Eyes a Holon with its own continuity, or a capability bundle Atlas owns?",
    whyUnresolved: "It has doctrine, boundaries and a CI gate, but no independent continuity or truth ownership.",
    resolvesWhen: "Eyes either declares continuity independent of Atlas, or is recorded permanently as an Atlas capability.",
  },
  {
    id: "uq.cropzero-steward",
    subjects: ["cropzero"],
    question: "Who stewards CropZero?",
    whyUnresolved: "Complete protocol, conformance suite and SDK; no federation entry and no declared owner.",
    resolvesWhen: "A steward is declared, or the absence is deliberately typed and accepted.",
  },
  {
    id: "uq.htc-extraction",
    subjects: ["htc"],
    question: "Is `fused_pending_extraction` a description of reality or a deferred contradiction?",
    whyUnresolved: "Truth ownership is declared to HTC while the runtime lives inside Atlas.",
    resolvesWhen: "An HTC boundary contract exists, or extraction is authorised.",
  },
];

export function buildSnapshot(): HolonarchySnapshot {
  return {
    name: SNAPSHOT_NAME,
    version: SNAPSHOT_VERSION,
    generatedFrom: [
      "src/atlas/core.ts",
      "src/modules/software/federation.ts",
      "src/modules/software/identity-ontology.ts",
      "src/contracts/",
      "src/modules/eyes/DOCTRINE.md",
      "src/modules/permissions/DOCTRINE.md",
      "src/witness/protocol/absence.ts",
      "src/cropzero/",
      "mem/doctrine/four-layers.md",
      "src/modules/ARCHITECTURE.md",
    ],
    subjects: SUBJECTS,
    holons: HOLONS,
    relationships: RELATIONSHIPS,
    capabilities: CAPABILITIES,
    services: SERVICES,
    ledger: LEDGER,
    contradictions: CONTRADICTIONS,
    migration: MIGRATION,
    unresolvedQuestions: UNRESOLVED_QUESTIONS,
  };
}

/** Headline counts for the inspection surface. Derived, never stored. */
export function snapshotSummary() {
  const s = buildSnapshot();
  return {
    subjects: s.subjects.length,
    holons: s.holons.length,
    relationships: s.relationships.length,
    capabilities: s.capabilities.length,
    services: s.services.length,
    claims: s.ledger.length,
    contradictions: s.contradictions.length,
    migrationItems: s.migration.length,
    unresolvedQuestions: s.unresolvedQuestions.length,
    unresolvedSubjects: s.subjects.filter((x) => x.currentClassification === "unresolved").length,
  };
}

export * as rehearsal from "./rehearsal";
export * as boundedIdentity from "./bounded-identity";
