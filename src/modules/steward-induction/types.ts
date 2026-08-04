// Steward Indoctrination — shared types. See DOCTRINE.md.
// Policy layer. Pure evaluation over caller-supplied inputs. No storage.

export type StewardStandingValue =
  | "candidate"
  | "aspirant"
  | "steward"
  | "elder"
  | "renounced";

export const STANDING_LADDER: StewardStandingValue[] = [
  "candidate",
  "aspirant",
  "steward",
  "elder",
  "renounced",
];

export interface StewardOathVersionRow {
  id: string;
  version: number;
  title: string;
  oath_text: string;
  media_link: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface StewardObservationKindRow {
  id: string;
  event_name: string;
  description: string | null;
  weight: number;
  window_days: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface StewardObservationRow {
  id: string;
  user_id: string;
  event_name: string;
  event_id: string | null;
  occurred_at: string;
  score_value: number;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface StewardThresholdRow {
  id: string;
  standing: StewardStandingValue;
  min_score: number;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface StewardStandingRow {
  id: string;
  user_id: string;
  standing: StewardStandingValue;
  score: number;
  oath_version_id: string | null;
  oath_acknowledged_at: string | null;
  inducted_at: string | null;
  inducted_by: string | null;
  revoked_at: string | null;
  revoked_by: string | null;
  reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReadinessInput {
  /** Observations for one user, sorted newest first. */
  observations: Pick<StewardObservationRow, "event_name" | "score_value" | "occurred_at">[];
  /** Active observation kinds keyed by event_name. */
  kinds: Record<string, Pick<StewardObservationKindRow, "weight" | "window_days">>;
  /** Active thresholds keyed by standing. */
  thresholds: Record<string, Pick<StewardThresholdRow, "min_score">>;
}

export type ReadinessRecommendation = "hold" | "candidate" | "ready";

export interface ReadinessResult {
  score: number;
  recommendation: ReadinessRecommendation;
  /** Highest standing whose min_score is met by the current score. */
  recommendedStanding: StewardStandingValue | null;
  /** Per-event contributions to the score. */
  contributions: Record<string, number>;
  reason: string;
}

export interface CandidateView {
  user_id: string;
  full_name: string | null;
  email: string | null;
  avatar_url: string | null;
  score: number;
  recommendation: ReadinessRecommendation;
  observation_count: number;
  last_observation_at: string | null;
}

export interface StewardRosterView {
  user_id: string;
  full_name: string | null;
  email: string | null;
  avatar_url: string | null;
  standing: StewardStandingValue;
  score: number;
  inducted_at: string | null;
  inducted_by_name: string | null;
  revoked_at: string | null;
}

/** One weighted signal, evaluated against the evidence a user has accumulated. */
export interface CriterionEvaluation {
  event_name: string;
  description: string | null;
  weight: number;
  window_days: number | null;
  /** Observations inside the window (the ones that actually count). */
  observation_count: number;
  /** Observations recorded but expired out of the window. */
  expired_count: number;
  contribution: number;
  last_observed_at: string | null;
  status: "passing" | "stale" | "missing";
}

/** One rung of the standing ladder, evaluated against the current score. */
export interface ThresholdEvaluation {
  standing: StewardStandingValue;
  min_score: number;
  description: string | null;
  met: boolean;
  /** Points still required to reach this rung (0 when met). */
  shortfall: number;
}

export interface CandidateEvaluation {
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
  /** Persisted standing row, if the user has one. */
  standing: StewardStandingRow | null;
  readiness: ReadinessResult;
  criteria: CriterionEvaluation[];
  ladder: ThresholdEvaluation[];
  observation_count: number;
  last_observation_at: string | null;
  recent_observations: Pick<StewardObservationRow, "event_name" | "score_value" | "occurred_at">[];
  /** Full evidence trail behind the readiness signals, newest first. */
  evidence_timeline: EvidenceTimelineEntry[];
}

/** One piece of evidence: when it happened, which signal it feeds, and where it came from. */
export interface EvidenceTimelineEntry {
  id: string;
  event_name: string;
  /** Human description of the signal this evidence feeds, if configured. */
  signal_description: string | null;
  occurred_at: string;
  recorded_at: string;
  score_value: number;
  /** Where the evidence came from: manual submission, system event, import, etc. */
  source: string;
  /** Free-text note captured with the evidence, when present. */
  note: string | null;
  /** Spine event this observation was derived from, when present. */
  event_id: string | null;
  /** False when the observation has aged out of its signal's rolling window. */
  counted: boolean;
  /** Age of the evidence in whole days at evaluation time. */
  age_days: number;
}

export interface EvaluableUser {
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
  standing: StewardStandingValue | null;
}

