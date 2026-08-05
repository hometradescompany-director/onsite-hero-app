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
 * A field that has not been observed yet. Never fabricate a value —
 * representation must declare its own boundaries.
 */
export interface Unobserved {
  observed: false;
  reason: string;
}

export type Observed<T> = { observed: true; value: T } | Unobserved;

export function observed<T>(value: T): Observed<T> {
  return { observed: true, value };
}

export function unobserved(reason: string): Unobserved {
  return { observed: false, reason };
}

export function valueOf<T>(o: Observed<T>, fallback: T): T {
  return o.observed ? o.value : fallback;
}

/** One thing that happened to this body. */
export interface AuditEventEntry {
  id: string;
  name: string;
  pillar: string;
  occurredAt: string;
  actorUserId: string | null;
}

/** One binding this body holds, and since when. */
export interface AuditEdgeEntry {
  id: string;
  relation: string;
  direction: "outbound" | "inbound";
  otherKind: string;
  otherId: string;
  since: string;
}

/** Where a fact about this body came from. */
export interface AuditProvenanceEntry {
  id: string;
  source: string;
  sourceRef: string | null;
  confidence: number | null;
  capturedAt: string;
}

/** Inward spiral: origin, provenance, inherited constraints. */
export interface AuditOrigin {
  kind: string;
  id: string;
  label: string;
  /** Why this body descends from that one. */
  reason: string;
}

/** Outward spiral: consequence, emitted effects, downstream obligations. */
export interface AuditConsequence {
  /** An event name pattern or a downstream body. */
  target: string;
  label: string;
  reason: string;
}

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
