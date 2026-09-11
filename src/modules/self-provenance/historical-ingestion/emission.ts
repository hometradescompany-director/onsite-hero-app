// Emission eligibility + payload shaping — pure.
//
// The event spine requires an occurrence timestamp. Rather than contaminating
// the heartbeat with a fabricated "now", a claim with unknown occurrence time
// is WITHHELD with `occurrence_time_unknown`. The candidate survives in the
// batch and remains inspectable; only the spine row is refused.

import { isBackdatedWitness } from "../types";
import {
  isHistoricalStanding,
  isHistoricalZone,
  type HistoricalTransitionCandidate,
  type IneligibilityReason,
} from "./types";

export const HISTORICAL_TRANSITION_EVENT = "self_provenance.historical_transition_recorded";
export const HISTORICAL_INGESTION_RUN_EVENT = "self_provenance.historical_ingestion_run";
export const HISTORICAL_EVENT_PILLAR = "steward" as const;

export type EmissionDecision =
  | { emit: true; dedupKey: string }
  | { emit: false; reason: IneligibilityReason };

/** Deterministic: the same logical claim always yields the same key. */
export function dedupKeyFor(c: HistoricalTransitionCandidate): string {
  return [
    "self_provenance.historical",
    c.custody.sourceFileId,
    c.custody.custodySha256.slice(0, 16),
    c.aspect,
    c.occurredAt ?? "unknown_time",
  ].join(":");
}

export function decideEmission(c: HistoricalTransitionCandidate): EmissionDecision {
  if (!c.custody.sourceSha256 || c.custody.sourceSha256 !== c.custody.custodySha256) {
    return { emit: false, reason: "custody_unverified" };
  }
  if (!isHistoricalZone(c.zone)) return { emit: false, reason: "unknown" };
  if (!isHistoricalStanding(c.standing)) return { emit: false, reason: "unknown" };
  // Defence in depth: an external zone can never carry native witness.
  if (isBackdatedWitness(c.zone, c.standing)) return { emit: false, reason: "unknown" };
  if (c.sensitiveWithheld) return { emit: false, reason: "sensitive_content_withheld" };
  if (c.contradictions.some((x) => x.material)) {
    return { emit: false, reason: "material_contradiction" };
  }
  if (c.eligibility === "withheld") {
    return { emit: false, reason: c.ineligibilityReason ?? "unknown" };
  }
  if (!c.occurredAt) return { emit: false, reason: "occurrence_time_unknown" };
  if (!c.summary.trim()) return { emit: false, reason: "no_observable_fact" };
  return { emit: true, dedupKey: dedupKeyFor(c) };
}

export interface HistoricalEventRow {
  name: string;
  pillar: typeof HISTORICAL_EVENT_PILLAR;
  /** The historical occurrence — never the recording instant. */
  occurredAt: string;
  dedupKey: string;
  /** JSON-safe by construction: primitives, arrays and plain objects only. */
  payload: Record<string, any>;
}

/** Payload carries no bytes, no base64, no OCR dump, no prompt. */
export function buildHistoricalEvent(c: HistoricalTransitionCandidate): HistoricalEventRow | null {
  const decision = decideEmission(c);
  if (!decision.emit) return null;
  return {
    name: HISTORICAL_TRANSITION_EVENT,
    pillar: HISTORICAL_EVENT_PILLAR,
    occurredAt: c.occurredAt as string,
    dedupKey: decision.dedupKey,
    payload: {
      historical_reconstruction: true,
      aspect: c.aspect,
      summary: c.summary,
      zone: c.zone,
      standing: c.standing,
      confidence: c.confidence,
      recorded_at: c.recordedAt,
      category: c.category,
      interpretation_source: c.interpretationSource,
      source_ref: {
        provider: c.custody.sourceProvider,
        source_file_id: c.custody.sourceFileId,
        custody_object_path: c.custody.custodyObjectPath,
        source_sha256: c.custody.sourceSha256,
        custody_sha256: c.custody.custodySha256,
      },
      reconciliation: {
        corroborated: c.corroboratedBy.map((e) => `${e.surface}:${e.ref}`),
        unresolved: c.unresolved.map((e) => `${e.surface}:${e.ref}`),
        contradictions: c.contradictions.length,
      },
      redacted: c.redacted,
    },
  };
}

/** Mark the candidate with the outcome of the emission decision. */
export function applyEmissionDecision(
  c: HistoricalTransitionCandidate,
): HistoricalTransitionCandidate {
  const d = decideEmission(c);
  if (!d.emit) {
    return { ...c, eligibility: "withheld", ineligibilityReason: d.reason, dedupKey: null };
  }
  return {
    ...c,
    eligibility: "admissible_as_derived",
    ineligibilityReason: null,
    dedupKey: d.dedupKey,
    emittedEventName: HISTORICAL_TRANSITION_EVENT,
  };
}
