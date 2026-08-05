// Recursive Auditability — pure composition. No storage, no I/O.
import {
  LEVEL_SCALE,
  observed,
  unobserved,
  type AuditConsequence,
  type AuditEdgeEntry,
  type AuditEventEntry,
  type AuditOrigin,
  type AuditProvenanceEntry,
  type AuditableBody,
  type AuditableLevel,
  type SpiralDirection,
} from "./types";
import {
  deriveHeartbeat,
  policyForLevel,
  type HeartbeatPolicy,
} from "./lib/heartbeat";

const LEVEL_BY_COSMOS_KIND: Record<string, AuditableLevel> = {
  universe: "atlas",
  galaxy: "domain",
  system: "console",
  planet: "module",
  moon: "registry",
  belt: "registry",
};

/** Map any known object kind onto the auditability ladder. */
export function levelOf(kind: string): AuditableLevel {
  const cosmos = LEVEL_BY_COSMOS_KIND[kind];
  if (cosmos) return cosmos;
  if (kind === "atlas" || kind === "os") return "atlas";
  if (kind === "system_event" || kind === "event") return "event";
  if (kind === "steward" || kind === "steward_identity") return "steward";
  if (kind === "domain" || kind === "pillar") return "domain";
  if (kind === "console") return "console";
  if (kind === "module") return "module";
  if (kind === "registry") return "registry";
  return "entity";
}

export function scaleOf(level: AuditableLevel): number {
  return LEVEL_SCALE[level];
}

/**
 * At large scale the inward arm dominates (where a body came from); at small
 * scale the outward arm dominates (where its effects are expected to go).
 * Every level supports both — this only chooses emphasis.
 */
export function emphasisFor(level: AuditableLevel): SpiralDirection {
  const s = scaleOf(level);
  if (s >= 0.7) return "inward";
  if (s <= 0.4) return "outward";
  return "both";
}

export interface ComposeInput {
  kind: string;
  id: string;
  label: string;
  events?: AuditEventEntry[] | null;
  edges?: AuditEdgeEntry[] | null;
  provenance?: AuditProvenanceEntry[] | null;
  origin?: AuditOrigin[] | null;
  consequence?: AuditConsequence[] | null;
  /**
   * The body's most recent pulse. Defaults to the newest supplied event, so
   * heartbeat is derived from the timeline that already exists rather than a
   * second source of truth.
   */
  lastObservedAt?: string | null;
  /** Overrides the level's declared expected interval. */
  heartbeatPolicy?: HeartbeatPolicy | null;
  observedAt?: string;
}

/** Newest event timestamp in a timeline, or null. */
function newestEventAt(events?: AuditEventEntry[] | null): string | null {
  if (!events || events.length === 0) return null;
  return events.reduce(
    (max, e) => (max === null || Date.parse(e.occurredAt) > Date.parse(max) ? e.occurredAt : max),
    null as string | null,
  );
}

/**
 * Compose an auditable body. Missing inputs become an explicit `unobserved`
 * standing, never an empty pretence of completeness.
 */
export function composeAuditableBody(input: ComposeInput): AuditableBody {
  const level = levelOf(input.kind);
  const policy = input.heartbeatPolicy ?? policyForLevel(level);
  const lastObservedAt =
    input.lastObservedAt !== undefined ? input.lastObservedAt : newestEventAt(input.events);

  return {
    identity: { kind: input.kind, id: input.id, label: input.label, level },
    eventTimeline: input.events
      ? observed(input.events)
      : unobserved("No event stream reachable for this body yet."),
    edgeTimeline: input.edges
      ? observed(input.edges)
      : unobserved("No relationship stream reachable for this body yet."),
    origin: input.origin
      ? observed(input.origin)
      : unobserved("Origin not declared at this level."),
    consequence: input.consequence
      ? observed(input.consequence)
      : unobserved("Downstream obligations not declared at this level."),
    provenance: input.provenance
      ? observed(input.provenance)
      : unobserved("No provenance recorded for this body."),
    heartbeat: policy
      ? observed(deriveHeartbeat({ lastObservedAt, policy, now: input.observedAt ? new Date(input.observedAt) : undefined }))
      : unobserved(`No expected pulse interval declared for the ${level} level.`),
    observedAt: input.observedAt ?? new Date().toISOString(),
  };
}

/** How complete this body's own audit is — 0..1, and what is missing. */
export function auditCompleteness(body: AuditableBody): {
  ratio: number;
  missing: string[];
} {
  const fields: Array<[string, { observed: boolean }]> = [
    ["events", body.eventTimeline],
    ["relationships", body.edgeTimeline],
    ["origin", body.origin],
    ["consequence", body.consequence],
    ["provenance", body.provenance],
  ];
  const missing = fields.filter(([, f]) => !f.observed).map(([n]) => n);
  return { ratio: (fields.length - missing.length) / fields.length, missing };
}

/** A body Atlas can always answer for itself, without a database round-trip. */
export function atlasSelfBody(observedAt?: string): AuditableBody {
  return composeAuditableBody({
    kind: "atlas",
    id: "atlas",
    label: "Atlas",
    origin: [
      {
        kind: "doctrine",
        id: "kernel",
        label: "Kernel doctrine",
        reason: "Atlas inherits its event shape and identity contract from the Kernel.",
      },
      {
        kind: "doctrine",
        id: "universal-registry",
        label: "Universal Registry Framework",
        reason: "Every meaningful domain becomes a registry with the seven duties.",
      },
    ],
    consequence: [
      {
        target: "*.*",
        label: "Every registry event",
        reason: "Atlas is obliged to keep every emitted event auditable and replayable.",
      },
    ],
    observedAt,
  });
}
