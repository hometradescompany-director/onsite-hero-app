// Cost Review — read-side server functions.
//
// All queries scope by RLS (is_staff) via requireSupabaseAuth. No writes.
// Prefer joining names in-code (small library) rather than adding new views.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type {
  CostChangeRow,
  CostWarning,
  DashboardPayload,
  DraftQuoteReviewItem,
  ImpactSummary,
} from "../types";

const KIND_TABLE: Record<string, { table: string; nameCol: string }> = {
  material: { table: "material_catalog", nameCol: "name" },
  labour_task: { table: "labour_tasks", nameCol: "name" },
  equipment: { table: "equipment", nameCol: "name" },
  assembly: { table: "assemblies", nameCol: "name" },
  quote_module: { table: "quote_modules", nameCol: "name" },
};

type SB = Awaited<ReturnType<typeof getSb>>;
async function getSb(ctx: { supabase: unknown }) {
  return ctx.supabase as {
    from: (t: string) => {
      select: (s: string, opts?: unknown) => {
        eq: (c: string, v: unknown) => unknown;
        in: (c: string, v: unknown[]) => unknown;
        gte: (c: string, v: unknown) => unknown;
        order: (c: string, o?: unknown) => unknown;
        limit: (n: number) => unknown;
        is: (c: string, v: unknown) => unknown;
      };
    };
  };
}

async function fetchNames(
  supabase: any,
  buckets: Map<string, Set<string>>,
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (const [kind, ids] of buckets.entries()) {
    const meta = KIND_TABLE[kind];
    if (!meta || ids.size === 0) continue;
    const { data } = await supabase.from(meta.table).select(`id, ${meta.nameCol}`).in("id", [...ids]);
    (data ?? []).forEach((r: any) => out.set(`${kind}:${r.id}`, r[meta.nameCol] ?? null));
  }
  return out;
}

async function fetchSupplierNames(supabase: any, ids: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (ids.length === 0) return out;
  const { data } = await supabase.from("suppliers").select("id, name").in("id", ids);
  (data ?? []).forEach((r: any) => out.set(r.id, r.name));
  return out;
}

export const listCostChanges = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { entity_kind?: string; entity_id?: string; since?: string; limit?: number } = {}) => d)
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    let q = sb.from("cost_history").select("*").order("effective_from", { ascending: false });
    if (data.entity_kind) q = q.eq("entity_kind", data.entity_kind);
    if (data.entity_id) q = q.eq("entity_id", data.entity_id);
    if (data.since) q = q.gte("effective_from", data.since);
    q = q.limit(Math.min(Math.max(data.limit ?? 100, 1), 500));
    const { data: rows, error } = await q;
    if (error) throw error;
    const history = (rows ?? []) as any[];

    // Compute previous by pairing sequential rows per (kind,id,type)
    const groups = new Map<string, any[]>();
    for (const r of history) {
      const k = `${r.entity_kind}:${r.entity_id}:${r.cost_type}`;
      (groups.get(k) ?? groups.set(k, []).get(k)!).push(r);
    }
    // For each row we need the previous cost — fetch broader window per group where needed.
    const prevByHistoryId = new Map<string, number | null>();
    for (const [, list] of groups) {
      list.sort((a, b) => (a.effective_from < b.effective_from ? 1 : -1));
      for (let i = 0; i < list.length; i++) {
        const older = list[i + 1];
        prevByHistoryId.set(list[i].id, older ? Number(older.amount) : null);
      }
      // If oldest in window may still have an older row, look one deeper.
      if (list.length > 0) {
        const oldest = list[list.length - 1];
        if (prevByHistoryId.get(oldest.id) === null) {
          const { data: older } = await sb
            .from("cost_history")
            .select("amount")
            .eq("entity_kind", oldest.entity_kind)
            .eq("entity_id", oldest.entity_id)
            .eq("cost_type", oldest.cost_type)
            .order("effective_from", { ascending: false })
            .limit(2);
          const prev = (older ?? [])[1];
          if (prev) prevByHistoryId.set(oldest.id, Number(prev.amount));
        }
      }
    }

    // Resolve names
    const nameBuckets = new Map<string, Set<string>>();
    const supplierIds = new Set<string>();
    for (const r of history) {
      if (!nameBuckets.has(r.entity_kind)) nameBuckets.set(r.entity_kind, new Set());
      nameBuckets.get(r.entity_kind)!.add(r.entity_id);
      if (r.supplier_id) supplierIds.add(r.supplier_id);
    }
    const [names, suppliers] = await Promise.all([
      fetchNames(sb, nameBuckets),
      fetchSupplierNames(sb, [...supplierIds]),
    ]);

    const out: CostChangeRow[] = history.map((r) => {
      const prev = prevByHistoryId.get(r.id) ?? null;
      const curr = Number(r.amount);
      const pct = prev && prev !== 0 ? ((curr - prev) / prev) * 100 : null;
      return {
        entity_kind: r.entity_kind,
        entity_id: r.entity_id,
        entity_name: names.get(`${r.entity_kind}:${r.entity_id}`) ?? null,
        cost_type: r.cost_type,
        previous_amount: prev,
        current_amount: curr,
        currency: r.currency,
        unit: r.unit,
        pct_change: pct,
        effective_from: r.effective_from,
        source: r.source,
        source_ref: r.source_ref,
        supplier_id: r.supplier_id,
        supplier_name: r.supplier_id ? suppliers.get(r.supplier_id) ?? null : null,
        changed_by: r.changed_by,
        history_id: r.id,
      };
    });
    return out;
  });

export const listCostWarnings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { staleDays?: number; limit?: number } = {}) => d)
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    const stale = data.staleDays ?? 180;
    const cutoff = new Date(Date.now() - stale * 86400_000).toISOString();
    const warnings: CostWarning[] = [];

    // Missing costs
    const { data: missingMats } = await sb
      .from("material_catalog")
      .select("id, name, unit_cost, is_active")
      .eq("is_active", true)
      .is("unit_cost", null)
      .limit(200);
    (missingMats ?? []).forEach((m: any) => {
      warnings.push({
        kind: "missing_cost",
        entity_kind: "material",
        entity_id: m.id,
        entity_name: m.name,
        severity: "warning",
        message: "Material has no unit cost recorded",
        detected_at: new Date().toISOString(),
      });
    });

    // Stale costs — active library rows with effective_from older than cutoff
    const { data: staleRows } = await sb
      .from("current_costs")
      .select("entity_kind, entity_id, cost_type, effective_from, supplier_id")
      .limit(500);
    const staleCandidates = (staleRows ?? []).filter((r: any) => r.effective_from < cutoff);
    const nameBuckets = new Map<string, Set<string>>();
    for (const r of staleCandidates) {
      if (!nameBuckets.has(r.entity_kind)) nameBuckets.set(r.entity_kind, new Set());
      nameBuckets.get(r.entity_kind)!.add(r.entity_id);
    }
    const names = await fetchNames(sb, nameBuckets);
    for (const r of staleCandidates) {
      const kind = r.entity_kind === "labour_task" ? "labour_rate_changed"
        : r.entity_kind === "equipment" ? "equipment_rate_changed"
        : r.supplier_id ? "supplier_price_changed"
        : "stale_cost";
      warnings.push({
        kind: "stale_cost",
        entity_kind: r.entity_kind,
        entity_id: r.entity_id,
        entity_name: names.get(`${r.entity_kind}:${r.entity_id}`) ?? null,
        severity: "info",
        message: `${r.cost_type} unchanged since ${r.effective_from.slice(0, 10)} (>${stale}d)`,
        detected_at: new Date().toISOString(),
        metadata: { kind_hint: kind, effective_from: r.effective_from },
      });
    }

    return warnings.slice(0, Math.min(data.limit ?? 300, 500));
  });

export const getEntityImpact = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { entity_kind: string; entity_id: string }) => d)
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;

    // Traverse dependency_map breadth-first up to quote level.
    const visited = new Set<string>();
    const queue: Array<{ kind: string; id: string }> = [{ kind: data.entity_kind, id: data.entity_id }];
    const assemblyIds = new Set<string>();
    const moduleIds = new Set<string>();
    const quoteIds = new Set<string>();

    while (queue.length) {
      const cur = queue.shift()!;
      const key = `${cur.kind}:${cur.id}`;
      if (visited.has(key)) continue;
      visited.add(key);
      const { data: edges } = await sb
        .from("dependency_map")
        .select("to_kind, to_id")
        .eq("from_kind", cur.kind)
        .eq("from_id", cur.id);
      for (const e of edges ?? []) {
        if (e.to_kind === "assembly") assemblyIds.add(e.to_id);
        else if (e.to_kind === "quote_module") moduleIds.add(e.to_id);
        else if (e.to_kind === "quote") quoteIds.add(e.to_id);
        queue.push({ kind: e.to_kind, id: e.to_id });
      }
    }

    const [asmRes, modRes, qRes] = await Promise.all([
      assemblyIds.size
        ? sb.from("assemblies").select("id, name").in("id", [...assemblyIds])
        : Promise.resolve({ data: [] }),
      moduleIds.size
        ? sb.from("quote_modules").select("id, name").in("id", [...moduleIds])
        : Promise.resolve({ data: [] }),
      quoteIds.size
        ? sb.from("quotes").select("id, number, title, total, status, accepted_at, customer_id").in("id", [...quoteIds])
        : Promise.resolve({ data: [] }),
    ]);

    const quotes = (qRes.data ?? []) as any[];
    const drafts = quotes.filter((q) => q.status === "draft");
    const accepted = quotes.filter((q) => q.status === "accepted");

    // Jobs from accepted quotes
    let jobs: any[] = [];
    if (accepted.length) {
      const { data: jobsData } = await sb
        .from("jobs")
        .select("id, title, status")
        .in("quote_id", accepted.map((q) => q.id));
      jobs = jobsData ?? [];
    }

    // Suppliers linked to this entity via recent cost history
    const { data: sups } = await sb
      .from("cost_history")
      .select("supplier_id")
      .eq("entity_kind", data.entity_kind)
      .eq("entity_id", data.entity_id);
    const supplierIds = [...new Set((sups ?? []).map((s: any) => s.supplier_id).filter(Boolean))] as string[];
    const supplierNames = await fetchSupplierNames(sb, supplierIds);

    const out: ImpactSummary = {
      entity_kind: data.entity_kind,
      entity_id: data.entity_id,
      assemblies: (asmRes.data ?? []).map((a: any) => ({ id: a.id, name: a.name })),
      quote_modules: (modRes.data ?? []).map((m: any) => ({ id: m.id, name: m.name })),
      draft_quotes: drafts.map((q) => ({ id: q.id, number: q.number, title: q.title, total: Number(q.total) })),
      accepted_quotes: accepted.map((q) => ({
        id: q.id, number: q.number, title: q.title, total: Number(q.total), accepted_at: q.accepted_at,
      })),
      jobs: jobs.map((j) => ({ id: j.id, title: j.title, status: j.status })),
      suppliers: supplierIds.map((id) => ({ id, name: supplierNames.get(id) ?? "—" })),
    };
    return out;
  });

export const listDraftQuotesNeedingReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { limit?: number } = {}) => d)
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    const { data: drafts } = await sb
      .from("quotes")
      .select("id, number, title, total, status")
      .eq("status", "draft")
      .order("updated_at", { ascending: false })
      .limit(Math.min(data.limit ?? 50, 200));
    const results: DraftQuoteReviewItem[] = [];
    for (const q of drafts ?? []) {
      const { data: lines } = await sb
        .from("quote_line_items")
        .select("id, quantity, unit_price, amount, assembly_id, source_library_kind, source_library_id, synced_at")
        .eq("quote_id", q.id);
      let staleLines = 0;
      let newTotal = 0;
      for (const li of lines ?? []) {
        let currentUnit = Number(li.unit_price);
        // Prefer explicit source_library reference; fall back to assembly default_price.
        if (li.source_library_kind && li.source_library_id) {
          const { data: cc } = await sb.from("current_costs").select("amount")
            .eq("entity_kind", li.source_library_kind).eq("entity_id", li.source_library_id).limit(1);
          if (cc?.[0]) currentUnit = Number(cc[0].amount);
        } else if (li.assembly_id) {
          const { data: a } = await sb.from("assemblies").select("default_price").eq("id", li.assembly_id).limit(1);
          if (a?.[0]?.default_price != null) currentUnit = Number(a[0].default_price);
        }
        const currentAmt = currentUnit * Number(li.quantity);
        if (Math.abs(currentAmt - Number(li.amount)) > 0.01) staleLines++;
        newTotal += currentAmt;
      }
      if (staleLines > 0) {
        results.push({
          quote_id: q.id, number: q.number, title: q.title, status: q.status,
          total: Number(q.total), stale_lines: staleLines,
          potential_new_total: Math.round(newTotal * 100) / 100,
          delta: Math.round((newTotal - Number(q.total)) * 100) / 100,
        });
      }
    }
    return results;
  });

export const getDashboard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { days?: number } = {}) => d)
  .handler(async ({ data, context }): Promise<DashboardPayload> => {
    const sb = context.supabase as any;
    const days = data.days ?? 30;
    const since = new Date(Date.now() - days * 86400_000).toISOString();

    // Reuse listCostChanges shape by inlining a light call.
    const { data: rows } = await sb.from("cost_history").select("*")
      .gte("effective_from", since).order("effective_from", { ascending: false }).limit(500);
    const groups = new Map<string, any[]>();
    for (const r of rows ?? []) {
      const k = `${r.entity_kind}:${r.entity_id}:${r.cost_type}`;
      (groups.get(k) ?? groups.set(k, []).get(k)!).push(r);
    }
    const changes: CostChangeRow[] = [];
    const nameBuckets = new Map<string, Set<string>>();
    const supplierIds = new Set<string>();
    for (const [, list] of groups) {
      list.sort((a, b) => (a.effective_from < b.effective_from ? 1 : -1));
      const cur = list[0];
      const prev = list[1];
      const prevAmt = prev ? Number(prev.amount) : null;
      const curAmt = Number(cur.amount);
      const pct = prevAmt && prevAmt !== 0 ? ((curAmt - prevAmt) / prevAmt) * 100 : null;
      if (!nameBuckets.has(cur.entity_kind)) nameBuckets.set(cur.entity_kind, new Set());
      nameBuckets.get(cur.entity_kind)!.add(cur.entity_id);
      if (cur.supplier_id) supplierIds.add(cur.supplier_id);
      changes.push({
        entity_kind: cur.entity_kind, entity_id: cur.entity_id, entity_name: null,
        cost_type: cur.cost_type, previous_amount: prevAmt, current_amount: curAmt,
        currency: cur.currency, unit: cur.unit, pct_change: pct,
        effective_from: cur.effective_from, source: cur.source, source_ref: cur.source_ref,
        supplier_id: cur.supplier_id, supplier_name: null,
        changed_by: cur.changed_by, history_id: cur.id,
      });
    }
    const [names, supplierNames] = await Promise.all([
      fetchNames(sb, nameBuckets),
      fetchSupplierNames(sb, [...supplierIds]),
    ]);
    changes.forEach((c) => {
      c.entity_name = names.get(`${c.entity_kind}:${c.entity_id}`) ?? null;
      c.supplier_name = c.supplier_id ? supplierNames.get(c.supplier_id) ?? null : null;
    });
    const withPct = changes.filter((c) => c.pct_change != null);
    const biggest_increases = [...withPct].sort((a, b) => (b.pct_change! - a.pct_change!)).slice(0, 5);
    const biggest_decreases = [...withPct].sort((a, b) => (a.pct_change! - b.pct_change!)).slice(0, 5);

    // Most affected assemblies: for each material/labour changed, count downstream assemblies.
    const asmCounts = new Map<string, number>();
    for (const c of changes) {
      const { data: edges } = await sb.from("dependency_map")
        .select("to_id").eq("from_kind", c.entity_kind).eq("from_id", c.entity_id).eq("to_kind", "assembly");
      for (const e of edges ?? []) asmCounts.set(e.to_id, (asmCounts.get(e.to_id) ?? 0) + 1);
    }
    const topAsmIds = [...asmCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id]) => id);
    const { data: asmRows } = topAsmIds.length
      ? await sb.from("assemblies").select("id, name").in("id", topAsmIds)
      : { data: [] };
    const most_affected_assemblies = (asmRows ?? []).map((a: any) => ({
      id: a.id, name: a.name, change_count: asmCounts.get(a.id) ?? 0,
    })).sort((a: any, b: any) => b.change_count - a.change_count);

    // Missing cost count
    const { count: missing } = await sb.from("material_catalog")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true).is("unit_cost", null);

    // Supplier volatility
    const supVol = new Map<string, number>();
    for (const c of changes) if (c.supplier_id) supVol.set(c.supplier_id, (supVol.get(c.supplier_id) ?? 0) + 1);
    const supplier_volatility = [...supVol.entries()]
      .sort((a, b) => b[1] - a[1]).slice(0, 5)
      .map(([id, n]) => ({ supplier_id: id, supplier_name: supplierNames.get(id) ?? "—", change_count: n }));

    // Draft quotes needing review — reuse simpler head count
    const { data: drafts } = await sb.from("quotes").select("id, number, title, updated_at")
      .eq("status", "draft").order("updated_at", { ascending: false }).limit(10);
    const draft_quotes_needing_review: DashboardPayload["draft_quotes_needing_review"] = [];
    for (const q of drafts ?? []) {
      const { count: staleCount } = await sb.from("quote_line_items")
        .select("id", { count: "exact", head: true })
        .eq("quote_id", q.id).is("synced_at", null);
      if ((staleCount ?? 0) > 0) {
        draft_quotes_needing_review.push({
          id: q.id, number: q.number, title: q.title, stale_lines: staleCount ?? 0,
        });
      }
    }

    return {
      biggest_increases, biggest_decreases, most_affected_assemblies,
      draft_quotes_needing_review, missing_cost_count: missing ?? 0, supplier_volatility,
    };
  });
