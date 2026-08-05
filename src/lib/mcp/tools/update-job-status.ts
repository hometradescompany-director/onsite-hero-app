import { defineTool } from "@lovable.dev/mcp-js";
import { fail, ok, requireStaff, jobStatusSchema, portalStageSchema, supabaseForUser, unauthenticated } from "./job-write-helpers";
import { z } from "zod";

export default defineTool({
  name: "update_job_status",
  title: "Update job status",
  description:
    "Move a job through its lifecycle (scheduled, in_progress, on_hold, completed, cancelled) and optionally set the " +
    "customer-facing portal stage, schedule time or completion time. Staff only — customers may read jobs but never change them.",
  inputSchema: {
    job_id: z.string().uuid().describe("The job to update."),
    status: jobStatusSchema.optional().describe("New job status."),
    portal_stage: portalStageSchema.optional().describe("New customer-portal stage, e.g. work_scheduled."),
    scheduled_at: z.string().trim().optional().describe("ISO timestamp the work is scheduled for."),
    completed_at: z.string().trim().nullable().optional().describe("ISO timestamp of completion, or null to clear."),
    note: z.string().trim().max(2000).optional().describe("Optional note appended to the job description as an audit line."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    const supabase = supabaseForUser(ctx);
    const denial = await requireStaff(supabase, ctx.getUserId());
    if (denial) return fail(denial);

    const { job_id, status, portal_stage, scheduled_at, completed_at, note } = input;
    if (!status && !portal_stage && scheduled_at === undefined && completed_at === undefined && !note) {
      return fail("Nothing to update: provide at least one of status, portal_stage, scheduled_at, completed_at or note.");
    }
    for (const [label, value] of [["scheduled_at", scheduled_at], ["completed_at", completed_at]] as const) {
      if (typeof value === "string" && Number.isNaN(Date.parse(value))) return fail(`${label} must be an ISO timestamp`);
    }

    const { data: existing, error: readError } = await supabase
      .from("jobs")
      .select("id, title, status, portal_stage, description, completed_at, scheduled_at")
      .eq("id", job_id)
      .maybeSingle();
    if (readError) return fail(readError.message);
    if (!existing) return fail("Job not found, or you do not have access to it.");

    const patch: Record<string, unknown> = {};
    if (status) patch.status = status;
    if (portal_stage) patch.portal_stage = portal_stage;
    if (scheduled_at !== undefined) patch.scheduled_at = new Date(scheduled_at).toISOString();
    if (completed_at !== undefined) {
      patch.completed_at = completed_at === null ? null : new Date(completed_at).toISOString();
    } else if (status === "completed" && !existing.completed_at) {
      patch.completed_at = new Date().toISOString();
    }
    if (note) {
      const stamp = new Date().toISOString();
      patch.description = `${existing.description ? `${existing.description}\n` : ""}[${stamp}] ${note}`;
    }

    const { data, error } = await supabase.from("jobs").update(patch).eq("id", job_id).select().maybeSingle();
    if (error) return fail(error.message);
    if (!data) return fail("Update refused: your role may not change this job.");

    return ok({
      job: data,
      previous: { status: existing.status, portalStage: existing.portal_stage, completedAt: existing.completed_at },
      changed: Object.keys(patch),
    });
  },
});
