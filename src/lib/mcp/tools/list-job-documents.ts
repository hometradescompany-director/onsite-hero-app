import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, ok, supabaseForUser, unauthenticated } from "../supabase";

export default defineTool({
  name: "list_job_documents",
  title: "List job documents",
  description: "List documents attached to jobs or customers (names, types and storage paths — not file contents).",
  inputSchema: {
    job_id: z.string().uuid().optional().describe("Only documents attached to this job."),
    customer_id: z.string().uuid().optional().describe("Only documents attached to this customer."),
    doc_type: z.string().trim().optional().describe("Document type filter, e.g. contract, permit, certificate."),
    limit: z.number().int().min(1).max(100).optional().describe("Maximum rows to return (default 25)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ job_id, customer_id, doc_type, limit }, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    let query = supabaseForUser(ctx)
      .from("job_documents")
      .select("id, name, doc_type, storage_path, job_id, customer_id, created_at")
      .order("created_at", { ascending: false })
      .limit(limit ?? 25);
    if (job_id) query = query.eq("job_id", job_id);
    if (customer_id) query = query.eq("customer_id", customer_id);
    if (doc_type) query = query.eq("doc_type", doc_type);
    const { data, error } = await query;
    return error ? fail(error.message) : ok(data ?? []);
  },
});
