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
  provenance: Record<string, unknown> | null;
  body: unknown;
  supersedes_id: string | null;
  superseded_by: string | null;
  content_hash: string;
  created_at: string;
};

/** Pure validation — writes nothing. */
export const validateCodexDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { body: unknown }) => input)
  .handler(async ({ data }) => {
    const result = validateCodexDocumentBody(data.body);
    return { ok: result.ok, reasons: result.reasons };
  });

export const submitCodexDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { body: unknown; supersedesId?: string | null }) =>
    z.object({ body: z.unknown(), supersedesId: z.string().uuid().nullable().optional() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    if (JSON.stringify(data.body ?? null).length > MAX_BODY_CHARS) {
      return { error: "Document is too large." as const };
    }
    const { supabase, userId } = context;
    const { data: orgId, error: orgError } = await supabase.rpc("active_organisation_id", { _user_id: userId });
    if (orgError || !orgId) return { error: "No active organisation — choose one first." as const };

    const result = validateCodexDocumentBody(data.body);
    const hash = await contentHash(data.body);

    const existing = await supabase
      .from("codex_documents")
      .select("id, status")
      .eq("organization_id", orgId)
      .eq("content_hash", hash)
      .maybeSingle();
    if (existing.data) return { id: existing.data.id, status: existing.data.status, duplicate: true };

    const body = (data.body ?? {}) as Record<string, unknown>;
    const { data: row, error } = await supabase
      .from("codex_documents")
      .insert({
        organization_id: orgId,
        contract_version: HUB_TECH_CODEX_CONTRACT,
        unit_id: typeof body["unit_id"] === "string" ? (body["unit_id"] as string).slice(0, 128) : null,
        body: data.body as never,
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
    provenance: (r["provenance"] as Record<string, unknown>) ?? null,
    body: r["body"],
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
    if (!doc) return { document: null, history: [] as CodexDocumentRow[] };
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
      events: events ?? [],
    };
  });
