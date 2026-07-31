import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, ok, supabaseForUser, unauthenticated } from "../supabase";

export default defineTool({
  name: "list_jobs",
  title: "List jobs",
  description: "List jobs (work in the field), optionally filtered by status or customer.",
  inputSchema: {
    status: z.string().trim().optional().describe("Job status, e.g. scheduled, in_progress, completed."),
    customer_id: z.string().uuid().optional().describe("Only jobs for this customer."),
    limit: z.number().int().min(1).max(100).optional().describe("Maximum rows to return (default 25)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ status, customer_id, limit }, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    let query = supabaseForUser(ctx)
      .from("jobs")
      .select("id, title, description, status, category, address, scheduled_at, completed_at, customer_id, property_id, quote_id, created_at")
      .order("created_at", { ascending: false })
      .limit(limit ?? 25);
    if (status) query = query.eq("status", status as never);
    if (customer_id) query = query.eq("customer_id", customer_id);
    const { data, error } = await query;
    return error ? fail(error.message) : ok(data ?? []);
  },
});
