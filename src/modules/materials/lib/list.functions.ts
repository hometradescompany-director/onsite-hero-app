// Materials Library — virtualized read of `material_catalog` joined with
// `current_costs` for live pricing. Uses the HTC Hub design system + the
// reusable VirtualCardList primitive. Read-only for now (safe first pass);
// CRUD/edit is handled by existing library/document-intake surfaces.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface MaterialRow {
  id: string;
  name: string;
  category: string | null;
  unit: string | null;
  supplier: string | null;
  unit_cost: number | null;
  current_cost: number | null;
  updated_at: string;
  purchase_count: number;
  is_active: boolean;
  sync_status: string | null;
}

interface ListInput {
  limit?: number;
  offset?: number;
  q?: string;
  category?: string | null;
}

export const listMaterials = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: ListInput | undefined) => ({
    limit: Math.min(Math.max(input?.limit ?? 500, 1), 2000),
    offset: Math.max(input?.offset ?? 0, 0),
    q: input?.q?.trim() ?? "",
    category: input?.category ?? null,
  }))
  .handler(async ({ data, context }) => {
    let q = context.supabase
      .from("material_catalog")
      .select(
        "id,name,category,default_unit,last_supplier,unit_cost,updated_at,purchase_count,is_active,sync_status",
      )
      .eq("is_active", true)
      .order("name", { ascending: true })
      .range(data.offset, data.offset + data.limit - 1);

    if (data.q) q = q.ilike("name", `%${data.q}%`);
    if (data.category) q = q.eq("category", data.category);

    const { data: rows, error } = await q;
    if (error) throw error;

    const ids = (rows ?? []).map((r) => r.id);
    let costMap = new Map<string, number>();
    if (ids.length) {
      const { data: costs } = await context.supabase
        .from("current_costs")
        .select("entity_id,amount")
        .eq("entity_kind", "material")
        .eq("cost_type", "unit")
        .in("entity_id", ids);
      for (const c of costs ?? []) {
        if (c.entity_id && c.amount != null) costMap.set(c.entity_id, Number(c.amount));
      }
    }

    const materials: MaterialRow[] = (rows ?? []).map((r) => ({
      id: r.id,
      name: r.name,
      category: r.category,
      unit: r.default_unit,
      supplier: r.last_supplier,
      unit_cost: r.unit_cost != null ? Number(r.unit_cost) : null,
      current_cost: costMap.get(r.id) ?? null,
      updated_at: r.updated_at,
      purchase_count: r.purchase_count,
      is_active: r.is_active,
      sync_status: r.sync_status,
    }));

    return { materials };
  });

export const listMaterialCategories = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("material_catalog")
      .select("category")
      .eq("is_active", true)
      .not("category", "is", null)
      .limit(2000);
    if (error) throw error;
    const set = new Set<string>();
    for (const r of data ?? []) if (r.category) set.add(r.category);
    return { categories: Array.from(set).sort() };
  });
