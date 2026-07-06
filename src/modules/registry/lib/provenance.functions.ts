// Registry — provenance server functions.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { adminEmitEvents } from "@/modules/steward/lib/admin-emit";

export const recordProvenance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: {
    entity_kind: string; entity_id: string; source: string;
    source_ref?: string; confidence?: number; metadata?: Record<string, unknown>;
  }) => {
    if (!i?.entity_kind) throw new Error("entity_kind required");
    if (!i?.entity_id) throw new Error("entity_id required");
    if (!i?.source) throw new Error("source required");
    return i;
  })
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.from("registry_provenance").insert({
      entity_kind: data.entity_kind, entity_id: data.entity_id,
      source: data.source, source_ref: data.source_ref ?? null,
      confidence: data.confidence ?? null,
      actor_user_id: context.userId,
      metadata: (data.metadata ?? {}) as any,
    }).select("id").single();
    if (error) throw new Error(error.message);
    await adminEmitEvents([{
      name: "registry.provenance_recorded", pillar: "steward",
      cellKind: data.entity_kind, cellId: data.entity_id,
      payload: { source: data.source, source_ref: data.source_ref ?? null },
    }], { actorUserId: context.userId });
    return { id: row.id };
  });

export const listProvenance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { entity_kind: string; entity_id?: string; limit?: number }) => ({
    entity_kind: String(i?.entity_kind ?? ""),
    entity_id: i?.entity_id ? String(i.entity_id) : null,
    limit: Math.min(Math.max(Number(i?.limit ?? 50), 1), 500),
  }))
  .handler(async ({ data, context }) => {
    let q = context.supabase.from("registry_provenance").select("*")
      .eq("entity_kind", data.entity_kind)
      .order("captured_at", { ascending: false })
      .limit(data.limit);
    if (data.entity_id) q = q.eq("entity_id", data.entity_id);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return { rows: rows ?? [] };
  });
