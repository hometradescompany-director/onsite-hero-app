// Property OS — cross-property asset overview.
// Reads `property_assets` + resolves address via `properties`, then counts
// linked jobs/quotes/photos/documents from `knowledge_graph_edges` for each
// visible asset (bounded batch — safe for hundreds of assets).
//
// Read-only. Per-asset CRUD lives on the property detail page.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type AssetHealth = "excellent" | "good" | "fair" | "poor" | "critical" | "unknown";

export interface PropertyOsAssetRow {
  id: string;
  property_id: string;
  property_address: string | null;
  name: string;
  category: string;
  subtype: string | null;
  condition: AssetHealth;
  health_score: number; // 0-100
  installed_at: string | null;
  warranty_until: string | null;
  warranty_status: "active" | "expiring" | "expired" | "unknown";
  last_service_at: string | null;
  linked_jobs: number;
  linked_quotes: number;
  linked_photos: number;
  linked_documents: number;
  recommendation: string | null;
}

const HEALTH_SCORE: Record<AssetHealth, number> = {
  excellent: 95, good: 80, fair: 60, poor: 35, critical: 15, unknown: 50,
};

function normaliseCondition(c: string | null): AssetHealth {
  const v = (c ?? "").toLowerCase();
  if (v === "excellent" || v === "good" || v === "fair" || v === "poor" || v === "critical") return v;
  return "unknown";
}

function warrantyStatus(until: string | null): PropertyOsAssetRow["warranty_status"] {
  if (!until) return "unknown";
  const d = new Date(until).getTime();
  if (Number.isNaN(d)) return "unknown";
  const now = Date.now();
  if (d < now) return "expired";
  if (d - now < 90 * 86400_000) return "expiring";
  return "active";
}

function buildRecommendation(a: {
  condition: AssetHealth; warranty_status: string; last_service_at: string | null;
}): string | null {
  if (a.condition === "critical") return "Inspect immediately — critical condition.";
  if (a.condition === "poor") return "Schedule remedial work — poor condition.";
  if (a.warranty_status === "expiring") return "Warranty expires within 90 days — plan inspection.";
  if (a.warranty_status === "expired" && a.condition !== "excellent") return "Warranty expired — recommend service.";
  if (a.last_service_at) {
    const days = (Date.now() - new Date(a.last_service_at).getTime()) / 86400_000;
    if (days > 365) return "Not serviced in over a year — due for check-up.";
  }
  return null;
}

export const listPropertyOsAssets = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { q?: string; category?: string; limit?: number } | undefined) => ({
    q: d?.q?.trim() ?? "",
    category: d?.category ?? null,
    limit: Math.min(Math.max(d?.limit ?? 500, 1), 2000),
  }))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;

    let q = sb.from("property_assets")
      .select("id,property_id,name,category,subtype,condition,installed_at,warranty_until,last_service_at,updated_at")
      .order("updated_at", { ascending: false })
      .limit(data.limit);

    if (data.q) q = q.ilike("name", `%${data.q}%`);
    if (data.category) q = q.eq("category", data.category);

    const { data: rows, error } = await q;
    if (error) throw error;

    const assets = (rows ?? []) as any[];
    const propertyIds = Array.from(new Set(assets.map((a) => a.property_id))).filter(Boolean);
    const assetIds = assets.map((a) => a.id);

    // Resolve property addresses
    const addr = new Map<string, string>();
    if (propertyIds.length) {
      const { data: props } = await sb.from("properties")
        .select("id,address_line1,suburb,state,postcode").in("id", propertyIds);
      for (const p of props ?? []) {
        addr.set(p.id, [p.address_line1, p.suburb, [p.state, p.postcode].filter(Boolean).join(" ")]
          .filter(Boolean).join(", "));
      }
    }

    // Count linked entities via knowledge_graph_edges (from asset outward).
    const linkCounts = new Map<string, { jobs: number; quotes: number; photos: number; documents: number }>();
    for (const id of assetIds) linkCounts.set(id, { jobs: 0, quotes: 0, photos: 0, documents: 0 });
    if (assetIds.length) {
      // Edges where the asset is either from or to; whole-graph view is symmetric enough for counts.
      const { data: edges } = await sb.from("knowledge_graph_edges")
        .select("from_kind,from_id,to_kind,to_id")
        .or(
          `and(from_kind.eq.property_asset,from_id.in.(${assetIds.join(",")})),` +
          `and(to_kind.eq.property_asset,to_id.in.(${assetIds.join(",")}))`,
        );
      for (const e of edges ?? []) {
        const isFrom = e.from_kind === "property_asset";
        const assetId = isFrom ? e.from_id : e.to_id;
        const otherKind = isFrom ? e.to_kind : e.from_kind;
        const bucket = linkCounts.get(assetId);
        if (!bucket) continue;
        if (otherKind === "job") bucket.jobs++;
        else if (otherKind === "quote") bucket.quotes++;
        else if (otherKind === "photo") bucket.photos++;
        else if (otherKind === "document") bucket.documents++;
      }
    }

    const out: PropertyOsAssetRow[] = assets.map((a) => {
      const condition = normaliseCondition(a.condition);
      const wStatus = warrantyStatus(a.warranty_until);
      const rec = buildRecommendation({ condition, warranty_status: wStatus, last_service_at: a.last_service_at });
      const c = linkCounts.get(a.id) ?? { jobs: 0, quotes: 0, photos: 0, documents: 0 };
      return {
        id: a.id,
        property_id: a.property_id,
        property_address: addr.get(a.property_id) ?? null,
        name: a.name,
        category: a.category,
        subtype: a.subtype,
        condition,
        health_score: HEALTH_SCORE[condition],
        installed_at: a.installed_at,
        warranty_until: a.warranty_until,
        warranty_status: wStatus,
        last_service_at: a.last_service_at,
        linked_jobs: c.jobs,
        linked_quotes: c.quotes,
        linked_photos: c.photos,
        linked_documents: c.documents,
        recommendation: rec,
      };
    });

    return { assets: out };
  });

export const listPropertyOsCategories = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await (context.supabase as any).from("property_assets")
      .select("category").not("category", "is", null).limit(2000);
    const set = new Set<string>();
    for (const r of data ?? []) if (r.category) set.add(r.category);
    return { categories: Array.from(set).sort() };
  });
