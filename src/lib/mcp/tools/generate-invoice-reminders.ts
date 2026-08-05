import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { fail, ok, requireStaff, supabaseForUser, unauthenticated } from "./job-write-helpers";
import {
  DEFAULT_PORTAL_BASE_URL,
  UNPAID_STATUSES,
  contactHandleFor,
  daysPastDue,
  reminderSubject,
  renderTemplate,
  type InvoiceForReminder,
  type ReminderChannel,
} from "./invoice-reminder-helpers";

export default defineTool({
  name: "generate_invoice_reminders",
  title: "Generate invoice reminders",
  description:
    "Evaluate unpaid invoices against the active reminder schedule and generate the reminder messages that are due " +
    "today. Returns a preview by default; pass commit=true to queue them for sending (each invoice/offset pair is " +
    "queued at most once). Staff only when committing.",
  inputSchema: {
    policy_id: z.string().uuid().optional().describe("Reminder policy to apply (defaults to the first active one)."),
    invoice_id: z.string().uuid().optional().describe("Limit evaluation to a single invoice."),
    customer_id: z.string().uuid().optional().describe("Limit evaluation to one customer's invoices."),
    as_of: z.string().trim().optional().describe("Evaluate as of this ISO date instead of today."),
    commit: z.boolean().default(false).describe("Queue the generated reminders instead of previewing them."),
    force: z.boolean().default(false).describe("Re-queue an offset that has already been logged for an invoice."),
    portal_base_url: z.string().url().optional().describe("Base URL used to build customer portal links."),
    limit: z.number().int().min(1).max(200).default(50),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated()) return unauthenticated();
    const supabase = supabaseForUser(ctx);
    const { policy_id, invoice_id, customer_id, as_of, commit, force, portal_base_url, limit } = input;

    if (commit) {
      const denial = await requireStaff(supabase, ctx.getUserId());
      if (denial) return fail(denial);
    }
    if (as_of && Number.isNaN(Date.parse(as_of))) return fail("as_of must be an ISO date.");
    const today = as_of ? new Date(as_of) : new Date();

    let policyQuery = supabase.from("invoice_reminder_policies").select("*").eq("is_active", true);
    if (policy_id) policyQuery = supabase.from("invoice_reminder_policies").select("*").eq("id", policy_id);
    const { data: policies, error: policyError } = await policyQuery.order("created_at").limit(1);
    if (policyError) return fail(policyError.message);
    const policy = policies?.[0];
    if (!policy) return fail("No active reminder policy. Create one with configure_invoice_reminders.");

    let query = supabase
      .from("invoices")
      .select(
        "id, number, status, total, balance_due, due_date, customer_id, property_id, " +
          "customers ( id, name, email, phone, public_token )",
      )
      .in("status", [...UNPAID_STATUSES])
      .is("paid_at", null)
      .not("due_date", "is", null)
      .order("due_date", { ascending: true })
      .limit(limit);
    if (invoice_id) query = query.eq("id", invoice_id);
    if (customer_id) query = query.eq("customer_id", customer_id);

    const { data: invoices, error: invoiceError } = await query;
    if (invoiceError) return fail(invoiceError.message);

    const rows = (invoices ?? []) as unknown as InvoiceForReminder[];
    if (rows.length === 0) return ok({ policy: policy.name, dueNow: [], skipped: [], committed: 0 });

    const { data: logged, error: logError } = await supabase
      .from("invoice_reminder_log")
      .select("invoice_id, offset_day, status")
      .in(
        "invoice_id",
        rows.map((r) => r.id),
      );
    if (logError) return fail(logError.message);
    const already = new Set((logged ?? []).map((l) => `${l.invoice_id}:${l.offset_day}`));
    const countByInvoice = new Map<string, number>();
    for (const entry of logged ?? []) {
      countByInvoice.set(entry.invoice_id, (countByInvoice.get(entry.invoice_id) ?? 0) + 1);
    }

    const offsets = [...(policy.offsets_days ?? [])].sort((a, b) => a - b);
    const channel = policy.channel as ReminderChannel;
    const baseUrl = portal_base_url ?? DEFAULT_PORTAL_BASE_URL;
    const dueNow: Array<Record<string, unknown>> = [];
    const skipped: Array<Record<string, unknown>> = [];

    for (const invoice of rows) {
      const balance = Number(invoice.balance_due ?? 0);
      if (balance <= 0 || balance < Number(policy.min_balance ?? 0)) {
        skipped.push({ invoiceId: invoice.id, number: invoice.number, reason: "balance below policy threshold" });
        continue;
      }
      const elapsed = daysPastDue(invoice.due_date!, today);
      // The reminder that fires today is the latest scheduled offset already reached.
      const offsetDay = [...offsets].reverse().find((o) => elapsed >= o);
      if (offsetDay === undefined) {
        skipped.push({ invoiceId: invoice.id, number: invoice.number, reason: "no reminder scheduled yet" });
        continue;
      }
      if (!force && already.has(`${invoice.id}:${offsetDay}`)) {
        skipped.push({ invoiceId: invoice.id, number: invoice.number, reason: `offset ${offsetDay} already sent` });
        continue;
      }
      if ((countByInvoice.get(invoice.id) ?? 0) >= Number(policy.max_reminders ?? 4)) {
        skipped.push({ invoiceId: invoice.id, number: invoice.number, reason: "max reminders reached" });
        continue;
      }
      const contact = contactHandleFor(channel, invoice);
      if (!contact) {
        skipped.push({ invoiceId: invoice.id, number: invoice.number, reason: `customer has no ${channel} contact` });
        continue;
      }
      dueNow.push({
        invoiceId: invoice.id,
        number: invoice.number,
        customerId: invoice.customer_id,
        customerName: invoice.customers?.name ?? null,
        dueDate: invoice.due_date,
        daysPastDue: elapsed,
        offsetDay,
        balanceDue: balance,
        channel,
        contactHandle: contact,
        subject: reminderSubject(invoice, offsetDay),
        body: renderTemplate(policy.template_body, invoice, offsetDay, baseUrl),
      });
    }

    if (!commit || dueNow.length === 0) {
      return ok({ policy: policy.name, preview: true, dueNow, skipped, committed: 0 });
    }

    const { data: inserted, error: insertError } = await supabase
      .from("invoice_reminder_log")
      .upsert(
        dueNow.map((r) => ({
          invoice_id: r.invoiceId as string,
          policy_id: policy.id,
          offset_day: r.offsetDay as number,
          due_date: (r.dueDate as string | null) ?? null,
          scheduled_for: today.toISOString().slice(0, 10),
          channel,
          contact_handle: r.contactHandle as string,
          subject: r.subject as string,
          body: r.body as string,
          balance_due: r.balanceDue as number,
          status: "queued",
          created_by: ctx.getUserId() ?? null,
        })),
        { onConflict: "invoice_id,offset_day" },
      )
      .select("id, invoice_id, offset_day, status");
    if (insertError) return fail(insertError.message);

    return ok({
      policy: policy.name,
      preview: false,
      committed: inserted?.length ?? 0,
      queued: inserted ?? [],
      dueNow,
      skipped,
      note: "Reminders are queued. Use send_invoice_reminder to dispatch and log them against the customer's communication history.",
    });
  },
});
