import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, ok, requireStaff, supabaseForUser, unauthenticated } from "./job-write-helpers";

export default defineTool({
  name: "generate_invoice",
  title: "Generate invoice",
  description:
    "Raise a new invoice for a customer, job or accepted quote. When a job or quote is supplied the invoice inherits " +
    "the quote's customer, property, subtotal, tax, total and deposit; otherwise supply the amounts directly. " +
    "Staff only — customers may read invoices but never create them.",
  inputSchema: {
    job_id: z.string().uuid().optional().describe("Raise the invoice from this job's linked quote."),
    quote_id: z.string().uuid().optional().describe("Raise the invoice from this quote."),
    customer_id: z.string().uuid().optional().describe("Customer to invoice. Required when no job or quote is given."),
    property_id: z.string().uuid().optional().describe("Property the invoice relates to (defaults to the quote's property)."),
    subtotal: z.number().min(0).optional().describe("Subtotal excluding tax. Required when no quote is given."),
    tax: z.number().min(0).optional().describe("Tax amount. Defaults to 10% GST of the subtotal when not supplied."),
    deposit_amount: z.number().min(0).optional().describe("Deposit expected on this invoice."),
    due_date: z.string().trim().optional().describe("ISO date the invoice falls due."),
    status: z.enum(["draft", "sent"]).optional().describe("Initial status (default draft)."),
    allow_duplicate: z.boolean().optional().describe("Allow a second invoice against a quote that already has one."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    const supabase = supabaseForUser(ctx);
    const denial = await requireStaff(supabase, ctx.getUserId());
    if (denial) return fail(denial);

    const { job_id, quote_id, customer_id, property_id, subtotal, tax, deposit_amount, due_date, status, allow_duplicate } = input;
    if (due_date && Number.isNaN(Date.parse(due_date))) return fail("due_date must be an ISO date.");

    let resolvedQuoteId = quote_id ?? null;
    let jobSummary: { id: string; title: string } | null = null;

    if (job_id) {
      const { data: job, error: jobError } = await supabase
        .from("jobs")
        .select("id, title, quote_id, customer_id, property_id")
        .eq("id", job_id)
        .maybeSingle();
      if (jobError) return fail(jobError.message);
      if (!job) return fail("Job not found, or you do not have access to it.");
      if (!job.quote_id && subtotal === undefined) {
        return fail("This job has no linked quote — supply subtotal (and optionally tax) to invoice it directly.");
      }
      if (resolvedQuoteId && job.quote_id && resolvedQuoteId !== job.quote_id) {
        return fail("quote_id and job_id refer to different quotes.");
      }
      resolvedQuoteId = resolvedQuoteId ?? job.quote_id;
      jobSummary = { id: job.id, title: job.title };
    }

    let quote: {
      id: string;
      customer_id: string;
      property_id: string | null;
      subtotal: number;
      tax: number;
      total: number;
      deposit_amount: number;
      status: string;
    } | null = null;

    if (resolvedQuoteId) {
      const { data, error } = await supabase
        .from("quotes")
        .select("id, customer_id, property_id, subtotal, tax, total, deposit_amount, status")
        .eq("id", resolvedQuoteId)
        .maybeSingle();
      if (error) return fail(error.message);
      if (!data) return fail("Quote not found, or you do not have access to it.");
      quote = data;

      if (!allow_duplicate) {
        const { data: existing, error: existingError } = await supabase
          .from("invoices")
          .select("id, number, status, total")
          .eq("quote_id", resolvedQuoteId)
          .limit(1);
        if (existingError) return fail(existingError.message);
        if (existing && existing.length > 0) {
          return fail(
            `Invoice ${existing[0].number} already exists for this quote. Pass allow_duplicate: true to raise another.`,
          );
        }
      }
    }

    const resolvedCustomerId = customer_id ?? quote?.customer_id;
    if (!resolvedCustomerId) return fail("Provide customer_id, job_id or quote_id so the invoice has a customer.");
    if (quote && customer_id && customer_id !== quote.customer_id) {
      return fail("customer_id does not match the quote's customer.");
    }

    const resolvedSubtotal = subtotal ?? Number(quote?.subtotal ?? 0);
    if (!quote && subtotal === undefined) return fail("Provide subtotal when invoicing without a quote.");
    const resolvedTax =
      tax ?? (subtotal === undefined && quote ? Number(quote.tax ?? 0) : Number((resolvedSubtotal * 0.1).toFixed(2)));
    const total = Number((resolvedSubtotal + resolvedTax).toFixed(2));
    const deposit = deposit_amount ?? (subtotal === undefined ? Number(quote?.deposit_amount ?? 0) : 0);
    if (deposit > total) return fail(`Deposit (${deposit}) exceeds the invoice total (${total}).`);

    const { data, error } = await supabase
      .from("invoices")
      .insert({
        customer_id: resolvedCustomerId,
        property_id: property_id ?? quote?.property_id ?? null,
        quote_id: resolvedQuoteId,
        subtotal: Number(resolvedSubtotal.toFixed(2)),
        tax: resolvedTax,
        total,
        deposit_amount: deposit,
        balance_due: total,
        due_date: due_date ? new Date(due_date).toISOString().slice(0, 10) : null,
        status: status ?? "draft",
      })
      .select()
      .maybeSingle();

    if (error) return fail(error.message);
    if (!data) return fail("Insert refused: your role may not create invoices.");

    return ok({
      invoice: data,
      source: quote ? { kind: "quote", quoteId: quote.id, quoteStatus: quote.status } : { kind: "manual" },
      job: jobSummary,
    });
  },
});
