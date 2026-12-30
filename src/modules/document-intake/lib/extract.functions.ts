// Server fn: read uploaded file from storage and ask Lovable AI Gateway to
// extract a structured ExtractedPayload. Vision-capable model so PDFs & images
// both work. Keeps secrets server-side.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import type { ExtractedPayload } from "../types";
import type { Json } from "@/integrations/supabase/types";
import { isCommitRecovery } from "./commit-recovery";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_FILE_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[A-Za-z0-9]{1,12}$/i;

/**
 * Validates that a document_uploads.storage_path matches the canonical
 * `<uploaded_by>/<uuid>.<ext>` layout and belongs to the row's uploader.
 * Rejects path traversal, cross-user prefixes, or arbitrary storage paths.
 */
export function validateIntakeStoragePath(
  storagePath: string | null | undefined,
  uploadedBy: string | null | undefined,
): boolean {
  if (!storagePath || !uploadedBy || !UUID_RE.test(uploadedBy)) return false;
  if (storagePath.includes("..") || storagePath.startsWith("/")) return false;
  const parts = storagePath.split("/");
  if (parts.length !== 2) return false;
  const [prefix, fileName] = parts;
  if (!prefix || !fileName) return false;
  return prefix.toLowerCase() === uploadedBy.toLowerCase() && SAFE_FILE_RE.test(fileName);
}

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
  .inputValidator((d: unknown) => z.object({ documentId: z.string().uuid() }).parse(d))
  .handler(
    async ({
      data,
      context,
    }): Promise<{ ok: true; payload: ExtractedPayload } | { ok: false; error: string }> => {
      const apiKey = process.env.LOVABLE_API_KEY;
      if (!apiKey) return { ok: false, error: "LOVABLE_API_KEY missing" };

      const { supabase } = context;

      const { data: isStaff, error: staffErr } = await supabase.rpc("is_staff", {
        _user_id: context.userId,
      });
      if (staffErr || isStaff !== true) {
        return { ok: false, error: "Forbidden — staff role required" };
      }

      const { data: doc, error: docErr } = await supabase
        .from("document_uploads")
        .select(
          "id,storage_path,mime_type,uploaded_by,organisation_id,status,review_notes,updated_at",
        )
        .eq("id", data.documentId)
        .maybeSingle();
      if (docErr || !doc) return { ok: false, error: "Document not found" };

      if (!doc.organisation_id) {
        return { ok: false, error: "Forbidden — document has no organisation scope" };
      }
      const { data: inOrg, error: orgErr } = await supabase.rpc("in_active_org", {
        _org_id: doc.organisation_id,
      });
      if (orgErr || inOrg !== true) {
        return { ok: false, error: "Forbidden — document is outside active organisation" };
      }

      // The row can be inserted by staff: uploaded_by is not proof of authority.
      // Pin both the row and the file namespace to the verified caller.
      if (doc.uploaded_by !== context.userId) {
        return { ok: false, error: "Forbidden — only the uploader may extract this document" };
      }
      if (!validateIntakeStoragePath(doc.storage_path, context.userId)) {
        return { ok: false, error: "Forbidden — invalid document storage path" };
      }

      if (
        isCommitRecovery(doc.review_notes) ||
        !["pending", "failed", "review"].includes(doc.status)
      ) {
        return {
          ok: false,
          error:
            "Document cannot be extracted in its current state; reconcile unfinished commits first.",
        };
      }
      const { data: claim, error: claimError } = await supabase
        .from("document_uploads")
        .update({ status: "extracting" })
        .eq("id", doc.id)
        .eq("status", doc.status)
        .eq("updated_at", doc.updated_at)
        .select("updated_at")
        .single();
      if (claimError || !claim) return { ok: false, error: "Extraction claim not confirmed" };

      // A delayed failure must never release a newer worker's claim.
      const fail = async (error: string) => {
        const { data: failed, error: updateError } = await supabase
          .from("document_uploads")
          .update({ status: "failed", review_notes: doc.review_notes ?? error })
          .eq("id", doc.id)
          .eq("status", "extracting")
          .eq("updated_at", claim.updated_at)
          .select("id")
          .single();
        return {
          ok: false as const,
          error: updateError || !failed ? "Extraction failure not confirmed" : error,
        };
      };

      try {
        // Keep storage authorization as the caller; never bypass storage RLS.
        const { data: file, error: dlErr } = await supabase.storage
          .from("document-intake")
          .download(doc.storage_path);
        if (dlErr || !file) return fail("Could not download file");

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
          if (res.status === 429) return fail("Rate limited — try again shortly");
          if (res.status === 402) return fail("AI credits exhausted — top up workspace");
          return fail(`AI error ${res.status}`);
        }

        const json = await res.json();
        const text = json?.choices?.[0]?.message?.content;
        if (typeof text !== "string") return fail("AI returned no extraction content");
        const payload: ExtractedPayload & Json = JSON.parse(text);
        if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
          return fail("AI returned an invalid extraction");
        }

        const { data: reviewed, error: reviewError } = await supabase
          .from("document_uploads")
          .update({
            status: "review",
            kind: payload.doc_kind ?? "unknown",
            extracted: payload,
            confidence: payload.confidence ?? null,
            vendor_name: payload.vendor_name ?? null,
            doc_number: payload.doc_number ?? null,
            doc_date: payload.doc_date ?? payload.date_issued ?? payload.date_paid ?? null,
            total_amount: payload.total_amount ?? null,
            gst_amount: payload.gst_amount ?? null,
          })
          .eq("id", doc.id)
          .eq("status", "extracting")
          .eq("updated_at", claim.updated_at)
          .select("id")
          .single();
        if (reviewError || !reviewed) return fail("Extraction result not confirmed");

        return { ok: true, payload };
      } catch (error) {
        return fail(
          error instanceof SyntaxError ? "AI returned malformed JSON" : "Extraction interrupted",
        );
      }
    },
  );
