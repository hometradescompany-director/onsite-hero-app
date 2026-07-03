// Dynamic attributes. Any record can gain new characteristics (BAL rating,
// colour, VOC, roof pitch, warranty tier, etc.) without a schema change.
// Setting a key closes the previous open-window value and inserts a new one,
// giving free history for every attribute change.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { EntityAttributeRow, JsonValue } from "../types";

export const setAttribute = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    entity_kind: string;
    entity_id: string;
    key: string;
    value: JsonValue;
    unit?: string;
    data_type?: string;
    source?: string;
    confidence?: number;
  }) => d)
  .handler(async ({ data, context }) => {
    if (!data.key?.trim()) throw new Error("key required");
    const now = new Date().toISOString();
    // Close current open-window row (if any) for this key.
    await context.supabase.from("entity_attributes")
      .update({ effective_to: now } as never)
      .match({ entity_kind: data.entity_kind, entity_id: data.entity_id, key: data.key })
      .is("effective_to", null);
    const { data: row, error } = await context.supabase.from("entity_attributes").insert({
      entity_kind: data.entity_kind,
      entity_id: data.entity_id,
      key: data.key,
      value: data.value as never,
      unit: data.unit ?? null,
      data_type: data.data_type ?? "string",
      source: data.source ?? null,
      confidence: data.confidence ?? null,
      effective_from: now,
      created_by: context.userId,
    } as never).select("*").single();
    if (error) throw error;
    return row as EntityAttributeRow;
  });

export const listAttributes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { entity_kind: string; entity_id: string; includeHistory?: boolean }) => d)
  .handler(async ({ data, context }) => {
    let q = context.supabase.from("entity_attributes").select("*")
      .eq("entity_kind", data.entity_kind).eq("entity_id", data.entity_id);
    if (!data.includeHistory) q = q.is("effective_to", null);
    const { data: rows, error } = await q.order("key", { ascending: true });
    if (error) throw error;
    return (rows ?? []) as EntityAttributeRow[];
  });

export const findByAttribute = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { entity_kind?: string; key: string; value?: JsonValue; limit?: number }) => d)
  .handler(async ({ data, context }) => {
    let q = context.supabase.from("entity_attributes").select("*")
      .eq("key", data.key).is("effective_to", null);
    if (data.entity_kind) q = q.eq("entity_kind", data.entity_kind);
    if (data.value !== undefined) q = q.eq("value", data.value as never);
    const { data: rows, error } = await q.limit(Math.min(Math.max(data.limit ?? 200, 1), 1000));
    if (error) throw error;
    return (rows ?? []) as EntityAttributeRow[];
  });
