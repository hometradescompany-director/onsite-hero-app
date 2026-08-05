import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, ok, supabaseForUser, unauthenticated } from "../supabase";

export default defineTool({
  name: "get_invoice",
  title: "Get invoice",
  description:
    "Fetch a single invoice by id or invoice number, including the customer, property, originating quote, " +
    "the quote's line items and any jobs raised against that quote.",
  inputSchema: {
    invoice_id: z.string().uuid().optional().describe("Invoice id. Provide this or invoice_number."),
    invoice_number: z.string().trim().min(1).optional().describe("Invoice number, e.g. INV-1042."),
    include_line_items: z.boolean().optional().describe("Include the originating quote's line items (default true)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ invoice_id, invoice_number, include_line_items }, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    if (!invoice_id && !invoice_number) return fail("Provide invoice_id or invoice_number.");
    const supabase = supabaseForUser(ctx);

    let query = supabase
      .from("invoices")
      .select(
        "id, number, status, subtotal, tax, total, deposit_amount, deposit_paid_at, balance_due, paid_at, due_date, customer_id, property_id, quote_id, created_at, updated_at",
      );
    query = invoice_id ? query.eq("id", invoice_id) : query.eq("number", invoice_number!);

    const { data: invoice, error } = await query.maybeSingle();
    if (error) return fail(error.message);
    if (!invoice) return fail("Invoice not found, or you do not have access to it.");

    const [{ data: customer }, propertyResult, quoteResult] = await Promise.all([
      supabase.from("customers").select("id, name, email, phone").eq("id", invoice.customer_id).maybeSingle(),
      invoice.property_id
        ? supabase
            .from("properties")
            .select("id, address_line1, suburb, state, postcode")
            .eq("id", invoice.property_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      invoice.quote_id
        ? supabase
            .from("quotes")
            .select("id, number, title, status, subtotal, tax, total, deposit_amount, accepted_at")
            .eq("id", invoice.quote_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    let lineItems: unknown[] = [];
    let jobs: unknown[] = [];
    if (invoice.quote_id) {
      if (include_line_items !== false) {
        const { data } = await supabase
          .from("quote_line_items")
          .select("id, description, quantity, unit_price, amount, position, warranty_note")
          .eq("quote_id", invoice.quote_id)
          .order("position", { ascending: true });
        lineItems = data ?? [];
      }
      const { data: jobRows } = await supabase
        .from("jobs")
        .select("id, title, status, portal_stage, scheduled_at, completed_at")
        .eq("quote_id", invoice.quote_id);
      jobs = jobRows ?? [];
    }

    return ok({
      invoice,
      customer: customer ?? null,
      property: propertyResult.data ?? null,
      quote: quoteResult.data ?? null,
      lineItems,
      jobs,
      payment: {
        depositPaid: Boolean(invoice.deposit_paid_at),
        balanceDue: Number(invoice.balance_due ?? 0),
        settled: Number(invoice.balance_due ?? 0) === 0,
      },
    });
  },
});
