// Business Rules module — operating rules, status lifecycles, separation of
// concerns. Pricing constants live in `@/modules/pricing`.

import type { ComponentType } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";

export interface BusinessRule {
  id: string;
  title: string;
  detail: string;
  override?: string;
}

export const BUSINESS_RULES: BusinessRule[] = [
  { id: "br1", title: "Deposit required before scheduling", detail: "A job cannot move to Scheduled until its deposit status is confirmed.", override: "Manual override available with note." },
  { id: "br2", title: "Materials deposit before ordering materials", detail: "Materials orders are blocked until the agreed materials deposit is received." },
  { id: "br3", title: "Job stage progression", detail: "Job stages flow Lead → Quoted → Awaiting Deposit → Scheduled → In Progress → Awaiting Materials / Delayed by Weather → Completed → Invoiced → Paid → Archived." },
  { id: "br4", title: "Quote lifecycle", detail: "Quotes move through Draft, Sent, Accepted, Rejected, Renegotiation Requested, Expired, or Converted to Job." },
  { id: "br5", title: "Invoice lifecycle", detail: "Invoices move through Draft, Sent, Part Paid, Paid, Overdue, or Written Off." },
  { id: "br6", title: "AI suggestions require user approval", detail: "Any AI-generated wording or suggestion must be reviewed and approved before being sent to a customer or applied to a quote." },
];

export const QUOTE_STATUSES = [
  "Draft", "Sent", "Accepted", "Rejected", "Renegotiation Requested", "Expired", "Converted to Job",
] as const;

export const INVOICE_STATUSES = [
  "Draft", "Sent", "Part Paid", "Paid", "Overdue", "Written Off",
] as const;

export const JOB_STATUSES_FULL = [
  "Lead", "Quoted", "Awaiting Deposit", "Scheduled", "In Progress",
  "Awaiting Materials", "Delayed by Weather", "Completed", "Invoiced", "Paid", "Archived",
] as const;

export type QuoteStatus = (typeof QUOTE_STATUSES)[number];
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];
export type JobStatus = (typeof JOB_STATUSES_FULL)[number];

export const RULE_ICONS: { ok: ComponentType<{ className?: string }>; warn: ComponentType<{ className?: string }> } = {
  ok: CheckCircle2,
  warn: AlertTriangle,
};
