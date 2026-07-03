// Assemblies Library — virtualized read of `assemblies` joined with
// `current_costs` for live pricing, plus rollup counts from `assembly_items`,
// `dependency_map` (SOP + safety), and `warranty_tiers`.
// Read-only surface — edits/create live in existing library flows.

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
  warranty_tier_name: string | null;
  version_number: number;
  updated_at: string;
  materials_count: number;
  labour_count: number;
  equipment_count: number;
  sop_count: number;
  safety_count: number;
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
    const sb = context.supabase as any;
    let q = sb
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
    const list = (rows ?? []) as any[];
    const ids = list.map((r) => r.id);

    // Parallel rollups
    const [costsRes, itemsRes, depRes, tiersRes] = await Promise.all([
      ids.length
        ? sb.from("current_costs").select("entity_id,amount")
            .eq("entity_kind", "assembly").eq("cost_type", "default").in("entity_id", ids)
        : Promise.resolve({ data: [] }),
      ids.length
        ? sb.from("assembly_items").select("assembly_id,item_kind").in("assembly_id", ids)
        : Promise.resolve({ data: [] }),
      ids.length
        ? sb.from("dependency_map").select("from_id,to_kind")
            .eq("from_kind", "assembly").in("from_id", ids).in("to_kind", ["sop", "safety_note"])
        : Promise.resolve({ data: [] }),
      Promise.resolve(null).then(async () => {
        const tierIds = Array.from(new Set(list.map((r) => r.warranty_tier_id).filter(Boolean)));
        if (!tierIds.length) return { data: [] };
        return sb.from("warranty_tiers").select("id,name").in("id", tierIds);
      }),
    ]);

    const costMap = new Map<string, number>();
    for (const c of costsRes.data ?? []) {
      if (c.entity_id && c.amount != null) costMap.set(c.entity_id, Number(c.amount));
    }

    const counts = new Map<string, { m: number; l: number; e: number; s: number; sf: number }>();
    for (const id of ids) counts.set(id, { m: 0, l: 0, e: 0, s: 0, sf: 0 });
    for (const it of itemsRes.data ?? []) {
      const c = counts.get(it.assembly_id);
      if (!c) continue;
      if (it.item_kind === "material") c.m++;
      else if (it.item_kind === "labour_task") c.l++;
      else if (it.item_kind === "equipment") c.e++;
    }
    for (const d of depRes.data ?? []) {
      const c = counts.get(d.from_id);
      if (!c) continue;
      if (d.to_kind === "sop") c.s++;
      else if (d.to_kind === "safety_note") c.sf++;
    }

    const tierMap = new Map<string, string>();
    for (const t of tiersRes.data ?? []) tierMap.set(t.id, t.name);

    const assemblies: AssemblyRow[] = list.map((r) => {
      const c = counts.get(r.id) ?? { m: 0, l: 0, e: 0, s: 0, sf: 0 };
      return {
        id: r.id,
        name: r.name,
        description: r.description,
        category: r.category,
        default_price: r.default_price != null ? Number(r.default_price) : null,
        current_cost: costMap.get(r.id) ?? null,
        is_active: r.is_active,
        sync_status: r.sync_status,
        warranty_tier_id: r.warranty_tier_id,
        warranty_tier_name: r.warranty_tier_id ? tierMap.get(r.warranty_tier_id) ?? null : null,
        version_number: r.version_number,
        updated_at: r.updated_at,
        materials_count: c.m,
        labour_count: c.l,
        equipment_count: c.e,
        sop_count: c.s,
        safety_count: c.sf,
      };
    });

    return { assemblies };
  });

export const listAssemblyCategories = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await (context.supabase as any)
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
