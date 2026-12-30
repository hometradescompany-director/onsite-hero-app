// Commit a reviewed document_upload into the Hub.
//
// Responsibilities (extends existing architecture — no new tables):
//   - Customer / property (= customer.address) / job / quote / invoice / supplier
//     resolution using user-confirmed ids first, then extracted data.
//   - Supplier upsert into `suppliers` (set on document + receipt_items).
//   - Quote, invoice, job creation with original doc dates when present.
//   - Receipt item + material_catalog roll-up (unchanged behaviour).
//   - Emits a Steward event for EVERY business fact the commit established:
//     customer.created, property.updated, supplier.added, quote.created,
//     quote.accepted, invoice.issued, invoice.paid, job.created, plus the
//     canonical document.committed at the end. Each event carries the
//     original document date as `occurred_at` so historical imports build
//     a faithful timeline rather than collapsing to "today".
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { ExtractedPayload, IntakeDocKind } from "../types";
import {
  CommitInputSchema, INVOICE_IMPORT_PERMISSION_KEYS, PAYMENT_PERMISSION_KEY,
  alreadyCommitted, commitCreatesInvoice, commitRecordsPayment, paymentDecisionAllows,
} from "./payment-authority";
import { customerEmailTerm, customerNamePattern } from "./customer-dedup";
import { commitRecoveryNote, isCommitRecovery, requireIntakeWrite } from "./commit-recovery";

interface CommitInput {
  documentId: string;
  customerId?: string | null;
  jobId?: string | null;
  quoteId?: string | null;
  invoiceId?: string | null;
  supplierId?: string | null;
  createCustomer?: boolean;
  createJob?: boolean;
  overrides?: Partial<ExtractedPayload>;
  /** When true, proceed even if duplicate warnings were raised. */
  force?: boolean;
}

function norm(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export const commitDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: CommitInput) => CommitInputSchema.parse(d) as CommitInput)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const events: Array<{
      name: string; pillar: "operations" | "communications" | "strategy";
      cellKind: string; cellId: string; payload: any; occurredAt?: string;
    }> = [];

    const { data: doc, error } = await supabase
      .from("document_uploads")
      .select("*")
      .eq("id", data.documentId)
      .maybeSingle();
    if (error || !doc) throw new Error("Document not found");
    if (isCommitRecovery(doc.review_notes)) {
      throw new Error("This intake has an unfinished commit. An authorised steward must reconcile its effects before any retry.");
    }
    if (alreadyCommitted(doc.status)) {
      throw new Error("This document has already been committed. Nothing was changed.");
    }
    if (doc.status !== "review") throw new Error("Only a reviewed document can be committed.");

    const payload: ExtractedPayload = { ...(doc.extracted as any), ...(data.overrides ?? {}) };
    const kind: IntakeDocKind = (payload.doc_kind ?? doc.kind ?? "unknown") as IntakeDocKind;
    const docDate = payload.doc_date ?? payload.date_issued ?? payload.date_paid ?? payload.date_accepted ?? null;
    const docDateISO = docDate ? new Date(docDate).toISOString() : null;

    let customerId = data.customerId ?? doc.customer_id ?? null;
    let jobId = data.jobId ?? doc.job_id ?? null;
    let quoteId: string | null = data.quoteId ?? doc.quote_id ?? null;
    let invoiceId: string | null = data.invoiceId ?? doc.invoice_id ?? null;
    let supplierId: string | null = data.supplierId ?? doc.supplier_id ?? null;
    let createdCustomer = false;

    // ---- PAYMENT AUTHORITY --------------------------------------------
    // Checked before anything is written: recording an invoice as paid needs
    // the payment permission, whatever the reviewer's overrides say. The
    // database enforces the same rule on the invoice row itself.
    if (commitRecordsPayment({
      kind, hasExistingInvoice: !!invoiceId,
      paymentStatus: payload.payment_status, datePaid: payload.date_paid,
    })) {
      const { data: decision, error: decisionError } = await supabase.rpc("has_permission", {
        _user_id: userId, _permission_key: PAYMENT_PERMISSION_KEY,
      });
      const row = Array.isArray(decision) ? decision[0] : decision;
      if (decisionError || !paymentDecisionAllows(row)) {
        throw new Error("You don't have permission to record an invoice as paid. Ask an office or admin user to import this document.");
      }
    }

    // ---- INVOICE AUTHORITY --------------------------------------------
    // Importing an invoice creates and issues one; both permissions must be
    // granted outright, and a failed check refuses.
    if (commitCreatesInvoice({ kind, hasExistingInvoice: !!invoiceId })) {
      for (const key of INVOICE_IMPORT_PERMISSION_KEYS) {
        const { data: decision, error: decisionError } = await supabase.rpc("has_permission", {
          _user_id: userId, _permission_key: key,
        });
        const row = Array.isArray(decision) ? decision[0] : decision;
        if (decisionError || !paymentDecisionAllows(row)) {
          throw new Error("You don't have permission to create and send invoices. Ask an office or admin user to import this document.");
        }
      }
    }

    // ---- ONE-TIME CLAIM -----------------------------------------------
    // Claim before effects. The existing failed status plus a reserved recovery
    // note is deliberately NOT a successful commit. Never automatically reopen:
    // a lost response can hide a successful write, even before the first effect.
    const attemptId = crypto.randomUUID();
    const recoveryNote = commitRecoveryNote(attemptId, doc.review_notes);
    const { data: claimed, error: claimError } = await supabase
      .from("document_uploads").update({ status: "failed", review_notes: recoveryNote })
      .eq("id", doc.id).eq("status", "review").eq("updated_at", doc.updated_at).select("id");
    if (claimError || claimed?.length !== 1) {
      throw new Error("Intake claim could not be confirmed. Check its state before any retry.");
    }
    let settled = false;
    try {

    // ---- CUSTOMER ------------------------------------------------------
    if (!customerId && payload.customer_name && data.createCustomer !== false) {
      // Last-chance dedup: exact normalized name within already-matched rows.
      // Each term is its own query with a single bound value; a failed
      // lookup stops the commit rather than silently skipping dedup.
      const namePattern = customerNamePattern(payload.customer_name);
      const emailTerm = customerEmailTerm(payload.customer_email);
      const lookups = await Promise.all([
        namePattern
          ? supabase.from("customers").select("id,name,email,phone,address").ilike("name", namePattern).limit(10)
          : null,
        emailTerm
          ? supabase.from("customers").select("id,name,email,phone,address").ilike("email", emailTerm).limit(10)
          : null,
      ]);
      const existing: Array<{ id: string; name: string; email: string | null; phone: string | null; address: string | null }> = [];
      for (const lookup of lookups) {
        if (!lookup) continue;
        if (lookup.error) throw new Error("Could not check for an existing customer. Nothing was saved; please try again.");
        for (const row of lookup.data ?? []) {
          if (!existing.some((c) => c.id === row.id)) existing.push(row);
        }
      }
      const exact = existing.find((c) =>
        (payload.customer_email && c.email && c.email.toLowerCase() === payload.customer_email!.toLowerCase()) ||
        norm(c.name) === norm(payload.customer_name!)
      );
      if (exact) {
        customerId = exact.id;
        // If address differs and we have a richer extracted one, patch the
        // customer denorm. We do NOT emit property.updated here — that event
        // belongs to the property cell and is emitted below when the
        // property is created/linked.
        if (payload.customer_address && payload.customer_address !== exact.address) {
          requireIntakeWrite(await supabase.from("customers").update({ address: payload.customer_address }).eq("id", exact.id).select("id").single(), "customer address");
        }
      } else if (data.createCustomer) {
        const { data: created, error: cErr } = await supabase
          .from("customers").insert({
            name: payload.customer_name,
            address: payload.customer_address ?? null,
            phone: payload.customer_phone ?? null,
            email: payload.customer_email ?? null,
            created_by: userId,
          }).select("id").single();
        if (cErr || !created?.id) throw new Error("Customer write not confirmed");
        customerId = created.id;
        createdCustomer = true;
        events.push({
          name: "customer.created", pillar: "communications",
          cellKind: "customer", cellId: created.id,
          payload: { source: "document-intake", documentId: doc.id, name: payload.customer_name },
          occurredAt: docDateISO ?? undefined,
        });
      }
    }

    // ---- PROPERTY (first-class cell) ----------------------------------
    // Resolve or create from extracted address. Property persists even if
    // ownership changes; jobs/quotes/invoices/document_uploads all stamp
    // property_id so the property timeline can project them. The _ex
    // variant tells us whether the property was newly created so we emit
    // property.created exactly once (and never on race losers).
    let propertyId: string | null = null;
    const propAddr = payload.job_address ?? payload.customer_address;
    if (propAddr && propAddr.trim()) {
      // Property resolution is a privileged (service-role only) RPC; the
      // caller is already an authenticated staff session at this point.
      const { resolvePropertyForCaller } = await import("@/modules/properties/lib/resolve-property.server");
      const row = await resolvePropertyForCaller(context.supabase as never, context.userId, { address_line1: propAddr });
      propertyId = row?.propertyId ?? null;
      if (!propertyId) throw new Error("Property resolution not confirmed");
      if (propertyId && row?.created) {
        events.push({
          name: "property.created", pillar: "operations",
          cellKind: "property", cellId: propertyId,
          payload: { source: "document-intake", address: propAddr, documentId: doc.id },
          occurredAt: docDateISO ?? undefined,
        });
      }
      if (propertyId && customerId) {
        // A duplicate is acceptable only if the intended active link is visible.
        const { data: link, error: linkErr } = await supabase.from("customer_properties")
          .insert({ customer_id: customerId, property_id: propertyId, role: "owner", is_primary: true }).select("id").single();
        if (linkErr?.code === "23505") {
          const { data: existingLink, error: existingLinkError } = await supabase.from("customer_properties")
            .select("id").eq("customer_id", customerId).eq("property_id", propertyId)
            .eq("role", "owner").eq("is_primary", true).is("valid_to", null).maybeSingle();
          if (existingLinkError || !existingLink?.id) throw new Error("Property link not confirmed");
        } else {
          requireIntakeWrite({ data: link, error: linkErr }, "property link");
          events.push({
            name: "property.linked_customer", pillar: "communications",
            cellKind: "property", cellId: propertyId,
            payload: { customer_id: customerId, role: "owner", source: "document-intake" },
            occurredAt: docDateISO ?? undefined,
          });
        }
      }
    }



    // ---- SUPPLIER (receipts) ------------------------------------------
    if (!supplierId && payload.vendor_name) {
      const normalized = norm(payload.vendor_name);
      const { data: existingSup, error: supplierLookupError } = await supabase
        .from("suppliers").select("id,name").eq("normalized_name", normalized).maybeSingle();
      if (supplierLookupError) throw new Error("Supplier lookup failed");
      if (existingSup) {
        supplierId = existingSup.id;
      } else if (kind === "material_receipt" || kind === "supplier_receipt") {
        const { data: createdSup, error: sErr } = await supabase
          .from("suppliers").insert({
            name: payload.vendor_name, normalized_name: normalized,
          }).select("id").single();
        if (sErr || !createdSup?.id) throw new Error("Supplier write not confirmed");
        if (createdSup) {
          supplierId = createdSup.id;
          events.push({
            name: "supplier.added", pillar: "operations",
            cellKind: "supplier", cellId: createdSup.id,
            payload: { source: "document-intake", name: payload.vendor_name },
            occurredAt: docDateISO ?? undefined,
          });
        }
      }
    }

    // ---- JOB ----------------------------------------------------------
    if (!jobId && customerId &&
        (kind === "accepted_quote" || kind === "paid_invoice" || kind === "job_document") &&
        data.createJob) {
      const { data: createdJob, error: jErr } = await supabase
        .from("jobs").insert({
          customer_id: customerId,
          property_id: propertyId,
          title: payload.job_description?.slice(0, 80) ?? payload.doc_number ?? "Job from intake",
          description: payload.job_description ?? null,
          address: payload.job_address ?? payload.customer_address ?? null,
          status: "scheduled" as any,
        }).select("id").single();
      if (jErr || !createdJob?.id) throw new Error("Job write not confirmed");
      jobId = createdJob.id;
      events.push({
        name: "job.created", pillar: "operations",
        cellKind: "job", cellId: createdJob.id,
        payload: { source: "document-intake", customerId },
        occurredAt: docDateISO ?? undefined,
      });
    }

    // ---- QUOTE --------------------------------------------------------
    if (!quoteId && kind === "accepted_quote" && customerId) {
      const insertPayload: any = {
        customer_id: customerId,
        property_id: propertyId,
        title: payload.job_description?.slice(0, 80) ?? `Imported quote ${payload.doc_number ?? ""}`.trim(),
        status: "accepted",
        subtotal: payload.subtotal ?? (payload.total_amount ?? 0) - (payload.gst_amount ?? 0),
        tax: payload.gst_amount ?? 0,
        total: payload.total_amount ?? 0,
        accepted_at: payload.date_accepted ? new Date(payload.date_accepted).toISOString() : (docDateISO ?? new Date().toISOString()),
        created_by: userId,
      };
      if (payload.doc_number) insertPayload.number = payload.doc_number;
      const { data: q, error: qErr } = await supabase
        .from("quotes").insert(insertPayload).select("id,number").single();
      if (qErr || !q?.id) throw new Error("Quote write not confirmed");
      quoteId = q.id;
      events.push({
        name: "quote.created", pillar: "operations",
        cellKind: "quote", cellId: q.id,
        payload: { source: "document-intake", customerId, number: q.number, total: payload.total_amount ?? 0 },
        occurredAt: docDateISO ?? undefined,
      });
      events.push({
        name: "quote.accepted", pillar: "operations",
        cellKind: "quote", cellId: q.id,
        payload: { source: "document-intake", total: payload.total_amount ?? 0 },
        occurredAt: insertPayload.accepted_at,
      });
    }

    // ---- INVOICE ------------------------------------------------------
    if (!invoiceId && kind === "paid_invoice" && customerId) {
      const isPaid = payload.payment_status === "paid";
      const paidAt = payload.date_paid ? new Date(payload.date_paid).toISOString() :
                     (isPaid ? (docDateISO ?? new Date().toISOString()) : null);
      const insertPayload: any = {
        customer_id: customerId, quote_id: quoteId,
        property_id: propertyId,
        status: isPaid ? "paid" : "sent",
        subtotal: payload.subtotal ?? (payload.total_amount ?? 0) - (payload.gst_amount ?? 0),
        tax: payload.gst_amount ?? 0,
        total: payload.total_amount ?? 0,
        balance_due: isPaid ? 0 : (payload.total_amount ?? 0),
        paid_at: paidAt,
      };
      if (payload.doc_number) insertPayload.number = payload.doc_number;
      const { data: inv, error: iErr } = await supabase
        .from("invoices").insert(insertPayload).select("id,number").single();
      if (iErr || !inv?.id) throw new Error("Invoice write not confirmed");
      invoiceId = inv.id;
      events.push({
        name: "invoice.issued", pillar: "operations",
        cellKind: "invoice", cellId: inv.id,
        payload: { source: "document-intake", customerId, number: inv.number, total: payload.total_amount ?? 0 },
        occurredAt: payload.date_issued ? new Date(payload.date_issued).toISOString() : (docDateISO ?? undefined),
      });
      if (isPaid) {
        events.push({
          name: "invoice.paid", pillar: "operations",
          cellKind: "invoice", cellId: inv.id,
          payload: { source: "document-intake", total: payload.total_amount ?? 0 },
          occurredAt: paidAt!,
        });
      }
    }

    // ---- RECEIPT ITEMS + MATERIAL CATALOG -----------------------------
    let materialsTotal = 0;
    if ((kind === "material_receipt" || kind === "supplier_receipt") && payload.line_items?.length) {
      for (const li of payload.line_items) {
        const total = li.total_price ?? (li.quantity ?? 1) * (li.unit_price ?? 0);
        materialsTotal += total;
        const normalized = norm(li.name);
        const { data: existingCat, error: catalogLookupError } = await supabase
          .from("material_catalog")
          .select("id,purchase_count,avg_unit_price,last_unit_price")
          .eq("normalized_name", normalized).maybeSingle();
        if (catalogLookupError) throw new Error("Material lookup failed");
        let catalogId: string | null = null;
        if (existingCat) {
          catalogId = existingCat.id;
          const count = (existingCat.purchase_count ?? 0) + 1;
          const newAvg = li.unit_price != null
            ? (((existingCat.avg_unit_price ?? li.unit_price) * (count - 1)) + li.unit_price) / count
            : existingCat.avg_unit_price;
          requireIntakeWrite(await supabase.from("material_catalog").update({
            purchase_count: count,
            last_unit_price: li.unit_price ?? existingCat.last_unit_price,
            avg_unit_price: newAvg,
            last_supplier: payload.vendor_name ?? null,
            last_supplier_id: supplierId,
            last_purchased_at: payload.doc_date ?? null,
            category: li.category ?? null,
            default_unit: li.unit ?? null,
          }).eq("id", catalogId).select("id").single(), "material update");
        } else {
          const { data: createdCat, error: catalogInsertError } = await supabase.from("material_catalog").insert({
            name: li.name, normalized_name: normalized,
            category: li.category ?? null, default_unit: li.unit ?? null,
            last_unit_price: li.unit_price ?? null, avg_unit_price: li.unit_price ?? null,
            last_supplier: payload.vendor_name ?? null,
            last_supplier_id: supplierId,
            last_purchased_at: payload.doc_date ?? null,
            purchase_count: 1,
          }).select("id").single();
          if (catalogInsertError || !createdCat?.id) throw new Error("Material insert not confirmed");
          catalogId = createdCat.id;
        }
        requireIntakeWrite(await supabase.from("receipt_items").insert({
          document_id: doc.id, job_id: jobId, catalog_id: catalogId,
          name: li.name, category: li.category ?? null,
          quantity: li.quantity ?? 1, unit: li.unit ?? null,
          unit_price: li.unit_price ?? null, total_price: total,
          supplier: payload.vendor_name ?? null, supplier_id: supplierId,
          purchased_at: payload.doc_date ?? null,
        }).select("id").single(), "receipt item");
      }
    }

    // ---- JOB COSTS roll-up --------------------------------------------
    if (jobId) {
      const { data: existingJC, error: jobCostsLookupError } = await supabase.from("job_costs").select("*").eq("job_id", jobId).maybeSingle();
      if (jobCostsLookupError) throw new Error("Job cost lookup failed");
      const patch: any = existingJC ? { ...existingJC }
        : { job_id: jobId, quoted_amount: 0, invoiced_amount: 0, materials_cost: 0, labour_cost: 0, other_cost: 0 };
      if (kind === "accepted_quote") patch.quoted_amount = (patch.quoted_amount ?? 0) + (payload.total_amount ?? 0);
      if (kind === "paid_invoice") patch.invoiced_amount = (patch.invoiced_amount ?? 0) + (payload.total_amount ?? 0);
      if (materialsTotal) patch.materials_cost = (patch.materials_cost ?? 0) + materialsTotal;
      delete patch.gross_profit; delete patch.updated_at;
      if (existingJC) requireIntakeWrite(await supabase.from("job_costs").update(patch).eq("job_id", jobId).select("job_id").single(), "job costs update");
      else requireIntakeWrite(await supabase.from("job_costs").insert(patch).select("job_id").single(), "job costs insert");
    }

    if (jobId) {
      requireIntakeWrite(await supabase.from("job_documents").insert({
        job_id: jobId, customer_id: customerId,
        storage_path: doc.storage_path,
        name: doc.original_filename ?? doc.doc_number ?? "Imported document",
        doc_type: kind,
      }).select("id").single(), "job document");
    }

    // Preserve the caller's RLS boundary before the narrowly scoped server RPC.
    // The database also retains its existing organisation-coherence trigger.
    const visibleAssociations = await Promise.all([
      customerId ? supabase.from("customers").select("id").eq("id", customerId).single() : null,
      jobId ? supabase.from("jobs").select("id").eq("id", jobId).single() : null,
      quoteId ? supabase.from("quotes").select("id").eq("id", quoteId).single() : null,
      invoiceId ? supabase.from("invoices").select("id").eq("id", invoiceId).single() : null,
      supplierId ? supabase.from("suppliers").select("id").eq("id", supplierId).single() : null,
      propertyId ? supabase.from("properties").select("id").eq("id", propertyId).single() : null,
    ]);
    for (const association of visibleAssociations) {
      if (association) requireIntakeWrite(association, "intake association visibility");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: completed, error: completionError } = await supabaseAdmin.rpc(
      "complete_document_intake_attempt" as never, {
        _document_id: doc.id, _attempt_id: attemptId, _actor_user_id: userId,
        _organisation_id: doc.organisation_id,
        _customer_id: customerId, _job_id: jobId, _quote_id: quoteId,
        _invoice_id: invoiceId, _supplier_id: supplierId, _property_id: propertyId,
      } as never,
    );
    if (completionError || completed !== true) throw new Error("Final intake commit not confirmed");
    settled = true;

    // Property-level events (project the commit through the property lens)
    if (propertyId) {
      events.push({
        name: "property.document_attached", pillar: "operations",
        cellKind: "property", cellId: propertyId,
        payload: { documentId: doc.id, kind, customerId },
        occurredAt: docDateISO ?? undefined,
      });
    }

    // ---- STEWARD EMIT (idempotent, centralised, never blocks) ---------
    // dedupKeyPrefix scopes uniqueness to this document so a retried
    // commit (network glitch, double-click) cannot insert the same fact
    // twice. Each event's effective key is `intake:<doc>:<name>:<cell>`.
    {
      const { adminEmitEvents } = await import("@/modules/steward/lib/admin-emit");
      const fanout = events.map((e) => ({
        name: e.name, pillar: e.pillar as any,
        cellKind: e.cellKind, cellId: e.cellId,
        payload: e.payload, occurredAt: e.occurredAt,
      }));
      fanout.push({
        name: "document.committed", pillar: "operations",
        cellKind: "document_upload", cellId: doc.id,
        payload: { kind, customerId, jobId, quoteId, invoiceId, supplierId,
          total: payload.total_amount ?? null, createdCustomer, source: "document-intake" },
        occurredAt: docDateISO ?? new Date().toISOString(),
      });
      await adminEmitEvents(fanout, {
        actorUserId: userId,
        dedupKeyPrefix: `intake:${doc.id}`,
      });
    }

    return { ok: true, customerId, jobId, quoteId, invoiceId, supplierId, propertyId,
      events: events.map((e) => e.name) };

    } catch (failure) {
      if (!settled) {
        // Preserve the durable claim even if a write's result is ambiguous.
        // Never erase a marker or repeat an effect until a steward reconciles.
        console.error("[intake] commit requires reconciliation", doc.id);
        throw new Error("Intake commit incomplete or unconfirmed. Reconciliation required; do not retry.");
      }
      throw failure;
    }
  });
