// Steward Research — shared types. See DOCTRINE.md.

export type ProvenanceMode = "direct_fetch" | "human_entry" | "model_inference";
export type EpistemicClass = "observed" | "reported" | "inferred" | "modelled" | "speculative";
export type RunStage =
  | "mission" | "boundary" | "sources" | "claims" | "identities"
  | "relationships" | "unknowns" | "models" | "promotion" | "complete";
export type ReviewStatus = "pending" | "accepted" | "rejected" | "returned";
export type CapabilityState = "allowed" | "not_implemented" | "prohibited";

export const RUN_STAGES: RunStage[] = [
  "mission", "boundary", "sources", "claims", "identities",
  "relationships", "unknowns", "models", "promotion", "complete",
];

export const EPISTEMIC_CLASSES: EpistemicClass[] = [
  "observed", "reported", "inferred", "modelled", "speculative",
];

/** Confidence dimensions. Each 0..1. The aggregate is derived from these. */
export interface ConfidenceDimensions {
  source_quality: number;
  corroboration: number;
  recency: number;
  directness: number;
}

export interface ResearchMission {
  id: string;
  name: string;
  question: string;
  status: string;
  created_at: string;
}

export interface ResearchBoundary {
  id: string;
  mission_id: string;
  inside: string[];
  outside: string[];
  rationale: string;
  review_status: ReviewStatus;
  reviewer_notes: string | null;
  reviewed_at: string | null;
}

export interface ResearchRun {
  id: string;
  mission_id: string;
  stage: RunStage;
  paused: boolean;
  checkpoint: Record<string, unknown>;
  updated_at: string;
}

export interface ResearchSource {
  id: string;
  mission_id: string;
  url: string;
  title: string | null;
  publisher: string | null;
  provenance_mode: ProvenanceMode;
  http_status: number | null;
  content_hash: string | null;
  content_type: string | null;
  byte_size: number | null;
  snapshot_path: string | null;
  inspected: boolean;
  retrieved_at: string | null;
}

export interface ResearchClaim {
  id: string;
  mission_id: string;
  statement: string;
  epistemic_class: EpistemicClass;
  dimensions: Partial<ConfidenceDimensions>;
  confidence: number;
  version: number;
  superseded_by: string | null;
  created_at: string;
}

export interface ResearchUnknown {
  id: string;
  mission_id: string;
  question: string;
  reason: string | null;
  blocking: boolean;
  resolved: boolean;
}

export interface ResearchModelRun {
  id: string;
  mission_id: string;
  scenario: string;
  assumptions: string[];
  trajectory: { step: string; note?: string }[];
  counter_model: { premise?: string; reasoning?: string };
  conditional: boolean;
  created_at: string;
}

export interface PromotionCandidate {
  id: string;
  mission_id: string;
  candidate_type: string;
  title: string;
  proposal: Record<string, unknown>;
  review_status: ReviewStatus;
  reviewer_notes: string | null;
  created_at: string;
}

export interface ResearchCapability {
  id: string;
  key: string;
  label: string;
  state: CapabilityState | string;
  notes: string | null;
}
