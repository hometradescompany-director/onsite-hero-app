import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, ok, supabaseForUser, unauthenticated } from "../supabase";

export default defineTool({
  name: "list_documents",
  title: "List intake documents",
  description:
    "List documents captured by Document Intake (invoices, receipts, quotes, plans), with extraction status and resolved relationships.",
  inputSchema: {
    kind: z.string().trim().optional().describe("Document kind, e.g. invoice, receipt, quote."),
    status: z.string().trim().optional().describe("Intake status, e.g. pending, review, resolved."),
    customer_id: z.string().uuid().optional().describe("Only documents linked to this customer."),
    property_id: z.string().uuid().optional().describe("Only documents linked to this property."),
    job_id: z.string().uuid().optional().describe("Only documents linked to this job."),
    limit: z.number().int().min(1).max(100).optional().describe("Maximum rows to return (default 25)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ kind, status, customer_id, property_id, job_id, limit }, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    let query = supabaseForUser(ctx)
      .from("document_uploads")
      .select(
        "id, kind, status, original_filename, mime_type, size_bytes, doc_number, doc_date, vendor_name, total_amount, gst_amount, confidence, customer_id, property_id, job_id, quote_id, invoice_id, supplier_id, review_notes, created_at, updated_at",
      )
      .order("created_at", { ascending: false })
      .limit(limit ?? 25);
    if (kind) query = query.eq("kind", kind as never);
    if (status) query = query.eq("status", status as never);
    if (customer_id) query = query.eq("customer_id", customer_id);
    if (property_id) query = query.eq("property_id", property_id);
    if (job_id) query = query.eq("job_id", job_id);
    const { data, error } = await query;
    return error ? fail(error.message) : ok(data ?? []);
  },
});
