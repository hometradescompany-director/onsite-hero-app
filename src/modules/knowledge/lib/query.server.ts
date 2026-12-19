/**
 * Governed-knowledge reads. Server-only.
 *
 * Read-only against the research domain tables. It cannot write a claim,
 * change a review state or promote anything — those paths do not exist here.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { safeFilterToken } from "@/lib/postgrest-filter";

import type { KnowledgeRequest, KnowledgeResponse } from "@/contracts/atlas-knowledge/v1";
import { allowedReviewStates, buildKnowledgeResponse, type ClaimRow, type DomainState } from "./contract";

const CLAIM_SELECT = `
  id, claim_normalised, claim_original, claim_original_language,
  spatial_entity, orientation, orientation_dependent, environment_context,
  intended_outcome, evidence_type, source_quality, corroboration, recency,
  directness, confidence, uncertainty_note, cultural_context, testability,
  review_state, version, enabled,
  tradition:fengshui_traditions ( name, school ),
  sources:fengshui_claim_sources (
    source_id, citation, quoted_passage, translation_note,
    source:research_sources ( publisher, retrieved_at )
  ),
  contradictions:fengshui_claim_contradictions!fengshui_claim_contradictions_claim_id_fkey ( contradicts_claim_id )
`;

export async function loadDomain(admin: SupabaseClient, slug: string): Promise<DomainState> {
  const { data } = await (admin as any)
    .from("knowledge_domains")
    .select("slug, knowledge_version, enabled")
    .eq("slug", slug)
    .maybeSingle();
  if (!data) return { slug, knowledge_version: 0, enabled: false, known: false };
  return { slug: data.slug, knowledge_version: data.knowledge_version, enabled: data.enabled, known: true };
}

export async function queryKnowledge(
  admin: SupabaseClient,
  request: KnowledgeRequest,
): Promise<KnowledgeResponse> {
  const domain = await loadDomain(admin, request.domain);
  if (!domain.known || !domain.enabled) return buildKnowledgeResponse(request, domain, []);

  // Only the feng shui domain has claim storage in this slice.
  if (request.domain !== "feng_shui") return buildKnowledgeResponse(request, domain, []);

  const states = allowedReviewStates(request.min_review_state ?? "approved");
  let query = (admin as any)
    .from("fengshui_claims")
    .select(CLAIM_SELECT)
    .eq("spatial_entity", request.query.spatial_entity)
    .eq("enabled", true)
    .in("review_state", states)
    .order("confidence", { ascending: false })
    .limit(request.limit ?? 50);

  const orientation = safeFilterToken(request.query.orientation);
  if (orientation) {
    query = query.or(`orientation.eq.${orientation},orientation_dependent.eq.false`);
  }
  if (request.query.intended_outcome) {
    query = query.eq("intended_outcome", request.query.intended_outcome);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  let rows = (data ?? []) as ClaimRow[];
  if (request.traditions?.length) {
    const wanted = new Set(request.traditions);
    rows = rows.filter((r) => (r.tradition?.school ? wanted.has(r.tradition.school) : false));
  }

  return buildKnowledgeResponse(request, domain, rows);
}

/**
 * Record an outcome reported by a consumer. An observation is evidence, not a
 * verdict: `promoted` is always false and no claim row is touched.
 */
export async function recordClaimObservation(
  admin: SupabaseClient,
  input: { claimId: string; subjectRef: string; clientSlug: string; outcome: string; summary?: string; confidence?: number },
): Promise<{ recorded: true; observation_id: string }> {
  const { data, error } = await (admin as any)
    .from("fengshui_claim_observations")
    .insert({
      claim_id: input.claimId,
      subject_ref: input.subjectRef,
      client_slug: input.clientSlug,
      outcome: input.outcome,
      summary: input.summary ?? null,
      confidence: Math.min(Math.max(input.confidence ?? 0.5, 0), 1),
      promoted: false,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return { recorded: true, observation_id: data.id as string };
}
