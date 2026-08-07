/**
 * Pure shaping between database rows and atlas-knowledge/v1.
 * No IO here so the boundary rules are testable without a database.
 */
import {
  ATLAS_KNOWLEDGE_CONTRACT,
  EXPOSED_REVIEW_STATES,
  type ConfidenceReading,
  type EvidenceType,
  type ExposedReviewState,
  type KnowledgeItem,
  type KnowledgeRequest,
  type KnowledgeResponse,
  type ProvenanceReference,
  type UnavailableNote,
} from "@/contracts/atlas-knowledge/v1";

export interface ClaimRow {
  id: string;
  claim_normalised: string;
  claim_original: string | null;
  claim_original_language: string | null;
  spatial_entity: string;
  orientation: string | null;
  orientation_dependent: boolean;
  environment_context: string | null;
  intended_outcome: string | null;
  evidence_type: string;
  source_quality: number | string;
  corroboration: number | string;
  recency: number | string;
  directness: number | string;
  confidence: number | string;
  uncertainty_note: string | null;
  cultural_context: string | null;
  testability: string;
  review_state: string;
  version: number;
  enabled: boolean;
  tradition?: { name: string; school: string } | null;
  sources?: SourceRow[];
  contradictions?: { contradicts_claim_id: string }[];
}

export interface SourceRow {
  source_id: string | null;
  citation: string | null;
  quoted_passage: string | null;
  translation_note: string | null;
  source?: { publisher: string | null; retrieved_at: string | null } | null;
}

const num = (v: number | string): number => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};

/** Review states that may cross the boundary at a given minimum. */
export function allowedReviewStates(min: ExposedReviewState): ExposedReviewState[] {
  return min === "approved" ? ["approved"] : EXPOSED_REVIEW_STATES;
}

export function readConfidence(row: ClaimRow): ConfidenceReading {
  return {
    aggregate: num(row.confidence),
    source_quality: num(row.source_quality),
    corroboration: num(row.corroboration),
    recency: num(row.recency),
    directness: num(row.directness),
  };
}

function provenanceOf(row: ClaimRow): ProvenanceReference[] {
  return (row.sources ?? []).map((s) => ({
    source_id: s.source_id,
    citation: s.citation,
    publisher: s.source?.publisher ?? null,
    retrieved_at: s.source?.retrieved_at ?? null,
    quoted_passage: s.quoted_passage,
    translation_note: s.translation_note,
  }));
}

/**
 * Serialise one row. Returns null when the row must not leave Atlas —
 * disabled, or in a review state below the caller's minimum.
 */
export function toKnowledgeItem(row: ClaimRow, min: ExposedReviewState): KnowledgeItem | null {
  if (!row.enabled) return null;
  const allowed = allowedReviewStates(min);
  if (!allowed.includes(row.review_state as ExposedReviewState)) return null;

  return {
    id: row.id,
    claim_normalised: row.claim_normalised,
    claim_original: row.claim_original,
    claim_original_language: row.claim_original_language,
    tradition: row.tradition?.name ?? null,
    school: row.tradition?.school ?? null,
    spatial_entity: row.spatial_entity,
    orientation: row.orientation,
    orientation_dependent: row.orientation_dependent,
    environment_context: row.environment_context,
    intended_outcome: row.intended_outcome,
    evidence_type: row.evidence_type as EvidenceType,
    confidence: readConfidence(row),
    uncertainty_note: row.uncertainty_note,
    cultural_context: row.cultural_context,
    testability: row.testability,
    contradicts: (row.contradictions ?? []).map((c) => c.contradicts_claim_id),
    provenance: provenanceOf(row),
    review_state: row.review_state as ExposedReviewState,
    version: row.version,
  };
}

export interface DomainState {
  slug: string;
  knowledge_version: number;
  enabled: boolean;
  known: boolean;
}

/** Build the full response, including the reasons anything is missing. */
export function buildKnowledgeResponse(
  request: KnowledgeRequest,
  domain: DomainState,
  rows: ClaimRow[],
): KnowledgeResponse {
  const min = request.min_review_state ?? "approved";
  const unavailable: UnavailableNote[] = [];
  let items: KnowledgeItem[] = [];

  if (!domain.known) {
    unavailable.push({ reason: "domain_unknown", detail: `Atlas has no research domain "${request.domain}".` });
  } else if (!domain.enabled) {
    unavailable.push({
      reason: "domain_disabled",
      detail: `The "${domain.slug}" domain is present but currently disabled. No knowledge is being published from it.`,
    });
  } else {
    items = rows.map((r) => toKnowledgeItem(r, min)).filter((i): i is KnowledgeItem => i !== null).slice(0, request.limit ?? 50);
    if (items.length === 0) {
      unavailable.push({
        reason: "no_reviewed_knowledge",
        detail: `Nothing has passed review for "${request.query.spatial_entity}" at review state "${min}". Absence here means unresearched, not disproved.`,
      });
    }
    if (request.traditions?.length) {
      const present = new Set(items.map((i) => i.school ?? "").filter(Boolean));
      for (const t of request.traditions) {
        if (!present.has(t)) {
          unavailable.push({
            reason: "tradition_not_researched",
            detail: `No reviewed material for the "${t}" school on this query. It has not been flattened into the others.`,
          });
        }
      }
    }
  }

  return {
    contract: ATLAS_KNOWLEDGE_CONTRACT,
    domain: request.domain,
    knowledge_version: domain.knowledge_version,
    generated_at: new Date().toISOString(),
    items,
    unavailable,
    notes:
      "Traditions are reported separately and never merged. Only items with evidence_type 'empirical_finding' carry empirical support; every other item is a tradition, interpretation, calculation or hypothesis. Atlas does not return a score.",
  };
}
