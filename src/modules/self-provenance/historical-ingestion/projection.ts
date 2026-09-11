// Read-only projection: accepted historical transitions -> SelfProvenanceLine.
//
// Pure. Composes existing primitives; creates no memory store and resolves no
// contradiction. Unknowns stay declared, never sorted away.

import type { SelfProvenanceLine, SelfProvenanceQuery, SelfTransition, SelfAspect } from "../types";
import type { HistoricalTransitionCandidate } from "./types";

export function toSelfTransition(c: HistoricalTransitionCandidate): SelfTransition {
  return {
    aspect: c.aspect,
    summary: c.summary,
    zone: c.zone,
    standing: c.standing,
    occurredAt: c.occurredAt,
    recordedAt: c.recordedAt,
    sourceRef: `${c.custody.sourceProvider}:${c.custody.sourceFileId}`,
    confidence: c.confidence,
    ...(c.occurredAt === null || c.standing === "unknown"
      ? { absenceReason: c.occurredAtAbsence ?? "occurrence time not established" }
      : {}),
  };
}

/**
 * Ordering: known `occurredAt` first, most recent first. Transitions with no
 * established occurrence time are appended after, ordered by `recordedAt`, and
 * the gap is declared rather than papered over with the recording instant.
 */
export function projectSelfProvenanceLine(input: {
  candidates: readonly HistoricalTransitionCandidate[];
  query?: SelfProvenanceQuery;
  composedAt: string;
}): SelfProvenanceLine {
  const query = input.query ?? {};
  const accepted = input.candidates.filter((c) => c.eligibility === "admissible_as_derived");

  const filtered = accepted.filter((c) => {
    if (query.aspects && !query.aspects.includes(c.aspect)) return false;
    if (query.zones && !query.zones.includes(c.zone)) return false;
    if (query.since && c.occurredAt && c.occurredAt < query.since) return false;
    if (query.until && c.occurredAt && c.occurredAt > query.until) return false;
    return true;
  });

  const timed = filtered
    .filter((c) => c.occurredAt !== null)
    .sort((a, b) => (b.occurredAt as string).localeCompare(a.occurredAt as string));
  const untimed = filtered
    .filter((c) => c.occurredAt === null)
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));

  const present = new Set(filtered.map((c) => c.aspect));
  const requested: readonly SelfAspect[] = query.aspects ?? [];
  const unknownAspects = requested.filter((a) => !present.has(a));

  return {
    query,
    transitions: [...timed, ...untimed].map(toSelfTransition),
    unknownAspects,
    composedAt: input.composedAt,
  };
}
