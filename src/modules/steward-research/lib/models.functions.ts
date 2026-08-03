// Steward Research — conditional trajectories, always paired with a counter-model.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { adminEmitEvents } from "@/modules/steward/lib/admin-emit";
import { buildCounterModel, isPresentable } from "./counter-model";

export const runModel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: {
    missionId: string; scenario: string; assumptions: string[];
    trajectory: { step: string; note?: string }[];
  }) => {
    if (!input?.missionId) throw new Error("missionId required");
    if (!input?.scenario?.trim()) throw new Error("A scenario is required.");
    if (!Array.isArray(input.trajectory) || input.trajectory.length === 0) {
      throw new Error("A trajectory needs at least one step.");
    }
    return input;
  })
  .handler(async ({ data, context }) => {
    const assumptions = (data.assumptions ?? []).filter((a) => a?.trim());
    const counter = buildCounterModel(data.scenario.trim(), assumptions);
    if (!isPresentable(true, counter)) {
      throw new Error("A trajectory cannot be presented without a counter-model.");
    }

    const { data: row, error } = await context.supabase
      .from("research_model_runs")
      .insert({
        mission_id: data.missionId,
        scenario: data.scenario.trim(),
        assumptions,
        trajectory: data.trajectory as never,
        counter_model: counter as never,
        conditional: true,
        created_by: context.userId,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    await adminEmitEvents(
      { name: "research.model.run", pillar: "steward", cellKind: "research_model_run", cellId: row.id, payload: { missionId: data.missionId, scenario: row.scenario }, dedupKey: `research.model.run:${row.id}` },
      { actorUserId: context.userId },
    );
    return { modelRun: row };
  });
