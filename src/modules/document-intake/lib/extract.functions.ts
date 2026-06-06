// Server fn: read uploaded file from storage and ask Lovable AI Gateway to
// extract a structured ExtractedPayload. Vision-capable model so PDFs & images
// both work. Keeps secrets server-side.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { ExtractedPayload } from "../types";

const EXTRACTION_PROMPT = `You are an intake assistant for a trades business.
Given an uploaded document (quote, invoice, or supplier/material receipt),
extract a STRICT JSON object matching this TypeScript type:

{
  doc_kind: "accepted_quote" | "paid_invoice" | "material_receipt" | "supplier_receipt" | "job_document" | "unknown",
  customer_name?: string,
  customer_phone?: string,
  customer_email?: string,
  customer_address?: string,
  job_description?: string,
  job_address?: string,
  vendor_name?: string,
  doc_number?: string,
  doc_date?: string,        // ISO yyyy-mm-dd
  date_issued?: string,
  date_paid?: string,
  date_accepted?: string,
  total_amount?: number,
  gst_amount?: number,
  subtotal?: number,
  payment_status?: "paid" | "unpaid" | "partial" | "accepted" | "unknown",
  line_items?: Array<{ name: string, category?: string, quantity?: number, unit?: string, unit_price?: number, total_price?: number }>,
  notes?: string,
  confidence: number        // 0..1 overall confidence
}

Rules:
- If the document is a supplier/material receipt (Bunnings, Reece, plumbing/hardware), set doc_kind to "material_receipt" and populate line_items.
- Categorise each line item where obvious: timber, plumbing, roofing, fasteners, sealants, paint, tools, consumables, hire.
- Omit fields you cannot determine instead of guessing.
- Return ONLY valid JSON. No prose.`;

export const extractDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { documentId: string }) => d)
  .handler(async ({ data, context }): Promise<{ ok: true; payload: ExtractedPayload } | { ok: false; error: string }> => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) return { ok: false, error: "LOVABLE_API_KEY missing" };

    const { supabase } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: doc, error: docErr } = await supabase
      .from("document_uploads")
      .select("id,storage_path,mime_type")
      .eq("id", data.documentId)
      .maybeSingle();
    if (docErr || !doc) return { ok: false, error: "Document not found" };

    await supabase.from("document_uploads").update({ status: "extracting" }).eq("id", doc.id);

    // Download file via admin to bypass RLS for the worker context.
    const { data: file, error: dlErr } = await supabaseAdmin.storage
      .from("document-intake")
      .download(doc.storage_path);
    if (dlErr || !file) {
      await supabase.from("document_uploads").update({ status: "failed" }).eq("id", doc.id);
      return { ok: false, error: "Could not download file" };
    }

    const buf = Buffer.from(await file.arrayBuffer());
    const b64 = buf.toString("base64");
    const mime = doc.mime_type || "application/octet-stream";
    const dataUrl = `data:${mime};base64,${b64}`;

    const body = {
      model: "google/gemini-2.5-flash",
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: EXTRACTION_PROMPT },
            { type: "image_url", image_url: { url: dataUrl } },
          ],
        },
      ],
      response_format: { type: "json_object" },
    };

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const txt = await res.text();
      await supabase.from("document_uploads").update({ status: "failed", review_notes: `AI ${res.status}: ${txt.slice(0,200)}` }).eq("id", doc.id);
      if (res.status === 429) return { ok: false, error: "Rate limited — try again shortly" };
      if (res.status === 402) return { ok: false, error: "AI credits exhausted — top up workspace" };
      return { ok: false, error: `AI error ${res.status}` };
    }

    const json: any = await res.json();
    const text: string = json?.choices?.[0]?.message?.content ?? "{}";
    let payload: ExtractedPayload;
    try {
      payload = JSON.parse(text);
    } catch {
      await supabase.from("document_uploads").update({ status: "failed", review_notes: "AI returned non-JSON" }).eq("id", doc.id);
      return { ok: false, error: "AI returned malformed JSON" };
    }

    await supabase.from("document_uploads").update({
      status: "review",
      kind: payload.doc_kind ?? "unknown",
      extracted: payload as any,
      confidence: payload.confidence ?? null,
      vendor_name: payload.vendor_name ?? null,
      doc_number: payload.doc_number ?? null,
      doc_date: payload.doc_date ?? payload.date_issued ?? payload.date_paid ?? null,
      total_amount: payload.total_amount ?? null,
      gst_amount: payload.gst_amount ?? null,
    }).eq("id", doc.id);

    return { ok: true, payload };
  });
