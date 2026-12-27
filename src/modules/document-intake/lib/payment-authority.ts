// Pure rules for when a document commit records a payment, and the shape of
// what a reviewer may send. Kept free of I/O so the rule is testable.
// The database trigger `guard_invoice_payment_authority` enforces the same
// rule for every write path; this gives the reviewer a clear refusal before
// any other record is created.
import { z } from "zod";

export const PAYMENT_PERMISSION_KEY = "invoice.record_payment";

const optionalId = z.string().uuid().nullable().optional();

export const CommitInputSchema = z.object({
  documentId: z.string().uuid(),
  customerId: optionalId,
  jobId: optionalId,
  quoteId: optionalId,
  invoiceId: optionalId,
  supplierId: optionalId,
  createCustomer: z.boolean().optional(),
  createJob: z.boolean().optional(),
  force: z.boolean().optional(),
  overrides: z
    .looseObject({
      doc_kind: z
        .enum(["accepted_quote", "paid_invoice", "material_receipt", "supplier_receipt", "job_document", "unknown"])
        .optional(),
      payment_status: z.enum(["paid", "unpaid", "partial", "accepted", "unknown"]).optional(),
      customer_name: z.string().max(200).nullable().optional(),
      customer_email: z.string().max(320).nullable().optional(),
    })
    .optional(),
});

/** True when committing would create an invoice that carries payment state. */
export function commitRecordsPayment(input: {
  kind: string;
  hasExistingInvoice: boolean;
  paymentStatus?: string | null;
  datePaid?: string | null;
}): boolean {
  if (input.kind !== "paid_invoice" || input.hasExistingInvoice) return false;
  return input.paymentStatus === "paid" || !!input.datePaid;
}

/** A permission decision authorises payment only when granted outright. */
export function paymentDecisionAllows(decision: { allowed?: unknown; requires_approval?: unknown } | null | undefined): boolean {
  return decision?.allowed === true && decision?.requires_approval === false;
}

/** Importing an invoice creates and issues one, so both permissions are needed. */
export const INVOICE_IMPORT_PERMISSION_KEYS = ["invoice.create", "invoice.send"] as const;

/** True when committing would create a new invoice record. */
export function commitCreatesInvoice(input: { kind: string; hasExistingInvoice: boolean }): boolean {
  return input.kind === "paid_invoice" && !input.hasExistingInvoice;
}

/** A document is committed once; a second commit would add its amounts again. */
export function alreadyCommitted(status: unknown): boolean {
  return status === "committed";
}
