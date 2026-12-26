import { describe, expect, it } from "vitest";
import { CommitInputSchema, commitRecordsPayment, paymentDecisionAllows } from "../payment-authority";

const DOC = "11111111-1111-4111-8111-111111111111";

describe("document commit payment authority", () => {
  it("treats a new paid invoice as recording a payment", () => {
    expect(commitRecordsPayment({ kind: "paid_invoice", hasExistingInvoice: false, paymentStatus: "paid" })).toBe(true);
    expect(commitRecordsPayment({ kind: "paid_invoice", hasExistingInvoice: false, datePaid: "2026-01-01" })).toBe(true);
  });

  it("does not require payment authority for unpaid invoices or other documents", () => {
    expect(commitRecordsPayment({ kind: "paid_invoice", hasExistingInvoice: false, paymentStatus: "unpaid" })).toBe(false);
    expect(commitRecordsPayment({ kind: "material_receipt", hasExistingInvoice: false, paymentStatus: "paid" })).toBe(false);
    expect(commitRecordsPayment({ kind: "paid_invoice", hasExistingInvoice: true, paymentStatus: "paid" })).toBe(false);
  });

  it("allows payment only on an outright grant", () => {
    expect(paymentDecisionAllows({ allowed: true, requires_approval: false })).toBe(true);
    expect(paymentDecisionAllows({ allowed: true, requires_approval: true })).toBe(false);
    expect(paymentDecisionAllows({ allowed: false, requires_approval: false })).toBe(false);
    expect(paymentDecisionAllows(null)).toBe(false);
    expect(paymentDecisionAllows({})).toBe(false);
  });

  it("rejects invented document kinds and payment states", () => {
    expect(CommitInputSchema.safeParse({ documentId: DOC, overrides: { payment_status: "settled" } }).success).toBe(false);
    expect(CommitInputSchema.safeParse({ documentId: DOC, overrides: { doc_kind: "refund" } }).success).toBe(false);
    expect(CommitInputSchema.safeParse({ documentId: "not-an-id" }).success).toBe(false);
    expect(CommitInputSchema.safeParse({ documentId: DOC, overrides: { doc_kind: "paid_invoice", customer_name: "A" } }).success).toBe(true);
  });
});
