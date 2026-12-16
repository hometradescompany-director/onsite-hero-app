import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { HUB_TECH_CODEX_CONTRACT } from "@/contracts/hub-tech-codex/v1";
import { contentHash, validateCodexDocumentBody } from "@/contracts/hub-tech-codex/validate";

const MAX_BODY_CHARS = 64_000;

export type CodexDocumentRow = {
  id: string;
  unit_id: string | null;
  contract_version: string;
  status: "accepted" | "refused";
  refusal_reasons: string[];
  provenance_json: string | null;
  origin_system: string | null;
  body_json: string;
  supersedes_id: string | null;
  superseded_by: string | null;
  content_hash: string;
  created_at: string;
};

/** Pure validation — writes nothing. */
export const validateCodexDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { body: string }) => z.object({ body: z.string().max(MAX_BODY_CHARS) }).parse(input))
  .handler(async ({ data }) => {
    let parsed: unknown;
    try { parsed = JSON.parse(data.body); } catch { return { ok: false, reasons: ["Not valid JSON."] }; }
    const result = validateCodexDocumentBody(parsed);
    return { ok: result.ok, reasons: result.reasons };
  });

export const submitCodexDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { bodyJson: string; supersedesId?: string | null }) =>
    z.object({ bodyJson: z.string(), supersedesId: z.string().uuid().nullable().optional() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    if (data.bodyJson.length > MAX_BODY_CHARS) return { error: "Document is too large." as const };
    let submitted: unknown;
    try { submitted = JSON.parse(data.bodyJson); } catch { return { error: "Not valid JSON." as const }; }
    const { supabase, userId } = context;
    const { data: orgId, error: orgError } = await supabase.rpc("active_organisation_id", { _user_id: userId });
    if (orgError || !orgId) return { error: "No active organisation — choose one first." as const };

    const result = validateCodexDocumentBody(submitted);
    const hash = await contentHash(submitted);

    const existing = await supabase
      .from("codex_documents")
      .select("id, status")
      .eq("organization_id", orgId)
      .eq("content_hash", hash)
      .maybeSingle();
    if (existing.data) return { id: existing.data.id, status: existing.data.status, duplicate: true };

    if (data.supersedesId) {
      const { data: prior } = await supabase
        .from("codex_documents").select("id").eq("id", data.supersedesId).eq("organization_id", orgId).maybeSingle();
      if (!prior) return { error: "The document being corrected was not found in your organisation." as const };
    }
    // An accepted record is a staff act: only an explicit, error-free staff
    // result may write one. Passing the contract check alone is not authority.
    if (result.ok) {
      const { data: staff, error: staffError } = await supabase.rpc("is_staff", { _user_id: userId });
      if (staffError || staff !== true) {
        return { error: "Only staff can add accepted documents to the Codex." as const };
      }
    }
    // Direct inserts may only record refusals; an accepted status is written
    // by this server path after the contract validator and staff check pass.
    const writer = result.ok
      ? (await import("@/integrations/supabase/client.server")).supabaseAdmin
      : supabase;
    const body = (submitted ?? {}) as Record<string, unknown>;
    const { data: row, error } = await writer
      .from("codex_documents")
      .insert({
        organization_id: orgId,
        contract_version: HUB_TECH_CODEX_CONTRACT,
        unit_id: typeof body["unit_id"] === "string" ? (body["unit_id"] as string).slice(0, 128) : null,
        body: submitted as never,
        status: result.ok ? "accepted" : "refused",
        refusal_reasons: result.reasons,
        provenance: result.ok ? (result.unit.provenance as never) : null,
        submitted_by: userId,
        supersedes_id: data.supersedesId ?? null,
        content_hash: hash,
      })
      .select("id, status")
      .single();
    if (error || !row) {
      console.error("codex submit failed", error);
      return { error: "Could not store the document." as const };
    }
    return { id: row.id, status: row.status, duplicate: false };
  });

function toRow(r: Record<string, unknown>, supersededBy: Map<string, string>): CodexDocumentRow {
  return {
    id: r["id"] as string,
    unit_id: (r["unit_id"] as string) ?? null,
    contract_version: r["contract_version"] as string,
    status: r["status"] as "accepted" | "refused",
    refusal_reasons: Array.isArray(r["refusal_reasons"]) ? (r["refusal_reasons"] as string[]) : [],
    provenance_json: r["provenance"] ? JSON.stringify(r["provenance"], null, 2) : null,
    origin_system: (r["provenance"] as { origin_system?: string } | null)?.origin_system ?? null,
    body_json: JSON.stringify(r["body"], null, 2),
    supersedes_id: (r["supersedes_id"] as string) ?? null,
    superseded_by: supersededBy.get(r["id"] as string) ?? null,
    content_hash: r["content_hash"] as string,
    created_at: r["created_at"] as string,
  };
}

export const listCodexDocuments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: orgId } = await supabase.rpc("active_organisation_id", { _user_id: userId });
    if (!orgId) return { documents: [] as CodexDocumentRow[] };
    const { data, error } = await supabase
      .from("codex_documents")
      .select("*")
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) return { documents: [] as CodexDocumentRow[], error: "Could not load documents." };
    const supersededBy = new Map<string, string>();
    for (const r of data ?? []) if (r.supersedes_id) supersededBy.set(r.supersedes_id, r.id);
    return { documents: (data ?? []).map((r) => toRow(r as Record<string, unknown>, supersededBy)) };
  });

export const getCodexDocument = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: doc } = await supabase.from("codex_documents").select("*").eq("id", data.id).maybeSingle();
    if (!doc) return { document: null, history: [] as CodexDocumentRow[], events: [] as { name: string; occurred_at: string }[] };
    // Walk the supersession chain in both directions.
    const { data: chainRows } = await supabase
      .from("codex_documents")
      .select("*")
      .eq("organization_id", doc.organization_id)
      .or(`id.eq.${doc.id},supersedes_id.eq.${doc.id}${doc.supersedes_id ? `,id.eq.${doc.supersedes_id}` : ""}`);
    const supersededBy = new Map<string, string>();
    for (const r of chainRows ?? []) if (r.supersedes_id) supersededBy.set(r.supersedes_id, r.id);
    const { data: events } = await supabase
      .from("system_events")
      .select("name, occurred_at")
      .eq("cell_kind", "codex_document")
      .eq("cell_id", doc.id)
      .order("occurred_at", { ascending: true });
    return {
      document: toRow(doc as Record<string, unknown>, supersededBy),
      history: (chainRows ?? []).map((r) => toRow(r as Record<string, unknown>, supersededBy)),
      events: (events ?? []).map((e) => ({ name: e.name, occurred_at: e.occurred_at })),
    };
  });
