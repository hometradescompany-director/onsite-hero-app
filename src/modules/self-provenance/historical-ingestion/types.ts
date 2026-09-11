// Atlas historical ingestion — versioned contract (pure types).
//
// Activates the declared `historical_state_ingestion` seam. This is
// RETROSPECTIVE RECONSTRUCTION, never native witness:
//   zone     ∈ external | boundary        (never internal)
//   standing ∈ derived | asserted | unknown (never observed)
//
// See mem/doctrine/self-provenance-line-incubation.md.

import type { ObservationZone, SelfAspect } from "../types";

export const HISTORICAL_BATCH_KIND = "AtlasHistoricalIngestionBatch/v1" as const;

/** Standing a retrospective claim may hold. `observed` is deliberately absent. */
export type HistoricalStanding = "derived" | "asserted" | "unknown";

export const HISTORICAL_STANDINGS: readonly HistoricalStanding[] = [
  "derived",
  "asserted",
  "unknown",
];

/** Zone a retrospective claim may carry. `internal` is deliberately absent. */
export type HistoricalZone = Extract<ObservationZone, "external" | "boundary">;

export const HISTORICAL_ZONES: readonly HistoricalZone[] = ["external", "boundary"];

export function isHistoricalZone(z: string): z is HistoricalZone {
  return (HISTORICAL_ZONES as readonly string[]).includes(z);
}

export function isHistoricalStanding(s: string): s is HistoricalStanding {
  return (HISTORICAL_STANDINGS as readonly string[]).includes(s);
}

/** Bounded routing taxonomy derived from deterministic metadata only. */
export type SourceCategory =
  | "lovable"
  | "github"
  | "atlas_ui"
  | "chatgpt"
  | "browser"
  | "email"
  | "messages"
  | "social"
  | "gallery"
  | "other"
  | "unknown";

export const SOURCE_CATEGORIES: readonly SourceCategory[] = [
  "lovable",
  "github",
  "atlas_ui",
  "chatgpt",
  "browser",
  "email",
  "messages",
  "social",
  "gallery",
  "other",
  "unknown",
];

/** Why a candidate is not eligible for emission. Always typed, never silent. */
export type IneligibilityReason =
  | "custody_unverified"
  | "occurrence_time_unknown"
  | "sensitive_content_withheld"
  | "material_contradiction"
  | "model_not_configured"
  | "invalid_interpretation"
  | "policy_skipped_category"
  | "no_observable_fact"
  | "unknown";

/**
 * Retrospective reconstruction vocabulary. Deliberately NOT the governance word
 * "accepted": nothing here is ratified by an authority. A reconstruction can at
 * most be admissible as a derived claim.
 *   recordable            — may be kept in the batch and inspected
 *   corroborated          — an independent surface agrees
 *   admissible_as_derived — may stand as a derived claim (never as observation)
 *   withheld              — refused, with a typed reason
 */
export type EligibilityState =
  | "recordable"
  | "corroborated"
  | "admissible_as_derived"
  | "withheld";

export const ELIGIBILITY_STATES: readonly EligibilityState[] = [
  "recordable",
  "corroborated",
  "admissible_as_derived",
  "withheld",
];

/** May be kept and inspected. Says nothing about emission. */
export function isRecordable(e: EligibilityState): boolean {
  return e !== "withheld";
}

/** Only an admissible derived claim may reach the spine. */
export function isEmissionEligible(e: EligibilityState): boolean {
  return e === "admissible_as_derived";
}

/** Custody linkage. Required on every candidate; no claim without a source. */
export interface CustodySourceRef {
  sourceProvider: "google_drive";
  sourceFileId: string;
  originalName: string;
  custodyObjectPath: string;
  sourceSha256: string;
  custodySha256: string;
}

export interface EvidenceRef {
  /** e.g. "software_registry", "git", "system_events", "lovable", "github". */
  surface: string;
  ref: string;
  /** What the independent surface asserts about the material identifier. */
  claim?: string;
  state: "available" | "not_configured" | "not_locatable";
}

export interface ContradictionRef {
  field: string;
  candidateValue: string | null;
  otherValue: string | null;
  otherRef: EvidenceRef;
  material: boolean;
}

/** Actual model usage, kept distinct from any heuristic estimate. */
export interface InterpretationUsage {
  model: string;
  /** True only when the numbers came from provider usage metadata. */
  actual: boolean;
  inputTokens: number;
  outputTokens: number;
  estimatedCostAud: number;
}

export interface HistoricalTransitionCandidate {
  candidateId: string;
  aspect: SelfAspect;
  /** Minimal, sanitized, human-readable statement of visible evidence. */
  summary: string;
  zone: HistoricalZone;
  standing: HistoricalStanding;
  /** Best-supported historical occurrence time, or null when unestablished. */
  occurredAt: string | null;
  /** Typed reason required whenever occurredAt is null. */
  occurredAtAbsence: string | null;
  /** When Atlas recorded the claim. Never evidence of occurrence. */
  recordedAt: string;
  confidence: number | null;
  custody: CustodySourceRef;
  category: SourceCategory;
  evidence: EvidenceRef[];
  corroboratedBy: EvidenceRef[];
  contradictions: ContradictionRef[];
  unresolved: EvidenceRef[];
  interpretationSource: "filename_metadata" | "image_model" | "steward_assertion";
  usage: InterpretationUsage | null;
  redacted: boolean;
  sensitiveWithheld: boolean;
  eligibility: EligibilityState;
  ineligibilityReason: IneligibilityReason | null;
  /** Deterministic dedup key; set once the claim is emission-shaped. */
  dedupKey: string | null;
  emittedEventName: string | null;
}

export interface CalibrationAccounting {
  selectedCount: number;
  skippedCount: number;
  skipReasons: Record<string, number>;
  categoryMix: Record<string, number>;
  /** Provider-reported usage only. */
  actualInputTokens: number;
  actualOutputTokens: number;
  actualCostAud: number;
  /** Atlas text-token heuristic; explicitly NOT a prediction of image cost. */
  heuristicEstimatedCostAud: number;
  heuristicComparable: false;
  acceptedCount: number;
  withheldCount: number;
  withheldRate: number;
  duplicateCount: number;
  corroboratedCount: number;
  contradictionCount: number;
  costPerAcceptedClaimAud: number | null;
}

export interface HistoricalIngestionBatch {
  kind: typeof HISTORICAL_BATCH_KIND;
  batchId: string;
  startedAt: string;
  completedAt: string;
  mode: "dry_run" | "calibration" | "full";
  /** Run-level blocker when nothing could be attempted. */
  blocker: { reason: IneligibilityReason | "blocked_by_custody"; detail: string } | null;
  candidates: HistoricalTransitionCandidate[];
  calibration: CalibrationAccounting;
}

/** Hard cap for Part Two. No full corpus run. */
export const CALIBRATION_MAX_IMAGES = 25;
