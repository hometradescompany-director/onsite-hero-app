import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, ok, supabaseForUser, unauthenticated } from "../supabase";

const INVOICE_STATUSES = ["draft", "sent", "deposit_paid", "paid", "overdue"] as const;

export default defineTool({
  name: "list_invoices",
  title: "List invoices",
  description:
    "List invoices with totals, deposit and balance, filtered by customer, job, quote, property or status. " +
    "A job filter resolves the job's quote and returns invoices raised against it.",
  inputSchema: {
    customer_id: z.string().uuid().optional().describe("Only invoices for this customer."),
    job_id: z.string().uuid().optional().describe("Only invoices raised against this job's quote."),
    quote_id: z.string().uuid().optional().describe("Only invoices raised against this quote."),
    property_id: z.string().uuid().optional().describe("Only invoices for this property."),
    status: z.enum(INVOICE_STATUSES).optional().describe("Invoice status filter."),
    unpaid_only: z.boolean().optional().describe("Only invoices with a balance still outstanding."),
    limit: z.number().int().min(1).max(100).optional().describe("Maximum rows to return (default 25)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    const supabase = supabaseForUser(ctx);
    const { customer_id, job_id, quote_id, property_id, status, unpaid_only, limit } = input;

    let resolvedQuoteId = quote_id ?? null;
    let jobContext: { id: string; title: string; quote_id: string | null } | null = null;

    if (job_id) {
      const { data: job, error: jobError } = await supabase
        .from("jobs")
        .select("id, title, quote_id, customer_id")
        .eq("id", job_id)
        .maybeSingle();
      if (jobError) return fail(jobError.message);
      if (!job) return fail("Job not found, or you do not have access to it.");
      if (!job.quote_id) {
        return ok({
          job: { id: job.id, title: job.title, quoteId: null },
          invoices: [],
          note: "This job has no linked quote, so no invoice can be traced to it yet.",
        });
      }
      if (resolvedQuoteId && resolvedQuoteId !== job.quote_id) {
        return fail("quote_id and job_id refer to different quotes.");
      }
      resolvedQuoteId = job.quote_id;
      jobContext = { id: job.id, title: job.title, quote_id: job.quote_id };
    }

    let query = supabase
      .from("invoices")
      .select(
        "id, number, status, subtotal, tax, total, deposit_amount, deposit_paid_at, balance_due, paid_at, due_date, customer_id, property_id, quote_id, created_at, updated_at",
      )
      .order("created_at", { ascending: false })
      .limit(limit ?? 25);

    if (customer_id) query = query.eq("customer_id", customer_id);
    if (property_id) query = query.eq("property_id", property_id);
    if (resolvedQuoteId) query = query.eq("quote_id", resolvedQuoteId);
    if (status) query = query.eq("status", status);
    if (unpaid_only) query = query.gt("balance_due", 0);

    const { data, error } = await query;
    if (error) return fail(error.message);

    const invoices = data ?? [];
    const outstanding = invoices.reduce((sum, row) => sum + Number(row.balance_due ?? 0), 0);
    const invoiced = invoices.reduce((sum, row) => sum + Number(row.total ?? 0), 0);

    return ok({
      job: jobContext,
      count: invoices.length,
      totals: { invoiced: Number(invoiced.toFixed(2)), outstanding: Number(outstanding.toFixed(2)) },
      invoices,
    });
  },
});
