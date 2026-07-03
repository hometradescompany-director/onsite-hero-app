// Universal relationship API. Any module wanting to link two records
// (material → supplier, asset → property, job → assembly, etc.) calls
// through here rather than adding a bespoke join table.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { EntityRelationshipRow, KnowledgeGraphEdge, JsonObject } from "../types";

// DOCTRINE rule #4: entity_relationships only stores real UUIDs from
// canonical tables. Reject slugs/mock ids with a clear error rather than
// letting Postgres return a cryptic "invalid input syntax for type uuid".
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const assertUuid = (label: string, v: string) => {
  if (!UUID_RE.test(v)) {
    throw new Error(
      `${label} must be a canonical database UUID (got "${v.slice(0, 12)}…"). ` +
      `Import the legacy record first — see DOCTRINE §Source-of-truth rule #4.`,
    );
  }
};

export const linkEntities = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    from_kind: string;
    from_id: string;
    to_kind: string;
    to_id: string;
    relation: string;
    strength?: number;
    metadata?: JsonObject;
  }) => d)
  .handler(async ({ data, context }) => {
    if (!data.from_kind || !data.to_kind || !data.relation) throw new Error("kind + relation required");
    assertUuid("from_id", data.from_id);
    assertUuid("to_id", data.to_id);
    const { data: row, error } = await context.supabase
      .from("entity_relationships")
      .upsert({
        from_kind: data.from_kind,
        from_id: data.from_id,
        to_kind: data.to_kind,
        to_id: data.to_id,
        relation: data.relation,
        strength: data.strength ?? null,
        metadata: (data.metadata ?? {}) as never,
        created_by: context.userId,
      } as never, { onConflict: "from_kind,from_id,to_kind,to_id,relation" })
      .select("*")
      .single();
    if (error) throw error;
    return row as EntityRelationshipRow;
  });

export const unlinkEntities = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("entity_relationships").delete().eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });

export const listRelated = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    kind: string;
    id: string;
    direction?: "outgoing" | "incoming" | "both";
    relation?: string;
    to_kind?: string;
    limit?: number;
  }) => d)
  .handler(async ({ data, context }) => {
    const limit = Math.min(Math.max(data.limit ?? 200, 1), 1000);
    const dir = data.direction ?? "both";
    const rows: KnowledgeGraphEdge[] = [];
    if (dir !== "incoming") {
      let q = context.supabase.from("knowledge_graph_edges").select("*")
        .eq("from_kind", data.kind).eq("from_id", data.id).limit(limit);
      if (data.relation) q = q.eq("relation", data.relation);
      if (data.to_kind) q = q.eq("to_kind", data.to_kind);
      const { data: out, error } = await q;
      if (error) throw error;
      rows.push(...((out ?? []) as KnowledgeGraphEdge[]));
    }
    if (dir !== "outgoing") {
      let q = context.supabase.from("knowledge_graph_edges").select("*")
        .eq("to_kind", data.kind).eq("to_id", data.id).limit(limit);
      if (data.relation) q = q.eq("relation", data.relation);
      if (data.to_kind) q = q.eq("from_kind", data.to_kind);
      const { data: inc, error } = await q;
      if (error) throw error;
      rows.push(...((inc ?? []) as KnowledgeGraphEdge[]));
    }
    return rows;
  });

export const listDependents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { kind: string; id: string; limit?: number }) => d)
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("dependency_map")
      .select("*")
      .eq("from_kind", data.kind)
      .eq("from_id", data.id)
      .limit(Math.min(Math.max(data.limit ?? 500, 1), 2000));
    if (error) throw error;
    return (rows ?? []) as { from_kind: string; from_id: string; to_kind: string; to_id: string; relation: string }[];
  });
