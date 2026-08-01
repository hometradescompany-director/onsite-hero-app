// Atlas — Hub Core.
//
// Every Hub owns exactly one Core. The Core is immutable: it is the reason the
// Hub is constitutionally entitled to exist. Registries, consoles, spines and
// skins grow around it and may all be replaced. The Core may not.
//
// The Core is Reality + Policy only (see mem://doctrine/four-layers). It never
// describes screens, tables or implementations. It answers, permanently:
// who is this, what does it steward, where does it end, and what does it not
// yet know?
//
// Declarative data. Nothing here creates storage, permissions or events.

import type { HubId } from "./types";

/** The eight ratified Atlas primitives. Cores declare which they lean on hardest. */
export type Primitive =
  | "event" | "registry" | "capability" | "provenance"
  | "relationship" | "time" | "place" | "intent";

/** Incubation ladder. A Hub is never mature merely because it exists. */
export const INCUBATION_STAGES = [
  "observe", "record", "relate", "model",
  "challenge", "refine", "steward", "expand",
] as const;
export type IncubationStage = (typeof INCUBATION_STAGES)[number];

export interface CoherenceMeasure {
  /** What is being measured about this Hub's understanding of its domain. */
  id: string;
  name: string;
  /** How coherence is judged. Never a number pulled from nowhere. */
  test: string;
  /** 0–1 self-assessed, revised only with evidence. */
  score: number;
}

export interface UnknownFrontier {
  id: string;
  question: string;
  /** Why the Hub cannot answer it yet. */
  obstruction: string;
  /** What would have to become true for this to close. */
  resolves: string;
}

export interface HubCore {
  hubId: HubId;
  /** One sentence: the identity that exists in reality, not the software. */
  identity: string;
  /** Why stewardship of this identity is worth constitutional continuity. */
  purpose: string;
  /** What this Hub is answerable for. */
  stewardship: string[];
  /** Where this Hub ends. Boundaries are how a Hub avoids stretching past coherence. */
  boundaries: { inside: string[]; outside: string[] };
  /** Constitutional responsibilities that cannot be delegated to another Hub. */
  responsibilities: string[];
  /** The horizon over which continuity must survive. */
  continuityHorizon: string;
  /** Primitives this domain stresses hardest. */
  leansOn: Primitive[];
  coherence: CoherenceMeasure[];
  frontiers: UnknownFrontier[];
  maturity: IncubationStage;
  /** Hubs this Core suspects exist beside it, stated as identities not features. */
  suspects: string[];
}

export const HUB_CORES: HubCore[] = [
  {
    hubId: "htc",
    identity:
      "The continuous working relationship between a trade business, the properties it touches, and the people who carry the craft forward.",
    purpose:
      "Preserve procedural knowledge and property history that otherwise dies with the individual who held it.",
    stewardship: [
      "The procedural memory of the trade",
      "The lifecycle history of every property touched",
      "The competency development of every apprentice",
      "The commercial continuity that funds all of the above",
    ],
    boundaries: {
      inside: ["Work performed", "Knowledge transferred", "Property condition", "Obligations created"],
      outside: ["Regulation authorship", "Material manufacture", "Land title", "Clinical or ecological judgement"],
    },
    responsibilities: [
      "Never lose the reason a decision was made on site",
      "Never allow competency to be inferred from tenure",
      "Never let a property's history fragment across customers",
    ],
    continuityHorizon: "Generational — a property outlives every business that services it.",
    leansOn: ["event", "relationship", "place", "provenance"],
    coherence: [
      { id: "single-truth", name: "Single source of truth", test: "No fact is stored in two registries with independent write paths.", score: 0.72 },
      { id: "event-completeness", name: "Event completeness", test: "Every state change has a corresponding emitted event with an actor.", score: 0.58 },
      { id: "property-continuity", name: "Property continuity", test: "A property's timeline survives a change of owner, customer and contractor.", score: 0.64 },
    ],
    frontiers: [
      { id: "engagement-identity", question: "Is Quote → Job → Project → Maintenance one identity or four?", obstruction: "Open contradiction; four registries currently claim overlapping continuity.", resolves: "A regeneration test showing three of the four are Projections of one." },
      { id: "competency-evidence", question: "What constitutes evidence that a person can teach a task?", obstruction: "No observation primitive is ratified.", resolves: "Observation resolves as primitive or projection." },
    ],
    maturity: "steward",
    suspects: [
      "The trade guild that outlives any single business",
      "The supply network that constrains every schedule",
      "The regulatory body whose constraints are inherited, never authored",
    ],
  },
  {
    hubId: "ecology",
    identity:
      "A living system that nobody authored, nobody owns, and nobody fully understands, observed across horizons longer than the institutions observing it.",
    purpose:
      "Understand a system well enough that improvement does not become destruction.",
    stewardship: [
      "Observations and the honesty of their provenance",
      "Competing hypotheses held in superposition",
      "Irreversibility — knowing which interventions cannot be undone",
      "The frontier of what remains unknown",
    ],
    boundaries: {
      inside: ["Observation", "Trend", "Hypothesis", "Intervention", "Outcome"],
      outside: ["Land ownership", "Commercial extraction rights", "Policy enactment"],
    },
    responsibilities: [
      "Never present a derived trend as a witnessed fact",
      "Never collapse competing hypotheses before evidence forces it",
      "Never propose intervention before recording what is unknown",
    ],
    continuityHorizon: "Centuries — recharge, succession and soil form far slower than any record system.",
    leansOn: ["time", "provenance", "relationship", "place"],
    coherence: [
      { id: "fact-vs-reading", name: "Fact vs reading", test: "No trend can be written into a field that also accepts observations.", score: 0.55 },
      { id: "unknown-visibility", name: "Unknown visibility", test: "Every intervention proposal carries its open unknowns.", score: 0.40 },
      { id: "lag-tolerance", name: "Lag tolerance", test: "Cause and effect separated by decades remain linkable.", score: 0.35 },
    ],
    frontiers: [
      { id: "observation-primitive", question: "Is Observation a ninth primitive, or Event + Provenance?", obstruction: "Three sibling hubs now demand it; none proves irreducibility.", resolves: "Five-Gate Gauntlet run on Observation." },
      { id: "unowned-identity", question: "Can a Registry exist with a steward but no responsible party?", obstruction: "Capability assumes an actor who may be held to account.", resolves: "A capability model that binds to stewardship rather than ownership." },
    ],
    maturity: "record",
    suspects: [
      "The watershed that ignores every property boundary drawn across it",
      "The climate signal that no participant caused and none can prevent",
      "The indigenous knowledge lineage that predates every dataset",
    ],
  },
  {
    hubId: "healthcare",
    identity:
      "A person's continuity of care across every clinician, facility and decade that touches them.",
    purpose: "Ensure the record of a life is never fragmented by the institutions treating it.",
    stewardship: [
      "Continuity of the patient identity",
      "Confidentiality as a live constraint, not a setting",
      "The provenance of every clinical claim",
      "Time-critical decision support",
    ],
    boundaries: {
      inside: ["Encounter", "Observation", "Care plan", "Consent"],
      outside: ["Clinical judgement itself", "Insurance adjudication", "Drug approval"],
    },
    responsibilities: [
      "Never allow identity to fork silently",
      "Never expose a fact whose consent basis is unproven",
      "Never lose the ordering of time-critical events",
    ],
    continuityHorizon: "Lifetime, extending posthumously into lineage and public health.",
    leansOn: ["capability", "time", "provenance", "intent"],
    coherence: [
      { id: "consent-binding", name: "Consent binding", test: "Every read of a clinical fact resolves a consent basis.", score: 0.30 },
      { id: "identity-merge", name: "Identity merge safety", test: "Two records merged can be unmerged without loss.", score: 0.25 },
    ],
    frontiers: [
      { id: "consent-as-capability", question: "Is consent a Capability, an Intent, or a distinct constraint?", obstruction: "Capability grants; consent withholds and expires.", resolves: "Regeneration of consent from Capability + Time + Intent." },
    ],
    maturity: "observe",
    suspects: [
      "The public health identity that exists only in aggregate",
      "The research cohort that borrows identity without owning it",
    ],
  },
  {
    hubId: "property-stewardship",
    identity:
      "A built asset carried across owners, tenants, trades and decades as one continuous thing.",
    purpose: "Hold the memory of a building longer than anyone who occupies it.",
    stewardship: [
      "Asset lifespan and component replacement cycles",
      "Nested identity — estate, building, unit, component",
      "Obligation between parties who never meet",
    ],
    boundaries: {
      inside: ["Asset", "Component", "Condition", "Obligation"],
      outside: ["Trade execution", "Ecological outcomes", "Financing"],
    },
    responsibilities: [
      "Never let nesting collapse into a flat list",
      "Never lose an obligation at handover",
    ],
    continuityHorizon: "Building lifespan — 50 to 200 years.",
    leansOn: ["place", "relationship", "time", "intent"],
    coherence: [
      { id: "nesting", name: "Nesting integrity", test: "A component knows every ancestor without duplication.", score: 0.45 },
      { id: "handover", name: "Handover survival", test: "Obligations survive a change of owner and manager.", score: 0.32 },
    ],
    frontiers: [
      { id: "obligation-primitive", question: "Is Obligation a Projection of Intent + Relationship + Time?", obstruction: "Two hubs now demand it independently.", resolves: "Independent Rediscovery gate." },
    ],
    maturity: "relate",
    suspects: [
      "The insurer whose model quietly regulates every maintenance decision",
      "The standards body whose constraints are inherited",
    ],
  },
];

export function getCore(hubId: string): HubCore | undefined {
  return HUB_CORES.find((c) => c.hubId === hubId);
}

/** Coherence score for a hub: mean of its measures, 0 when it has none. */
export function coreCoherence(core: HubCore): number {
  if (!core.coherence.length) return 0;
  return core.coherence.reduce((n, m) => n + m.score, 0) / core.coherence.length;
}

/** Position on the incubation ladder, 0–1. Maturity is claimed, coherence is earned. */
export function maturityProgress(stage: IncubationStage): number {
  return (INCUBATION_STAGES.indexOf(stage) + 1) / INCUBATION_STAGES.length;
}
