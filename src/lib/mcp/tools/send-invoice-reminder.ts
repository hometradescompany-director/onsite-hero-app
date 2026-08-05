import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, ok, requireStaff, supabaseForUser, unauthenticated } from "./job-write-helpers";
import { dedupHashFor } from "./invoice-reminder-helpers";

export default defineTool({
  name: "send_invoice_reminder",
  title: "Send invoice reminder",
  description:
    "Dispatch queued unpaid-invoice reminders: records each one against the customer's communication history, marks " +
    "it sent and stamps the send time. Can also list a reminder history or mark a reminder as skipped. Staff only " +
    "for sending. Outbound email/SMS delivery itself requires a configured sender domain or messaging connection; " +
    "until then reminders are recorded as outbound communications ready to be relayed.",
  inputSchema: {
    action: z.enum(["send", "list", "skip"]).default("send"),
    reminder_id: z.string().uuid().optional().describe("A specific queued reminder to send or skip."),
    invoice_id: z.string().uuid().optional().describe("Send/list all reminders for one invoice."),
    limit: z.number().int().min(1).max(100).default(25),
    reason: z.string().trim().max(300).optional().describe("Why the reminder is being skipped."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    const supabase = supabaseForUser(ctx);
    const { action, reminder_id, invoice_id, limit, reason } = input;

    if (action === "list") {
      let query = supabase
        .from("invoice_reminder_log")
        .select("*, invoices ( number, status, balance_due, due_date, customer_id )")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (invoice_id) query = query.eq("invoice_id", invoice_id);
      if (reminder_id) query = query.eq("id", reminder_id);
      const { data, error } = await query;
      if (error) return fail(error.message);
      return ok({ reminders: data ?? [] });
    }

    const denial = await requireStaff(supabase, ctx.getUserId());
    if (denial) return fail(denial);
    if (!reminder_id && !invoice_id) return fail("Pass reminder_id or invoice_id.");

    let pending = supabase.from("invoice_reminder_log").select("*").eq("status", "queued").limit(limit);
    if (reminder_id) pending = pending.eq("id", reminder_id);
    if (invoice_id) pending = pending.eq("invoice_id", invoice_id);
    const { data: queued, error: queuedError } = await pending;
    if (queuedError) return fail(queuedError.message);
    if (!queued || queued.length === 0) return fail("No queued reminders match that selection.");

    if (action === "skip") {
      const { data, error } = await supabase
        .from("invoice_reminder_log")
        .update({ status: "skipped", failure_reason: reason ?? null })
        .in(
          "id",
          queued.map((r) => r.id),
        )
        .select("id, invoice_id, offset_day, status");
      if (error) return fail(error.message);
      return ok({ skipped: data ?? [] });
    }

    const sent: Array<Record<string, unknown>> = [];
    const failed: Array<Record<string, unknown>> = [];

    for (const reminder of queued) {
      const { data: invoice, error: invoiceError } = await supabase
        .from("invoices")
        .select("id, customer_id, property_id, status, balance_due, paid_at")
        .eq("id", reminder.invoice_id)
        .maybeSingle();
      if (invoiceError || !invoice) {
        failed.push({ reminderId: reminder.id, reason: invoiceError?.message ?? "Invoice not found" });
        continue;
      }
      // Never chase a debt that has since been settled.
      if (invoice.paid_at || Number(invoice.balance_due ?? 0) <= 0) {
        await supabase
          .from("invoice_reminder_log")
          .update({ status: "skipped", failure_reason: "Invoice was paid before the reminder went out" })
          .eq("id", reminder.id);
        failed.push({ reminderId: reminder.id, reason: "invoice already paid — reminder skipped" });
        continue;
      }

      const { data: communication, error: commError } = await supabase
        .from("communications")
        .insert({
          customer_id: invoice.customer_id,
          property_id: invoice.property_id,
          channel: reminder.channel,
          direction: "outbound",
          contact_handle: reminder.contact_handle,
          body: reminder.body,
          occurred_at: new Date().toISOString(),
          source: "invoice_reminder",
          dedup_hash: dedupHashFor(reminder.invoice_id, reminder.offset_day),
          raw: {
            reminder_id: reminder.id,
            invoice_id: reminder.invoice_id,
            offset_day: reminder.offset_day,
            subject: reminder.subject,
          },
          created_by: ctx.getUserId() ?? null,
        })
        .select("id")
        .maybeSingle();

      if (commError || !communication) {
        const message = commError?.message ?? "Could not record the communication";
        await supabase
          .from("invoice_reminder_log")
          .update({ status: "failed", failure_reason: message })
          .eq("id", reminder.id);
        failed.push({ reminderId: reminder.id, reason: message });
        continue;
      }

      const { data: updated, error: updateError } = await supabase
        .from("invoice_reminder_log")
        .update({ status: "sent", sent_at: new Date().toISOString(), communication_id: communication.id })
        .eq("id", reminder.id)
        .select("id, invoice_id, offset_day, channel, contact_handle, sent_at")
        .maybeSingle();
      if (updateError) {
        failed.push({ reminderId: reminder.id, reason: updateError.message });
        continue;
      }
      sent.push({ ...updated, communicationId: communication.id });
    }

    return ok({ sent, failed, sentCount: sent.length, failedCount: failed.length });
  },
});
