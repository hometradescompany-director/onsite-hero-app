import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, ok, requireStaff, supabaseForUser, unauthenticated } from "./job-write-helpers";

const INVOICE_STATUSES = ["draft", "sent", "deposit_paid", "paid", "overdue"] as const;

export default defineTool({
  name: "record_invoice_deposit",
  title: "Record invoice deposit",
  description:
    "Record (or clear) a deposit payment against an invoice: sets the deposit amount, deposit paid timestamp, " +
    "recalculates the balance due and advances the invoice status. Staff only — customers may read invoices but never change them.",
  inputSchema: {
    invoice_id: z.string().uuid().describe("The invoice to update."),
    deposit_amount: z.number().min(0).optional().describe("Deposit amount received. Defaults to the invoice's existing deposit amount."),
    paid_at: z.string().trim().optional().describe("ISO timestamp the deposit was received (defaults to now)."),
    clear: z.boolean().optional().describe("Set true to reverse a recorded deposit instead of recording one."),
    mark_paid_in_full: z.boolean().optional().describe("Set true when the deposit settles the whole invoice."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    const supabase = supabaseForUser(ctx);
    const denial = await requireStaff(supabase, ctx.getUserId());
    if (denial) return fail(denial);

    const { invoice_id, deposit_amount, paid_at, clear, mark_paid_in_full } = input;
    if (paid_at && Number.isNaN(Date.parse(paid_at))) return fail("paid_at must be an ISO timestamp");
    if (clear && (deposit_amount !== undefined || mark_paid_in_full)) {
      return fail("clear cannot be combined with deposit_amount or mark_paid_in_full.");
    }

    const { data: existing, error: readError } = await supabase
      .from("invoices")
      .select("id, number, status, total, deposit_amount, deposit_paid_at, balance_due, paid_at")
      .eq("id", invoice_id)
      .maybeSingle();
    if (readError) return fail(readError.message);
    if (!existing) return fail("Invoice not found, or you do not have access to it.");

    const total = Number(existing.total ?? 0);
    const patch: Record<string, unknown> = {};

    if (clear) {
      patch.deposit_paid_at = null;
      patch.balance_due = total;
      patch.paid_at = null;
      patch.status = "sent";
    } else {
      const amount = deposit_amount ?? Number(existing.deposit_amount ?? 0);
      if (amount <= 0) return fail("No deposit amount to record: pass deposit_amount greater than zero.");
      if (amount > total) return fail(`Deposit (${amount}) exceeds the invoice total (${total}).`);
      const paidInFull = mark_paid_in_full === true || amount >= total;
      patch.deposit_amount = amount;
      patch.deposit_paid_at = paid_at ? new Date(paid_at).toISOString() : new Date().toISOString();
      patch.balance_due = paidInFull ? 0 : Number((total - amount).toFixed(2));
      patch.status = (paidInFull ? "paid" : "deposit_paid") satisfies (typeof INVOICE_STATUSES)[number];
      if (paidInFull) patch.paid_at = patch.deposit_paid_at;
    }

    const { data, error } = await supabase.from("invoices").update(patch).eq("id", invoice_id).select().maybeSingle();
    if (error) return fail(error.message);
    if (!data) return fail("Update refused: your role may not change this invoice.");

    return ok({
      invoice: data,
      previous: {
        status: existing.status,
        depositAmount: existing.deposit_amount,
        depositPaidAt: existing.deposit_paid_at,
        balanceDue: existing.balance_due,
      },
      changed: Object.keys(patch),
    });
  },
});
