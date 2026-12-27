import { describe, expect, it, vi } from "vitest";
import { alreadyCommitted, commitCreatesInvoice, INVOICE_IMPORT_PERMISSION_KEYS } from "@/modules/document-intake/lib/payment-authority";
import { auditTarget } from "@/modules/permissions/lib/audit-target";

const ID = "11111111-2222-3333-4444-555555555555";

describe("document commit rules", () => {
  it("needs both invoice permissions whenever a new invoice would be created, paid or not", () => {
    expect(INVOICE_IMPORT_PERMISSION_KEYS).toEqual(["invoice.create", "invoice.send"]);
    expect(commitCreatesInvoice({ kind: "paid_invoice", hasExistingInvoice: false })).toBe(true);
    expect(commitCreatesInvoice({ kind: "paid_invoice", hasExistingInvoice: true })).toBe(false);
    expect(commitCreatesInvoice({ kind: "material_receipt", hasExistingInvoice: false })).toBe(false);
  });

  it("treats a committed document as final", () => {
    expect(alreadyCommitted("committed")).toBe(true);
    expect(alreadyCommitted("review")).toBe(false);
  });
});

describe("permission history record reference", () => {
  const client = (data: unknown, error: unknown = null) => ({ rpc: vi.fn(async () => ({ data, error })) });

  it("keeps the reference only when the caller's own access confirms it", async () => {
    expect(await auditTarget(client(true), "customer", ID)).toEqual({ entity_type: "customer", entity_id: ID });
    expect(await auditTarget(client(false), "customer", ID)).toEqual({ entity_type: null, entity_id: null });
    expect(await auditTarget(client(null), "customer", ID)).toEqual({ entity_type: null, entity_id: null });
    expect(await auditTarget(client(true, { message: "boom" }), "customer", ID)).toEqual({ entity_type: null, entity_id: null });
  });

  it("drops malformed references without asking the database", async () => {
    const c = client(true);
    expect(await auditTarget(c, "Customer; drop", ID)).toEqual({ entity_type: null, entity_id: null });
    expect(await auditTarget(c, "customer", "not-an-id")).toEqual({ entity_type: null, entity_id: null });
    expect(await auditTarget(c, null, ID)).toEqual({ entity_type: null, entity_id: null });
    expect(c.rpc).not.toHaveBeenCalled();
  });

  it("drops the reference when the lookup throws", async () => {
    const c = { rpc: vi.fn(async () => { throw new Error("down"); }) };
    expect(await auditTarget(c, "customer", ID)).toEqual({ entity_type: null, entity_id: null });
  });
});
