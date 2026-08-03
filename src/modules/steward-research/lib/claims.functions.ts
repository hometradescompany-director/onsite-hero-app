// Steward Research — claims, evidence links and unknowns.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { adminEmitEvents } from "@/modules/steward/lib/admin-emit";
import { aggregateConfidence, normaliseDimensions } from "./epistemics";
import type { ConfidenceDimensions, EpistemicClass } from "../types";

interface ClaimInput {
  missionId: string;
  statement: string;
  epistemicClass: EpistemicClass;
  dimensions: Partial<ConfidenceDimensions>;
  sourceId?: string;
  excerpt?: string;
}

function validateClaim(input: ClaimInput) {
  if (!input?.missionId) throw new Error("missionId required");
  if (!input?.statement?.trim()) throw new Error("A claim needs a statement.");
  if (!input?.epistemicClass) throw new Error("A claim needs an epistemic class.");
  return input;
}

export const recordClaim = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(validateClaim)
  .handler(async ({ data, context }) => {
    const dimensions = normaliseDimensions(data.dimensions);
    const confidence = aggregateConfidence(dimensions, data.epistemicClass);

    const { data: claim, error } = await context.supabase
      .from("research_claims")
      .insert({
        mission_id: data.missionId,
        statement: data.statement.trim(),
        epistemic_class: data.epistemicClass,
        dimensions: dimensions as never,
        confidence,
        version: 1,
        created_by: context.userId,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    await context.supabase.from("research_claim_versions").insert({
      claim_id: claim.id,
      version: 1,
      statement: claim.statement,
      epistemic_class: claim.epistemic_class,
      dimensions: dimensions as never,
      confidence,
      changed_by: context.userId,
    });

    if (data.sourceId) {
      await context.supabase.from("research_evidence_links").insert({
        mission_id: data.missionId,
        source_id: data.sourceId,
        target_kind: "claim",
        target_id: claim.id,
        excerpt: data.excerpt ?? null,
        created_by: context.userId,
      });
    }

    await adminEmitEvents(
      { name: "research.claim.recorded", pillar: "steward", cellKind: "research_claim", cellId: claim.id, payload: { missionId: data.missionId, confidence }, dedupKey: `research.claim.recorded:${claim.id}` },
      { actorUserId: context.userId },
    );
    return { claim };
  });

/** Editing a claim creates a successor row; the original survives untouched. */
export const reviseClaim = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: ClaimInput & { claimId: string }) => {
    if (!input?.claimId) throw new Error("claimId required");
    return validateClaim(input) as ClaimInput & { claimId: string };
  })
  .handler(async ({ data, context }) => {
    const { data: prior, error: priorErr } = await context.supabase
      .from("research_claims")
      .select("*")
      .eq("id", data.claimId)
      .single();
    if (priorErr) throw new Error(priorErr.message);
    if (prior.superseded_by) throw new Error("That claim has already been superseded.");

    const dimensions = normaliseDimensions(data.dimensions);
    const confidence = aggregateConfidence(dimensions, data.epistemicClass);
    const nextVersion = (prior.version ?? 1) + 1;

    const { data: successor, error } = await context.supabase
      .from("research_claims")
      .insert({
        mission_id: prior.mission_id,
        statement: data.statement.trim(),
        epistemic_class: data.epistemicClass,
        dimensions: dimensions as never,
        confidence,
        version: nextVersion,
        created_by: context.userId,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    await context.supabase
      .from("research_claims")
      .update({ superseded_by: successor.id })
      .eq("id", prior.id);

    await context.supabase.from("research_claim_versions").insert({
      claim_id: successor.id,
      version: nextVersion,
      statement: successor.statement,
      epistemic_class: successor.epistemic_class,
      dimensions: dimensions as never,
      confidence,
      changed_by: context.userId,
    });

    // SUPERSEDES edge keeps the lineage in the shared relationship graph.
    await context.supabase.from("entity_relationships").insert({
      from_kind: "research_claim",
      from_id: successor.id,
      to_kind: "research_claim",
      to_id: prior.id,
      relation: "SUPERSEDES",
      metadata: { missionId: prior.mission_id, version: nextVersion },
      created_by: context.userId,
    });

    await adminEmitEvents(
      { name: "research.claim.revised", pillar: "steward", cellKind: "research_claim", cellId: successor.id, payload: { supersedes: prior.id, version: nextVersion } },
      { actorUserId: context.userId },
    );
    return { claim: successor, supersedes: prior.id };
  });

export const recordUnknown = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { missionId: string; question: string; reason?: string; blocking?: boolean }) => {
    if (!input?.missionId) throw new Error("missionId required");
    if (!input?.question?.trim()) throw new Error("An unknown needs a question.");
    return input;
  })
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("research_unknowns")
      .insert({
        mission_id: data.missionId,
        question: data.question.trim(),
        reason: data.reason?.trim() || null,
        blocking: Boolean(data.blocking),
        created_by: context.userId,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    await adminEmitEvents(
      { name: "research.unknown.recorded", pillar: "steward", cellKind: "research_unknown", cellId: row.id, payload: { missionId: data.missionId }, dedupKey: `research.unknown.recorded:${row.id}` },
      { actorUserId: context.userId },
    );
    return { unknown: row };
  });
