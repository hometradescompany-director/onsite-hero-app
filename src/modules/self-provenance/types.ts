// Atlas Self-Provenance Line — pure types.
//
// Projection over the existing Event + Provenance + Relationship + Time
// primitives. No storage, no I/O, no new Reality primitive. See
// mem/doctrine/self-provenance-line-incubation.md.
//
// Deliberately does NOT resolve open contradiction #3 (AI Memory).

/** Where an observation entered Atlas from. Metadata, not a universe. */
export type ObservationZone = "internal" | "external" | "boundary";

/** How firmly a self-provenance fact is held. */
export type SelfStanding = "observed" | "derived" | "asserted" | "unknown";

/** Atlas may only claim native witness for her own runtime. */
export function permittedStandings(zone: ObservationZone): readonly SelfStanding[] {
  return zone === "internal"
    ? ["observed", "derived", "asserted", "unknown"]
    : ["derived", "asserted", "unknown"];
}

/** True when a claim would assert witness Atlas does not have. */
export function isBackdatedWitness(zone: ObservationZone, standing: SelfStanding): boolean {
  return !permittedStandings(zone).includes(standing);
}

/** Aspects of Atlas whose transitions the line must be able to replay. */
export type SelfAspect =
  | "identity"
  | "doctrine"
  | "firmware_policy"
  | "capability"
  | "adapter"
  | "registry"
  | "relationship"
  | "governance"
  | "release"
  | "contradiction"
  | "implementation_state";

/** One transition in Atlas's own lineage. Composed, never stored as truth here. */
export interface SelfTransition {
  aspect: SelfAspect;
  summary: string;
  zone: ObservationZone;
  standing: SelfStanding;
  /** When the change happened, or a typed absence when unestablished. */
  occurredAt: string | null;
  /** When Atlas recorded the claim. Never evidence of occurrence. */
  recordedAt: string;
  /** External source reference; bulk artefacts stay outside Atlas. */
  sourceRef: string | null;
  confidence: number | null;
  /** Required when occurredAt is null or standing is "unknown". */
  absenceReason?: string;
}

/** Inspectable query contract for the line. Read-only by construction. */
export interface SelfProvenanceQuery {
  aspects?: readonly SelfAspect[];
  zones?: readonly ObservationZone[];
  since?: string;
  until?: string;
  minStanding?: SelfStanding;
}

export interface SelfProvenanceLine {
  query: SelfProvenanceQuery;
  /** Ordered by occurredAt when known, else recordedAt, with the gap declared. */
  transitions: readonly SelfTransition[];
  /** Aspects the query covered but for which no evidence exists. */
  unknownAspects: readonly SelfAspect[];
  composedAt: string;
}

/**
 * Declared future adapter class: source stream -> parse observable facts ->
 * emit minimal Atlas-native events with provenance -> move on. Not built.
 * Not Saint Nick (which distributes accepted developments downstream).
 */
export const HISTORICAL_INGESTION_SEAM = {
  id: "historical_state_ingestion",
  status: "declared_only",
  retainsSourceMedia: false,
  emitsZone: "external",
  neverClaims: "observed",
} as const;
