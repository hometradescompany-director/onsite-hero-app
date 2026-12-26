import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, ok, requireStaff, supabaseForUser, unauthenticated } from "./job-write-helpers";
import { PAYMENT_PERMISSION_KEY, paymentDecisionAllows } from "@/modules/document-intake/lib/payment-authority";

const PAYMENT_METHODS = [
  "bank_transfer",
  "card",
  "cash",
  "cheque",
  "direct_debit",
  "other",
  "unspecified",
] as const;

type PaymentRow = {
  id: string;
  amount: number | string | null;
  is_deposit: boolean | null;
  paid_at: string | null;
  reversed_at: string | null;
};

const round2 = (n: number) => Number(n.toFixed(2));

/**
 * The invoice row is a projection of the payment ledger, never an independent
 * source of truth: after any ledger change we recompute deposit, balance and
 * status from the surviving (non-reversed) payments.
 */
function projectInvoice(total: number, payments: PaymentRow[], currentStatus: string | null) {
  const live = payments.filter((p) => !p.reversed_at);
  const paid = round2(live.reduce((sum, p) => sum + Number(p.amount ?? 0), 0));
  const depositPaid = round2(
    live.filter((p) => p.is_deposit).reduce((sum, p) => sum + Number(p.amount ?? 0), 0),
  );
  const settled = paid >= total && total > 0;
  const paidTimes = live
    .map((p) => p.paid_at)
    .filter((t): t is string => Boolean(t))
    .sort();
  const depositTimes = live
    .filter((p) => p.is_deposit)
    .map((p) => p.paid_at)
    .filter((t): t is string => Boolean(t))
    .sort();

  const status = settled
    ? "paid"
    : paid > 0
      ? "deposit_paid"
      : currentStatus === "draft"
        ? "draft"
        : currentStatus === "overdue"
          ? "overdue"
          : "sent";

  return {
    amountPaid: paid,
    patch: {
      deposit_amount: depositPaid,
      deposit_paid_at: depositTimes[0] ?? null,
      balance_due: round2(Math.max(total - paid, 0)),
      paid_at: settled ? (paidTimes[paidTimes.length - 1] ?? new Date().toISOString()) : null,
      status,
    },
  };
}

export default defineTool({
  name: "record_invoice_payment",
  title: "Record invoice payment",
  description:
    "Record a customer payment against an invoice, reverse a previously recorded payment, or list an invoice's " +
    "payment ledger. Recording or reversing recalculates the invoice's deposit, balance due and status " +
    "(sent / deposit_paid / paid) from the surviving payments. Writes need the invoice payment permission.",
  inputSchema: {
    invoice_id: z.string().uuid().describe("The invoice the payment belongs to."),
    action: z
      .enum(["record", "reverse", "list"])
      .default("record")
      .describe("record a new payment, reverse an existing one, or list the ledger."),
    amount: z.number().positive().optional().describe("Payment amount (required for action=record)."),
    method: z.enum(PAYMENT_METHODS).optional().describe("How the payment was made."),
    reference: z.string().trim().max(200).optional().describe("Bank/receipt reference for reconciliation."),
    note: z.string().trim().max(1000).optional().describe("Free-text note about this payment."),
    is_deposit: z.boolean().optional().describe("Mark this payment as the invoice deposit."),
    paid_at: z.string().trim().optional().describe("ISO timestamp the payment was received (defaults to now)."),
    payment_id: z.string().uuid().optional().describe("The payment to reverse (required for action=reverse)."),
    reversal_reason: z.string().trim().max(500).optional().describe("Why the payment is being reversed."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    const supabase = supabaseForUser(ctx);
    const userId = ctx.getUserId();
    const { invoice_id, action, amount, method, reference, note, is_deposit, paid_at, payment_id, reversal_reason } =
      input;

    const { data: invoice, error: invoiceError } = await supabase
      .from("invoices")
      .select("id, number, status, total, deposit_amount, deposit_paid_at, balance_due, paid_at, customer_id")
      .eq("id", invoice_id)
      .maybeSingle();
    if (invoiceError) return fail(invoiceError.message);
    if (!invoice) return fail("Invoice not found, or you do not have access to it.");

    const total = Number(invoice.total ?? 0);

    const readLedger = async () => {
      const { data, error } = await supabase
        .from("invoice_payments")
        .select("*")
        .eq("invoice_id", invoice_id)
        .order("paid_at", { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as PaymentRow[];
    };

    if (action === "list") {
      const payments = await readLedger();
      const projection = projectInvoice(total, payments, invoice.status);
      return ok({
        invoice: { id: invoice.id, number: invoice.number, status: invoice.status, total },
        payments,
        amountPaid: projection.amountPaid,
        balanceDue: projection.patch.balance_due,
      });
    }

    const denial = await requireStaff(supabase, userId);
    if (denial) return fail(denial);

    // Being staff is not enough to change the ledger: the payment permission
    // must be granted outright. The database enforces the same rule.
    const { data: decision, error: decisionError } = await supabase.rpc("has_permission", {
      _user_id: userId as string,
      _permission_key: PAYMENT_PERMISSION_KEY,
    });
    const decisionRow = Array.isArray(decision) ? decision[0] : decision;
    if (decisionError || !paymentDecisionAllows(decisionRow)) {
      return fail("You don't have permission to record or reverse invoice payments.");
    }

    if (action === "record") {
      if (amount === undefined) return fail("amount is required when recording a payment.");
      if (paid_at && Number.isNaN(Date.parse(paid_at))) return fail("paid_at must be an ISO timestamp.");

      const existing = await readLedger();
      const alreadyPaid = projectInvoice(total, existing, invoice.status).amountPaid;
      if (total > 0 && round2(alreadyPaid + amount) > total) {
        return fail(
          `Payment of ${amount} would overpay this invoice: ${alreadyPaid} of ${total} is already paid ` +
            `(remaining ${round2(total - alreadyPaid)}). Reverse an incorrect payment first.`,
        );
      }

      const { error: insertError } = await supabase.from("invoice_payments").insert({
        invoice_id,
        amount: round2(amount),
        method: method ?? "unspecified",
        reference: reference ?? null,
        note: note ?? null,
        is_deposit: is_deposit ?? false,
        paid_at: paid_at ? new Date(paid_at).toISOString() : new Date().toISOString(),
        recorded_by: userId ?? null,
      });
      if (insertError) return fail(insertError.message);
    } else {
      if (!payment_id) return fail("payment_id is required when reversing a payment.");
      const { data: target, error: targetError } = await supabase
        .from("invoice_payments")
        .select("id, invoice_id, reversed_at")
        .eq("id", payment_id)
        .maybeSingle();
      if (targetError) return fail(targetError.message);
      if (!target || target.invoice_id !== invoice_id) return fail("Payment not found on this invoice.");
      if (target.reversed_at) return fail("That payment has already been reversed.");

      const { error: reverseError } = await supabase
        .from("invoice_payments")
        .update({
          reversed_at: new Date().toISOString(),
          reversed_by: userId ?? null,
          reversal_reason: reversal_reason ?? null,
        })
        .eq("id", payment_id);
      if (reverseError) return fail(reverseError.message);
    }

    const payments = await readLedger();
    const { amountPaid, patch } = projectInvoice(total, payments, invoice.status);

    const { data: updated, error: updateError } = await supabase
      .from("invoices")
      .update(patch)
      .eq("id", invoice_id)
      .select()
      .maybeSingle();
    if (updateError) return fail(updateError.message);
    if (!updated) return fail("Ledger updated but the invoice could not be re-projected: check your role.");

    return ok({
      action,
      invoice: updated,
      previous: {
        status: invoice.status,
        depositAmount: invoice.deposit_amount,
        balanceDue: invoice.balance_due,
        paidAt: invoice.paid_at,
      },
      amountPaid,
      balanceDue: patch.balance_due,
      payments,
    });
  },
});
