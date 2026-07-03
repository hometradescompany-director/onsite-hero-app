// Assemblies Library — virtualized read of `assemblies` joined with
// `current_costs` for live pricing. Read-only for now (aligned with materials).
// Downstream edits live in the existing library / cost-review flows.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface AssemblyRow {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  default_price: number | null;
  current_cost: number | null;
  is_active: boolean;
  sync_status: string | null;
  warranty_tier_id: string | null;
  version_number: number;
  updated_at: string;
}

interface ListInput {
  limit?: number;
  offset?: number;
  q?: string;
  category?: string | null;
}

export const listAssemblies = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: ListInput | undefined) => ({
    limit: Math.min(Math.max(input?.limit ?? 500, 1), 2000),
    offset: Math.max(input?.offset ?? 0, 0),
    q: input?.q?.trim() ?? "",
    category: input?.category ?? null,
  }))
  .handler(async ({ data, context }) => {
    let q = context.supabase
      .from("assemblies")
      .select(
        "id,name,description,category,default_price,is_active,sync_status,warranty_tier_id,version_number,updated_at",
      )
      .eq("is_active", true)
      .order("name", { ascending: true })
      .range(data.offset, data.offset + data.limit - 1);

    if (data.q) q = q.ilike("name", `%${data.q}%`);
    if (data.category) q = q.eq("category", data.category);

    const { data: rows, error } = await q;
    if (error) throw error;

    const ids = (rows ?? []).map((r) => r.id);
    const costMap = new Map<string, number>();
    if (ids.length) {
      const { data: costs } = await context.supabase
        .from("current_costs")
        .select("entity_id,amount")
        .eq("entity_kind", "assembly")
        .eq("cost_type", "default")
        .in("entity_id", ids);
      for (const c of costs ?? []) {
        if (c.entity_id && c.amount != null) costMap.set(c.entity_id, Number(c.amount));
      }
    }

    const assemblies: AssemblyRow[] = (rows ?? []).map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      category: r.category,
      default_price: r.default_price != null ? Number(r.default_price) : null,
      current_cost: costMap.get(r.id) ?? null,
      is_active: r.is_active,
      sync_status: r.sync_status,
      warranty_tier_id: r.warranty_tier_id,
      version_number: r.version_number,
      updated_at: r.updated_at,
    }));

    return { assemblies };
  });

export const listAssemblyCategories = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("assemblies")
      .select("category")
      .eq("is_active", true)
      .not("category", "is", null)
      .limit(2000);
    if (error) throw error;
    const set = new Set<string>();
    for (const r of data ?? []) if (r.category) set.add(r.category);
    return { categories: Array.from(set).sort() };
  });
