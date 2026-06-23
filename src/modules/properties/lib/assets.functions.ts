// Property assets — what physically exists at a property.
// Roof, gutters, solar, HWS, switchboard, deck, fence, etc.
// Not a separate module: a property extension.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { PropertyAssetRow, PropertyAssetCategory } from "../types";

export const listPropertyAssets = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { property_id: string }) => d)
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("property_assets")
      .select("*")
      .eq("property_id", data.property_id)
      .order("category", { ascending: true })
      .order("created_at", { ascending: true });
    if (error) throw error;
    return (rows ?? []) as PropertyAssetRow[];
  });

export const createPropertyAsset = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    property_id: string;
    category: PropertyAssetCategory;
    name: string;
    subtype?: string | null;
    brand?: string | null;
    model?: string | null;
    serial?: string | null;
    installed_at?: string | null;
    warranty_until?: string | null;
    last_inspection_at?: string | null;
    last_service_at?: string | null;
    condition?: string | null;
    notes?: string | null;
    attributes?: Record<string, unknown>;
  }) => d)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (!data.property_id) throw new Error("property_id required");
    if (!data.name?.trim()) throw new Error("name required");
    const { data: row, error } = await supabase.from("property_assets").insert({
      property_id: data.property_id,
      category: data.category,
      name: data.name.trim(),
      subtype: data.subtype ?? null,
      brand: data.brand ?? null,
      model: data.model ?? null,
      serial: data.serial ?? null,
      installed_at: data.installed_at ?? null,
      warranty_until: data.warranty_until ?? null,
      last_inspection_at: data.last_inspection_at ?? null,
      last_service_at: data.last_service_at ?? null,
      condition: data.condition ?? null,
      notes: data.notes ?? null,
      attributes: (data.attributes ?? {}) as any,
    }).select("*").single();
    if (error) throw error;
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.from("system_events").insert({
        name: "property.asset_added", pillar: "operations",
        cell_kind: "property", cell_id: data.property_id,
        payload: { asset_id: row.id, category: data.category, name: row.name },
        actor_user_id: userId,
      });
    } catch { /* best-effort */ }
    return row as PropertyAssetRow;
  });


export const updatePropertyAsset = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; patch: Partial<PropertyAssetRow> }) => d)
  .handler(async ({ data, context }) => {
    const { id, patch } = data;
    const allowed: (keyof PropertyAssetRow)[] = [
      "category","name","subtype","brand","model","serial",
      "installed_at","warranty_until","last_inspection_at","last_service_at",
      "condition","notes","attributes","photos",
    ];
    const clean: Record<string, unknown> = {};
    for (const k of allowed) if (k in patch) clean[k] = (patch as any)[k];
    const { data: row, error } = await context.supabase
      .from("property_assets").update(clean as any).eq("id", id).select("*").single();
    if (error) throw error;
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.from("system_events").insert({
        name: "property.asset_updated", pillar: "operations",
        cell_kind: "property", cell_id: row.property_id,
        payload: { asset_id: row.id, fields: Object.keys(clean) },
        actor_user_id: context.userId,
      });
    } catch { /* best-effort */ }
    return row as PropertyAssetRow;
  });

export const deletePropertyAsset = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("property_assets").delete().eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });
