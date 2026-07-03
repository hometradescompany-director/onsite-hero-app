// Quote Modules Library — virtualized read of `quote_modules` with
// rollup counts of linked assemblies from `quote_module_items` and
// warranty tier names. Live-priced via current_costs.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface QuoteModuleRow {
  id: string;
  name: string;
  summary: string | null;
  category: string | null;
  default_price: number | null;
  current_cost: number | null;
  is_active: boolean;
  sync_status: string | null;
  warranty_tier_id: string | null;
  warranty_tier_name: string | null;
  version_number: number;
  updated_at: string;
  assemblies_count: number;
  items_count: number;
}

interface ListInput {
  limit?: number;
  offset?: number;
  q?: string;
  category?: string | null;
}

export const listQuoteModules = createServerFn({ method: "GET" })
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
      .from("quote_modules")
      .select(
        "id,name,summary,category,default_price,is_active,sync_status,warranty_tier_id,version_number,updated_at",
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

    const [costsRes, itemsRes, tiersRes] = await Promise.all([
      ids.length
        ? sb.from("current_costs").select("entity_id,amount")
            .eq("entity_kind", "quote_module").eq("cost_type", "default").in("entity_id", ids)
        : Promise.resolve({ data: [] }),
      ids.length
        ? sb.from("quote_module_items").select("quote_module_id,assembly_id,item_kind").in("quote_module_id", ids)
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

    const counts = new Map<string, { a: number; total: number }>();
    for (const id of ids) counts.set(id, { a: 0, total: 0 });
    for (const it of itemsRes.data ?? []) {
      const c = counts.get(it.quote_module_id);
      if (!c) continue;
      c.total++;
      if (it.assembly_id || it.item_kind === "assembly") c.a++;
    }

    const tierMap = new Map<string, string>();
    for (const t of tiersRes.data ?? []) tierMap.set(t.id, t.name);

    const modules: QuoteModuleRow[] = list.map((r) => {
      const c = counts.get(r.id) ?? { a: 0, total: 0 };
      return {
        id: r.id,
        name: r.name,
        summary: r.summary,
        category: r.category,
        default_price: r.default_price != null ? Number(r.default_price) : null,
        current_cost: costMap.get(r.id) ?? null,
        is_active: r.is_active,
        sync_status: r.sync_status,
        warranty_tier_id: r.warranty_tier_id,
        warranty_tier_name: r.warranty_tier_id ? tierMap.get(r.warranty_tier_id) ?? null : null,
        version_number: r.version_number,
        updated_at: r.updated_at,
        assemblies_count: c.a,
        items_count: c.total,
      };
    });

    return { modules };
  });

export const listQuoteModuleCategories = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await (context.supabase as any)
      .from("quote_modules")
      .select("category")
      .eq("is_active", true)
      .not("category", "is", null)
      .limit(2000);
    if (error) throw error;
    const set = new Set<string>();
    for (const r of data ?? []) if (r.category) set.add(r.category);
    return { categories: Array.from(set).sort() };
  });
