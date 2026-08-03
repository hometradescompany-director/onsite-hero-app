// Steward Research — missions, boundaries and run lifecycle.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { adminEmitEvents } from "@/modules/steward/lib/admin-emit";
import type { RunStage } from "../types";

export const listMissions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("research_missions")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return { missions: data ?? [] };
  });

export const getMissionWorkspace = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { missionId: string }) => {
    if (!input?.missionId) throw new Error("missionId required");
    return input;
  })
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    const id = data.missionId;
    const [mission, boundary, run, sources, claims, unknowns, models, candidates, evidence, capabilities] =
      await Promise.all([
        sb.from("research_missions").select("*").eq("id", id).maybeSingle(),
        sb.from("research_boundaries").select("*").eq("mission_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
        sb.from("research_runs").select("*").eq("mission_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
        sb.from("research_sources").select("*").eq("mission_id", id).order("created_at", { ascending: false }),
        sb.from("research_claims").select("*").eq("mission_id", id).order("created_at", { ascending: false }),
        sb.from("research_unknowns").select("*").eq("mission_id", id).order("created_at", { ascending: false }),
        sb.from("research_model_runs").select("*").eq("mission_id", id).order("created_at", { ascending: false }),
        sb.from("research_promotion_candidates").select("*").eq("mission_id", id).order("created_at", { ascending: false }),
        sb.from("research_evidence_links").select("*").eq("mission_id", id),
        sb.from("research_capabilities").select("*").order("key"),
      ]);

    return {
      mission: mission.data,
      boundary: boundary.data,
      run: run.data,
      sources: sources.data ?? [],
      claims: claims.data ?? [],
      unknowns: unknowns.data ?? [],
      models: models.data ?? [],
      candidates: candidates.data ?? [],
      evidence: evidence.data ?? [],
      capabilities: capabilities.data ?? [],
    };
  });

export const createMission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { name: string; question: string }) => {
    if (!input?.name?.trim()) throw new Error("Mission name is required.");
    if (!input?.question?.trim()) throw new Error("Mission question is required.");
    return { name: input.name.trim(), question: input.question.trim() };
  })
  .handler(async ({ data, context }) => {
    const { data: mission, error } = await context.supabase
      .from("research_missions")
      .insert({ name: data.name, question: data.question, created_by: context.userId })
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    const { data: run, error: runErr } = await context.supabase
      .from("research_runs")
      .insert({ mission_id: mission.id, stage: "mission", started_by: context.userId })
      .select("*")
      .single();
    if (runErr) throw new Error(runErr.message);

    await adminEmitEvents(
      [
        { name: "research.mission.created", pillar: "steward", cellKind: "research_mission", cellId: mission.id, payload: { name: mission.name }, dedupKey: `research.mission.created:${mission.id}` },
        { name: "research.run.started", pillar: "steward", cellKind: "research_run", cellId: run.id, payload: { missionId: mission.id }, dedupKey: `research.run.started:${run.id}` },
      ],
      { actorUserId: context.userId },
    );
    return { mission, run };
  });

/**
 * Steward proposes a boundary. Deterministic derivation from the mission
 * question — no model call, no invented facts. The human edits and approves.
 */
export const proposeBoundary = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { missionId: string; inside: string[]; outside: string[]; rationale: string }) => {
    if (!input?.missionId) throw new Error("missionId required");
    if (!Array.isArray(input.inside) || input.inside.length === 0) {
      throw new Error("A boundary needs at least one element inside it.");
    }
    return input;
  })
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("research_boundaries")
      .insert({
        mission_id: data.missionId,
        inside: data.inside,
        outside: data.outside ?? [],
        rationale: data.rationale ?? "",
        review_status: "pending",
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    await adminEmitEvents(
      { name: "research.boundary.proposed", pillar: "steward", cellKind: "research_boundary", cellId: row.id, payload: { missionId: data.missionId }, dedupKey: `research.boundary.proposed:${row.id}` },
      { actorUserId: context.userId },
    );
    return { boundary: row };
  });

export const reviewBoundary = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { boundaryId: string; decision: "accepted" | "returned"; notes?: string }) => {
    if (!input?.boundaryId) throw new Error("boundaryId required");
    if (input.decision !== "accepted" && input.decision !== "returned") {
      throw new Error("A boundary may only be approved or returned.");
    }
    return input;
  })
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("research_boundaries")
      .update({
        review_status: data.decision,
        reviewer_notes: data.notes ?? null,
        reviewed_by: context.userId,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", data.boundaryId)
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    if (data.decision === "accepted") {
      await context.supabase
        .from("research_runs")
        .update({ stage: "sources" })
        .eq("mission_id", row.mission_id);
    }

    await adminEmitEvents(
      {
        name: data.decision === "accepted" ? "research.boundary.approved" : "research.boundary.returned",
        pillar: "steward",
        cellKind: "research_boundary",
        cellId: row.id,
        payload: { missionId: row.mission_id, notes: data.notes ?? null },
      },
      { actorUserId: context.userId },
    );
    return { boundary: row };
  });

export const setRunStage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { runId: string; stage: RunStage }) => {
    if (!input?.runId || !input?.stage) throw new Error("runId and stage required");
    return input;
  })
  .handler(async ({ data, context }) => {
    const { data: run, error } = await context.supabase
      .from("research_runs")
      .update({ stage: data.stage })
      .eq("id", data.runId)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    await adminEmitEvents(
      { name: "research.run.stage_changed", pillar: "steward", cellKind: "research_run", cellId: run.id, payload: { stage: data.stage } },
      { actorUserId: context.userId },
    );
    return { run };
  });

export const setRunPaused = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { runId: string; paused: boolean }) => {
    if (!input?.runId) throw new Error("runId required");
    return { runId: input.runId, paused: Boolean(input.paused) };
  })
  .handler(async ({ data, context }) => {
    const checkpointAt = new Date().toISOString();
    const { data: run, error } = await context.supabase
      .from("research_runs")
      .update({ paused: data.paused, checkpoint: { at: checkpointAt, paused: data.paused } })
      .eq("id", data.runId)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    await adminEmitEvents(
      {
        name: data.paused ? "research.run.paused" : "research.run.resumed",
        pillar: "steward",
        cellKind: "research_run",
        cellId: run.id,
        payload: { at: checkpointAt },
      },
      { actorUserId: context.userId },
    );
    return { run };
  });
