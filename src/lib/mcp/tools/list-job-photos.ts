import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, ok, supabaseForUser, unauthenticated } from "../supabase";

export default defineTool({
  name: "list_job_photos",
  title: "List job photos",
  description:
    "List before/after/progress photos for jobs, without the images themselves — use get_job_photo with an id to view one. Results are limited to jobs the signed-in user may see — staff see all, a customer sees only their own jobs.",
  inputSchema: {
    job_id: z.string().uuid().optional().describe("Only photos for this job."),
    customer_id: z.string().uuid().optional().describe("Only photos on jobs belonging to this customer."),
    kind: z.enum(["before", "after", "progress"]).optional().describe("Photo kind filter."),
    limit: z.number().int().min(1).max(100).optional().describe("Maximum rows to return (default 25)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ job_id, customer_id, kind, limit }, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    const supabase = supabaseForUser(ctx);

    let jobIds: string[] | null = null;
    if (customer_id) {
      // Scoped through `jobs`, which is itself RLS-gated, so a caller can never
      // widen visibility by naming another customer.
      const { data: jobs, error: jobsError } = await supabase
        .from("jobs")
        .select("id")
        .eq("customer_id", customer_id)
        .limit(500);
      if (jobsError) return fail(jobsError.message);
      jobIds = (jobs ?? []).map((j) => j.id);
      if (jobIds.length === 0) return ok([]);
    }

    let query = supabase
      .from("job_photos")
      .select("id, job_id, kind, caption, storage_path, uploaded_by, created_at")
      .order("created_at", { ascending: false })
      .limit(limit ?? 25);
    if (job_id) query = query.eq("job_id", job_id);
    if (jobIds) query = query.in("job_id", jobIds);
    if (kind) query = query.eq("kind", kind);

    const { data, error } = await query;
    if (error) return fail(error.message);

    return ok(data ?? []);
  },
});
