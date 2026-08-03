// Steward Research — promotion candidates and their human review.
//
// Nothing here writes into Atlas or the registry manifest. A promotion is a
// proposal; acceptance records intent, not an automatic mutation.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { adminEmitEvents } from "@/modules/steward/lib/admin-emit";

/** Doctrine promotion is constitutionally prohibited in this slice. */
const PROHIBITED_TYPES = new Set(["doctrine", "constitution", "primitive"]);
export const CANDIDATE_TYPES = ["registry", "relationship", "claim_set", "capability", "unknown"] as const;

export const submitPromotion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { missionId: string; candidateType: string; title: string; proposal?: Record<string, unknown> }) => {
    if (!input?.missionId) throw new Error("missionId required");
    if (!input?.candidateType) throw new Error("A candidate type is required.");
    if (!input?.title?.trim()) throw new Error("A candidate needs a title.");
    return input;
  })
  .handler(async ({ data, context }) => {
    if (PROHIBITED_TYPES.has(data.candidateType.toLowerCase())) {
      await adminEmitEvents(
        { name: "research.capability.refused", pillar: "steward", cellKind: "research_mission", cellId: data.missionId, payload: { capability: "research.promote_doctrine" } },
        { actorUserId: context.userId },
      );
      throw new Error("CONSTITUTIONALLY PROHIBITED: doctrine cannot be promoted by research.");
    }

    const { data: row, error } = await context.supabase
      .from("research_promotion_candidates")
      .insert({
        mission_id: data.missionId,
        candidate_type: data.candidateType,
        title: data.title.trim(),
        proposal: (data.proposal ?? {}) as never,
        created_by: context.userId,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    await adminEmitEvents(
      { name: "research.promotion.submitted", pillar: "steward", cellKind: "research_promotion", cellId: row.id, payload: { missionId: data.missionId, type: row.candidate_type }, dedupKey: `research.promotion.submitted:${row.id}` },
      { actorUserId: context.userId },
    );
    return { candidate: row };
  });

export const reviewPromotion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { candidateId: string; decision: "accepted" | "rejected" | "returned"; notes?: string }) => {
    if (!input?.candidateId) throw new Error("candidateId required");
    if (!["accepted", "rejected", "returned"].includes(input?.decision)) {
      throw new Error("Decision must be accepted, rejected or returned.");
    }
    return input;
  })
  .handler(async ({ data, context }) => {
    // A paused run cannot promote.
    const { data: candidate } = await context.supabase
      .from("research_promotion_candidates")
      .select("mission_id")
      .eq("id", data.candidateId)
      .maybeSingle();
    if (candidate) {
      const { data: run } = await context.supabase
        .from("research_runs")
        .select("paused")
        .eq("mission_id", candidate.mission_id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (run?.paused) throw new Error("Run is paused. Promotion review is blocked.");
    }

    const { data: row, error } = await context.supabase
      .from("research_promotion_candidates")
      .update({
        review_status: data.decision,
        reviewer_notes: data.notes ?? null,
        reviewed_by: context.userId,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", data.candidateId)
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    await adminEmitEvents(
      { name: "research.promotion.reviewed", pillar: "steward", cellKind: "research_promotion", cellId: row.id, payload: { decision: data.decision, notes: data.notes ?? null } },
      { actorUserId: context.userId },
    );
    return { candidate: row };
  });
