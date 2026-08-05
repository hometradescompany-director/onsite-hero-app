import type { Database } from "@/integrations/supabase/types";

export const DEFAULT_PORTAL_BASE_URL = "https://project--d387b620-9214-499c-9e87-1890a12131ad.lovable.app";

export type ReminderChannel = Database["public"]["Enums"]["comm_channel"];


export type InvoiceForReminder = {
  id: string;
  number: string;
  status: string;
  total: number | string | null;
  balance_due: number | string | null;
  due_date: string | null;
  customer_id: string;
  property_id: string | null;
  customers?: { id: string; name: string; email: string | null; phone: string | null; public_token: string } | null;
};

export const UNPAID_STATUSES = ["sent", "deposit_paid", "overdue"] as const;

export const money = (value: number | string | null | undefined) =>
  `$${Number(value ?? 0).toFixed(2)}`;

/** Whole days from the invoice due date to `today` (positive = overdue). */
export function daysPastDue(dueDate: string, today: Date): number {
  const due = new Date(`${dueDate}T00:00:00Z`).getTime();
  const now = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return Math.round((now - due) / 86_400_000);
}

export function duePhrase(offsetDay: number, dueDate: string | null): string {
  if (!dueDate) return "which is currently outstanding";
  if (offsetDay < 0) return `due in ${Math.abs(offsetDay)} day${Math.abs(offsetDay) === 1 ? "" : "s"} on ${dueDate}`;
  if (offsetDay === 0) return `due today (${dueDate})`;
  return `now ${offsetDay} day${offsetDay === 1 ? "" : "s"} overdue (was due ${dueDate})`;
}

/**
 * Reminders are rendered from a stored template so the wording lives in the
 * database (one source of truth) rather than in tool code.
 */
export function renderTemplate(
  template: string,
  invoice: InvoiceForReminder,
  offsetDay: number,
  portalBaseUrl: string,
): string {
  const customer = invoice.customers ?? null;
  const values: Record<string, string> = {
    customer_name: customer?.name ?? "there",
    invoice_number: invoice.number,
    invoice_total: money(invoice.total),
    balance_due: money(invoice.balance_due),
    due_date: invoice.due_date ?? "on request",
    days_overdue: String(Math.max(offsetDay, 0)),
    due_phrase: duePhrase(offsetDay, invoice.due_date),
    portal_link: customer?.public_token
      ? `${portalBaseUrl.replace(/\/$/, "")}/portal/c/${customer.public_token}`
      : `${portalBaseUrl.replace(/\/$/, "")}/portal`,
  };
  return template.replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (match, key: string) => values[key.toLowerCase()] ?? match);
}

export function reminderSubject(invoice: InvoiceForReminder, offsetDay: number): string {
  if (offsetDay > 0) return `Overdue: invoice ${invoice.number} (${money(invoice.balance_due)})`;
  if (offsetDay === 0) return `Invoice ${invoice.number} is due today`;
  return `Upcoming: invoice ${invoice.number} due ${invoice.due_date ?? "soon"}`;
}

export function contactHandleFor(channel: ReminderChannel, invoice: InvoiceForReminder): string | null {
  const customer = invoice.customers ?? null;
  if (!customer) return null;
  if (channel === "sms" || channel === "mms" || channel === "whatsapp" || channel === "call" || channel === "voicemail") {
    return customer.phone ?? null;
  }
  if (channel === "portal") return customer.public_token;
  return customer.email ?? null;
}

export const dedupHashFor = (invoiceId: string, offsetDay: number) =>
  `invoice-reminder:${invoiceId}:${offsetDay}`;
