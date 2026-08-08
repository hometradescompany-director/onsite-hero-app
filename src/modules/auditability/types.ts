// Recursive Auditability — shared types.
//
// Candidate doctrine: every independent level of Atlas carries the same two
// timelines (events + relationships). Auditability repeats at every scale
// rather than being inherited downward from the top.
//
// See mem/doctrine/recursive-auditability.md (held, not ratified).

import type { HeartbeatReading } from "./lib/heartbeat";
export type { HeartbeatReading };


/** The scales at which an auditable body can exist. */
export type AuditableLevel =
  | "event"
  | "entity"
  | "registry"
  | "module"
  | "console"
  | "domain"
  | "steward"
  | "atlas";

/** Relative weight of a level, used only for geometry, never for authority. */
export const LEVEL_SCALE: Record<AuditableLevel, number> = {
  event: 0.1,
  entity: 0.25,
  registry: 0.4,
  module: 0.55,
  console: 0.7,
  domain: 0.85,
  steward: 0.92,
  atlas: 1,
};

/**
 * Epistemic status of a returned fact.
 *
 * - `observed`   — read directly from a source of truth.
 * - `inferred`   — derived from observed facts by a declared rule.
 * - `expected`   — asserted by declaration or policy, not yet witnessed.
 * - `unobserved` — no reachable source; the absence itself is the fact.
 *
 * These four are never collapsed. Representation may style them differently
 * but must not merge them (C16 representation envelope).
 */
export type ObservabilityState = "observed" | "inferred" | "expected" | "unobserved";

export const OBSERVABILITY_STATES: ReadonlyArray<ObservabilityState> = [
  "observed",
  "inferred",
  "expected",
  "unobserved",
];

export const OBSERVABILITY_LABEL: Record<ObservabilityState, string> = {
  observed: "Observed",
  inferred: "Inferred",
  expected: "Expected",
  unobserved: "Unobserved",
};

/**
 * The epistemic standing carried by every returned fact: what kind of knowing
 * it is, where it came from, and how strongly it is held.
 */
export interface EpistemicStanding {
  observability: ObservabilityState;
  /** Source of the claim, e.g. "system_events", "derived:edge_direction". */
  provenance: string;
  /** 0..1 when quantified, null when the source does not quantify it. */
  confidence: number | null;
  /** Required when observability is `unobserved`; optional otherwise. */
  reason?: string;
}

export function standing(
  observability: ObservabilityState,
  provenance: string,
  confidence: number | null = null,
  reason?: string,
): EpistemicStanding {
  return { observability, provenance, confidence, ...(reason ? { reason } : {}) };
}

/**
 * Why a fact is absent — the "Preserve the Path" taxonomy.
 *
 * Absence alone must never collapse these into one meaning. A value that was
 * deliberately deleted, one that was rejected by governance and one that never
 * existed are three different facts about reality, not one empty field.
 */
export type AbsenceKind =
  | "never_existed"
  | "not_locatable"
  | "deleted"
  | "superseded"
  | "corrupted"
  | "rejected"
  | "provenance_lost"
  | "unknown";

export const ABSENCE_KINDS: ReadonlyArray<AbsenceKind> = [
  "never_existed",
  "not_locatable",
  "deleted",
  "superseded",
  "corrupted",
  "rejected",
  "provenance_lost",
  "unknown",
];

export const ABSENCE_LABEL: Record<AbsenceKind, string> = {
  never_existed: "Never existed",
  not_locatable: "Existed, not locatable",
  deleted: "Deliberately deleted",
  superseded: "Superseded by a later state",
  corrupted: "Corrupted or incompletely transmitted",
  rejected: "Rejected by validation or governance",
  provenance_lost: "Provenance lost",
  unknown: "Status genuinely unknown",
};

/**
 * A field that has not been observed yet. Never fabricate a value —
 * representation must declare its own boundaries, including *which kind* of
 * absence this is.
 */
export interface Unobserved {
  observed: false;
  state: "unobserved";
  reason: string;
  absence: AbsenceKind;
}

export type Observed<T> =
  | {
      observed: true;
      /** Never "unobserved" on this arm — a present value is one of the other three. */
      state: Exclude<ObservabilityState, "unobserved">;
      value: T;
      /** Why the value carries that state, when it is not directly observed. */
      reason?: string;
    }
  | Unobserved;

export function observed<T>(value: T): Observed<T> {
  return { observed: true, state: "observed", value };
}

export function inferred<T>(value: T, reason: string): Observed<T> {
  return { observed: true, state: "inferred", value, reason };
}

export function expected<T>(value: T, reason: string): Observed<T> {
  return { observed: true, state: "expected", value, reason };
}

/**
 * Declare an absence. The kind defaults to `unknown` — an honest default that
 * never claims more than was actually established.
 */
export function unobserved(reason: string, absence: AbsenceKind = "unknown"): Unobserved {
  return { observed: false, state: "unobserved", reason, absence };
}

export function valueOf<T>(o: Observed<T>, fallback: T): T {
  return o.observed ? o.value : fallback;
}

/** How much a field's epistemic state counts toward audit completeness. */
export const OBSERVABILITY_WEIGHT: Record<ObservabilityState, number> = {
  observed: 1,
  inferred: 0.66,
  expected: 0.33,
  unobserved: 0,
};

/** Every returned fact declares its own standing. */
export interface AuditFact {
  standing: EpistemicStanding;
}

/** One thing that happened to this body. */
export interface AuditEventEntry extends AuditFact {
  id: string;
  name: string;
  pillar: string;
  occurredAt: string;
  actorUserId: string | null;
}

/** One binding this body holds, and since when. */
export interface AuditEdgeEntry extends AuditFact {
  id: string;
  relation: string;
  direction: "outbound" | "inbound";
  otherKind: string;
  otherId: string;
  since: string;
}

/** Where a fact about this body came from. */
export interface AuditProvenanceEntry extends AuditFact {
  id: string;
  source: string;
  sourceRef: string | null;
  confidence: number | null;
  capturedAt: string;
}

/** Inward spiral: origin, provenance, inherited constraints. */
export interface AuditOrigin extends AuditFact {
  kind: string;
  id: string;
  label: string;
  /** Why this body descends from that one. */
  reason: string;
}

/** Outward spiral: consequence, emitted effects, downstream obligations. */
export interface AuditConsequence extends AuditFact {
  /** An event name pattern or a downstream body. */
  target: string;
  label: string;
  reason: string;
}

/** Inputs may omit standing; the contract fills it before it is returned. */
export type FactInput<T extends AuditFact> = Omit<T, "standing"> & {
  standing?: EpistemicStanding;
};

/**
 * The single shape every level answers with. Composed from existing sources
 * only — system_events, entity_relationships, registry_provenance.
 */
export interface AuditableBody {
  identity: {
    kind: string;
    id: string;
    label: string;
    level: AuditableLevel;
  };
  eventTimeline: Observed<AuditEventEntry[]>;
  edgeTimeline: Observed<AuditEdgeEntry[]>;
  origin: Observed<AuditOrigin[]>;
  consequence: Observed<AuditConsequence[]>;
  provenance: Observed<AuditProvenanceEntry[]>;
  /**
   * Observed liveness of this body, derived from the recency of its last
   * event. Unobserved when the level declares no expected pulse interval —
   * silence is never reported as health.
   */
  heartbeat: Observed<HeartbeatReading>;
  /** When this projection was assembled. */
  observedAt: string;
}

/** Which arm of the spiral a lens is emphasising. */
export type SpiralDirection = "inward" | "outward" | "both";
