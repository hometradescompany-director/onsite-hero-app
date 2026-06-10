// Commit a reviewed document_upload into the Hub:
// - upsert customer (by user-confirmed id or by extracted name/address)
// - upsert job (by user-confirmed id or create from extracted job description)
// - for quotes: mark/create a quote and link it
// - for invoices: mark/create an invoice and link it; mark paid where relevant
// - for receipts: persist receipt_items + update material_catalog + job_costs
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { ExtractedPayload, IntakeDocKind } from "../types";

interface CommitInput {
  documentId: string;
  // user-confirmed mappings (override extraction)
  customerId?: string | null;
  jobId?: string | null;
  createCustomer?: boolean;
  createJob?: boolean;
  overrides?: Partial<ExtractedPayload>;
}

function norm(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export const commitDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: CommitInput) => d)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: doc, error } = await supabase
      .from("document_uploads")
      .select("*")
      .eq("id", data.documentId)
      .maybeSingle();
    if (error || !doc) throw new Error("Document not found");

    const payload: ExtractedPayload = { ...(doc.extracted as any), ...(data.overrides ?? {}) };
    const kind: IntakeDocKind = (payload.doc_kind ?? doc.kind ?? "unknown") as IntakeDocKind;

    let customerId = data.customerId ?? doc.customer_id ?? null;
    let jobId = data.jobId ?? doc.job_id ?? null;

    // CUSTOMER
    if (!customerId && payload.customer_name && data.createCustomer !== false) {
      const { data: existing } = await supabase
        .from("customers")
        .select("id,name,address")
        .ilike("name", `%${payload.customer_name.split(" ")[0]}%`)
        .limit(5);
      const match = existing?.find((c) => norm(c.name) === norm(payload.customer_name!));
      if (match) {
        customerId = match.id;
      } else if (data.createCustomer) {
        const { data: created, error: cErr } = await supabase
          .from("customers")
          .insert({
            name: payload.customer_name,
            address: payload.customer_address ?? null,
            phone: payload.customer_phone ?? null,
            email: payload.customer_email ?? null,
            created_by: userId,
          })
          .select("id")
          .single();
        if (cErr) throw cErr;
        customerId = created.id;
      }
    }

    // JOB
    if (!jobId && customerId && (kind === "accepted_quote" || kind === "paid_invoice" || kind === "job_document") && data.createJob) {
      const { data: createdJob, error: jErr } = await supabase
        .from("jobs")
        .insert({
          customer_id: customerId,
          title: payload.job_description?.slice(0, 80) ?? payload.doc_number ?? "Job from intake",
          description: payload.job_description ?? null,
          address: payload.job_address ?? payload.customer_address ?? null,
          status: "scheduled" as any,
        })
        .select("id")
        .single();
      if (jErr) throw jErr;
      jobId = createdJob.id;
    }

    let quoteId: string | null = doc.quote_id ?? null;
    let invoiceId: string | null = doc.invoice_id ?? null;

    // QUOTE
    if (kind === "accepted_quote" && customerId) {
      const { data: q, error: qErr } = await supabase
        .from("quotes")
        .insert({
          customer_id: customerId,
          title: payload.job_description?.slice(0, 80) ?? "Accepted quote (imported)",
          status: "accepted" as any,
          subtotal: payload.subtotal ?? (payload.total_amount ?? 0) - (payload.gst_amount ?? 0),
          tax: payload.gst_amount ?? 0,
          total: payload.total_amount ?? 0,
          accepted_at: payload.date_accepted ? new Date(payload.date_accepted).toISOString() : new Date().toISOString(),
          created_by: userId,
        })
        .select("id")
        .single();
      if (qErr) throw qErr;
      quoteId = q.id;
    }

    // INVOICE
    if (kind === "paid_invoice" && customerId) {
      const isPaid = payload.payment_status === "paid";
      const { data: inv, error: iErr } = await supabase
        .from("invoices")
        .insert({
          customer_id: customerId,
          quote_id: quoteId,
          status: (isPaid ? "paid" : "sent") as any,
          subtotal: payload.subtotal ?? (payload.total_amount ?? 0) - (payload.gst_amount ?? 0),
          tax: payload.gst_amount ?? 0,
          total: payload.total_amount ?? 0,
          balance_due: isPaid ? 0 : (payload.total_amount ?? 0),
          paid_at: payload.date_paid ? new Date(payload.date_paid).toISOString() : (isPaid ? new Date().toISOString() : null),
        })
        .select("id")
        .single();
      if (iErr) throw iErr;
      invoiceId = inv.id;
    }

    // RECEIPT ITEMS + MATERIAL CATALOG
    let materialsTotal = 0;
    if ((kind === "material_receipt" || kind === "supplier_receipt") && payload.line_items?.length) {
      for (const li of payload.line_items) {
        const total = li.total_price ?? (li.quantity ?? 1) * (li.unit_price ?? 0);
        materialsTotal += total;
        const normalized = norm(li.name);

        // upsert catalog
        const { data: existingCat } = await supabase
          .from("material_catalog")
          .select("id,purchase_count,avg_unit_price,last_unit_price")
          .eq("normalized_name", normalized)
          .maybeSingle();

        let catalogId: string | null = null;
        if (existingCat) {
          catalogId = existingCat.id;
          const count = (existingCat.purchase_count ?? 0) + 1;
          const newAvg = li.unit_price != null
            ? (((existingCat.avg_unit_price ?? li.unit_price) * (count - 1)) + li.unit_price) / count
            : existingCat.avg_unit_price;
          await supabase.from("material_catalog").update({
            purchase_count: count,
            last_unit_price: li.unit_price ?? existingCat.last_unit_price,
            avg_unit_price: newAvg,
            last_supplier: payload.vendor_name ?? null,
            last_purchased_at: payload.doc_date ?? null,
            category: li.category ?? null,
            default_unit: li.unit ?? null,
          }).eq("id", catalogId);
        } else {
          const { data: createdCat } = await supabase.from("material_catalog").insert({
            name: li.name,
            normalized_name: normalized,
            category: li.category ?? null,
            default_unit: li.unit ?? null,
            last_unit_price: li.unit_price ?? null,
            avg_unit_price: li.unit_price ?? null,
            last_supplier: payload.vendor_name ?? null,
            last_purchased_at: payload.doc_date ?? null,
            purchase_count: 1,
          }).select("id").single();
          catalogId = createdCat?.id ?? null;
        }

        await supabase.from("receipt_items").insert({
          document_id: doc.id,
          job_id: jobId,
          catalog_id: catalogId,
          name: li.name,
          category: li.category ?? null,
          quantity: li.quantity ?? 1,
          unit: li.unit ?? null,
          unit_price: li.unit_price ?? null,
          total_price: total,
          supplier: payload.vendor_name ?? null,
          purchased_at: payload.doc_date ?? null,
        });
      }
    }

    // JOB COSTS roll-up
    if (jobId) {
      const { data: existingJC } = await supabase.from("job_costs").select("*").eq("job_id", jobId).maybeSingle();
      const patch: any = existingJC ? { ...existingJC } : { job_id: jobId, quoted_amount: 0, invoiced_amount: 0, materials_cost: 0, labour_cost: 0, other_cost: 0 };
      if (kind === "accepted_quote") patch.quoted_amount = (patch.quoted_amount ?? 0) + (payload.total_amount ?? 0);
      if (kind === "paid_invoice") patch.invoiced_amount = (patch.invoiced_amount ?? 0) + (payload.total_amount ?? 0);
      if (materialsTotal) patch.materials_cost = (patch.materials_cost ?? 0) + materialsTotal;
      delete patch.gross_profit;
      delete patch.updated_at;
      if (existingJC) {
        await supabase.from("job_costs").update(patch).eq("job_id", jobId);
      } else {
        await supabase.from("job_costs").insert(patch);
      }
    }

    // Attach to job_documents
    if (jobId) {
      await supabase.from("job_documents").insert({
        job_id: jobId,
        customer_id: customerId,
        storage_path: doc.storage_path,
        name: doc.original_filename ?? doc.doc_number ?? "Imported document",
        doc_type: kind,
      });
    }

    await supabase.from("document_uploads").update({
      status: "committed",
      customer_id: customerId,
      job_id: jobId,
      quote_id: quoteId,
      invoice_id: invoiceId,
    }).eq("id", doc.id);

    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.from("system_events").insert({
        name: "document.committed",
        pillar: "operations",
        actor_user_id: userId,
        cell_kind: "document_upload",
        cell_id: doc.id,
        payload: { kind, customerId, jobId, quoteId, invoiceId, total: payload.total_amount ?? null },
      });
    } catch (err) {
      console.warn("[steward] document.committed emit failed", err);
    }

    return { ok: true, customerId, jobId, quoteId, invoiceId };
  });
