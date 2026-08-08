// Recursive Auditability — pure composition. No storage, no I/O.
import {
  LEVEL_SCALE,
  OBSERVABILITY_WEIGHT,
  inferred,
  observed,
  standing,
  unobserved,
  type AbsenceKind,
  type AuditConsequence,
  type AuditEdgeEntry,
  type AuditEventEntry,
  type AuditFact,
  type AuditOrigin,
  type AuditProvenanceEntry,
  type AuditableBody,
  type AuditableLevel,
  type EpistemicStanding,
  type FactInput,
  type ObservabilityState,
  type Observed,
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

/** Fill in a default standing for any fact that did not declare one. */
function withStanding<T extends AuditFact>(
  entries: ReadonlyArray<FactInput<T>> | null | undefined,
  fallback: EpistemicStanding,
): T[] | null {
  if (!entries) return null;
  return entries.map((e) => ({ ...e, standing: e.standing ?? fallback }) as T);
}

/**
 * The weakest standing present in a set of facts — a collection is only as
 * firmly known as its least certain member.
 */
export function weakestStanding(
  facts: ReadonlyArray<AuditFact>,
  fallback: ObservabilityState = "observed",
): ObservabilityState {
  return facts.reduce<ObservabilityState>(
    (worst, f) =>
      OBSERVABILITY_WEIGHT[f.standing.observability] < OBSERVABILITY_WEIGHT[worst]
        ? f.standing.observability
        : worst,
    fallback,
  );
}

/** Wrap a fact list in the field-level state implied by its members. */
function fieldOf<T extends AuditFact>(
  entries: T[] | null,
  missingReason: string,
  inferredReason: string,
  absence: AbsenceKind = "unknown",
): Observed<T[]> {
  if (!entries) return unobserved(missingReason, absence);
  const worst = weakestStanding(entries);
  if (worst === "observed") return observed(entries);
  if (worst === "unobserved") return unobserved(missingReason, absence);
  return worst === "inferred"
    ? inferred(entries, inferredReason)
    : { observed: true, state: "expected", value: entries, reason: inferredReason };
}

export interface ComposeInput {
  kind: string;
  id: string;
  label: string;
  events?: ReadonlyArray<FactInput<AuditEventEntry>> | null;
  edges?: ReadonlyArray<FactInput<AuditEdgeEntry>> | null;
  provenance?: ReadonlyArray<FactInput<AuditProvenanceEntry>> | null;
  origin?: ReadonlyArray<FactInput<AuditOrigin>> | null;
  consequence?: ReadonlyArray<FactInput<AuditConsequence>> | null;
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
function newestEventAt(
  events?: ReadonlyArray<{ occurredAt: string }> | null,
): string | null {
  if (!events || events.length === 0) return null;
  return events.reduce(
    (max, e) => (max === null || Date.parse(e.occurredAt) > Date.parse(max) ? e.occurredAt : max),
    null as string | null,
  );
}

/**
 * Compose an auditable body. Missing inputs become an explicit `unobserved`
 * standing, never an empty pretence of completeness. Every returned fact
 * carries its own observability state, so the projection layer never has to
 * reverse-engineer epistemic status from missing fields or source names.
 */
export function composeAuditableBody(input: ComposeInput): AuditableBody {
  const level = levelOf(input.kind);
  const policy = input.heartbeatPolicy ?? policyForLevel(level);
  const lastObservedAt =
    input.lastObservedAt !== undefined ? input.lastObservedAt : newestEventAt(input.events);

  const events = withStanding<AuditEventEntry>(
    input.events,
    standing("observed", "system_events", 1),
  );
  const edges = withStanding<AuditEdgeEntry>(
    input.edges,
    standing("observed", "entity_relationships", 1),
  );
  const provenance = withStanding<AuditProvenanceEntry>(
    input.provenance,
    standing("observed", "registry_provenance", 1),
  );
  const origin = withStanding<AuditOrigin>(
    input.origin,
    standing("inferred", "derived:inbound_edges", 0.6, "Derived from inbound relationships."),
  );
  const consequence = withStanding<AuditConsequence>(
    input.consequence,
    standing("inferred", "derived:outbound_edges", 0.6, "Derived from outbound relationships."),
  );

  return {
    identity: { kind: input.kind, id: input.id, label: input.label, level },
    eventTimeline: fieldOf(
      events,
      "No event stream reachable for this body yet.",
      "Timeline contains facts that were not read directly from the spine.",
      "not_locatable",
    ),
    edgeTimeline: fieldOf(
      edges,
      "No relationship stream reachable for this body yet.",
      "Bindings contain facts that were not read directly from the relationship registry.",
      "not_locatable",
    ),
    origin: fieldOf(
      origin,
      "Origin not declared at this level.",
      "Origin derived from inbound relationships rather than declared.",
      "never_existed",
    ),
    consequence: fieldOf(
      consequence,
      "Downstream obligations not declared at this level.",
      "Consequence derived from outbound relationships rather than declared.",
      "never_existed",
    ),
    provenance: fieldOf(
      provenance,
      "No provenance recorded for this body.",
      "Provenance partially derived rather than recorded.",
      "provenance_lost",
    ),
    heartbeat: policy
      ? inferred(
          deriveHeartbeat({
            lastObservedAt,
            policy,
            now: input.observedAt ? new Date(input.observedAt) : undefined,
          }),
          "Liveness derived from the recency of the newest observed event.",
        )
      : unobserved(
          `No expected pulse interval declared for the ${level} level.`,
          "never_existed",
        ),
    observedAt: input.observedAt ?? new Date().toISOString(),
  };
}

/**
 * How complete this body's own audit is — 0..1, and what is missing.
 * Inferred and expected fields count partially; they are never treated as
 * either fully observed or wholly absent.
 */
export function auditCompleteness(body: AuditableBody): {
  ratio: number;
  missing: string[];
  states: Record<string, ObservabilityState>;
} {
  const fields: Array<[string, { state: ObservabilityState }]> = [
    ["events", body.eventTimeline],
    ["relationships", body.edgeTimeline],
    ["origin", body.origin],
    ["consequence", body.consequence],
    ["provenance", body.provenance],
  ];
  const missing = fields.filter(([, f]) => f.state === "unobserved").map(([n]) => n);
  const total = fields.reduce((sum, [, f]) => sum + OBSERVABILITY_WEIGHT[f.state], 0);
  return {
    ratio: total / fields.length,
    missing,
    states: Object.fromEntries(fields.map(([n, f]) => [n, f.state])),
  };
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
        standing: standing("observed", "doctrine:kernel", 1),
      },
      {
        kind: "doctrine",
        id: "universal-registry",
        label: "Universal Registry Framework",
        reason: "Every meaningful domain becomes a registry with the seven duties.",
        standing: standing("observed", "doctrine:universal-registry", 1),
      },
    ],
    consequence: [
      {
        target: "*.*",
        label: "Every registry event",
        reason: "Atlas is obliged to keep every emitted event auditable and replayable.",
        standing: standing(
          "expected",
          "doctrine:kernel",
          null,
          "An obligation Atlas holds itself to, not a witnessed effect.",
        ),
      },
    ],
    observedAt,
  });
}
