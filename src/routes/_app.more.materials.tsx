// Materials Library — premium visual + virtualized (thousands of rows).
// Live-priced from current_costs; falls back to material_catalog.unit_cost.

import { pageHead } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageHeader } from "@/components/PageHeader";
import { listMaterials, listMaterialCategories, type MaterialRow } from "@/modules/materials";
import {
  MetricCard, ModuleCard, StatusPill, StickyActionBar, SearchBar, FilterBar,
} from "@/components/htc-ui";
import { VirtualCardList } from "@/components/virtual";
import { Package, TrendingUp, AlertCircle, Building2 } from "lucide-react";

export const Route = createFileRoute("/_app/more/materials")({
  head: () => pageHead("Materials", "Material catalogue with units, suppliers and current costs."), component: MaterialsPage });

function fmt(n: number | null | undefined): string {
  if (n == null) return "—";
  try { return new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD" }).format(n); }
  catch { return `$${n.toFixed(2)}`; }
}

function MaterialsPage() {
  const fetchMats = useServerFn(listMaterials);
  const fetchCats = useServerFn(listMaterialCategories);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("__all");

  const { data: catData } = useQuery({
    queryKey: ["material-categories"], queryFn: () => fetchCats(), staleTime: 5 * 60_000,
  });
  const { data, isLoading, error } = useQuery({
    queryKey: ["materials", q, cat],
    queryFn: () => fetchMats({ data: { q, category: cat === "__all" ? null : cat, limit: 1000 } }),
    staleTime: 30_000,
  });

  const materials = data?.materials ?? [];
  const stats = useMemo(() => {
    const total = materials.length;
    const missingCost = materials.filter((m) => m.current_cost == null && m.unit_cost == null).length;
    const withSupplier = materials.filter((m) => m.supplier).length;
    return { total, missingCost, withSupplier };
  }, [materials]);

  const filterOptions = useMemo(() => {
    const base: { value: string; label: string; count?: number }[] = [
      { value: "__all", label: "All", count: materials.length },
    ];
    for (const c of catData?.categories ?? []) base.push({ value: c, label: c });
    return base;
  }, [catData, materials.length]);

  return (
    <div className="pb-16">
      <PageHeader title="Materials" subtitle="Library · live-priced from cost_history" back="/more" />
      <div className="px-4 pt-4 space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <MetricCard label="Materials" value={stats.total} icon={<Package className="h-4 w-4" />} tone="info" />
          <MetricCard label="Missing cost" value={stats.missingCost} icon={<AlertCircle className="h-4 w-4" />} tone={stats.missingCost ? "warning" : "success"} />
          <MetricCard label="w/ Supplier" value={stats.withSupplier} icon={<Building2 className="h-4 w-4" />} tone="default" />
        </div>

        <StickyActionBar>
          <div className="space-y-2">
            <SearchBar value={q} onChange={setQ} placeholder="Search materials…" />
            <FilterBar options={filterOptions} value={cat} onChange={setCat} />
          </div>
        </StickyActionBar>

        <VirtualCardList<MaterialRow>
          items={materials}
          getKey={(m) => m.id}
          estimateSize={104}
          height="65vh"
          loading={isLoading}
          error={error}
          emptyTitle="No materials match"
          emptyDescription="Try clearing the search or category filter."
          renderItem={(m) => <MaterialCard m={m} />}
        />
      </div>
    </div>
  );
}

function MaterialCard({ m }: { m: MaterialRow }) {
  const price = m.current_cost ?? m.unit_cost;
  const stale = m.current_cost == null && m.unit_cost != null;
  const missing = price == null;
  return (
    <ModuleCard
      title={m.name}
      subtitle={[m.category, m.unit && `per ${m.unit}`].filter(Boolean).join(" · ") || undefined}
      warning={missing}
      meta={
        <div className="text-right">
          <p className="text-base font-bold tabular-nums">{fmt(price)}</p>
          {m.unit && <p className="text-[10px] text-muted-foreground">/ {m.unit}</p>}
        </div>
      }
    >
      <div className="flex items-center gap-2 flex-wrap">
        {m.supplier && (
          <StatusPill tone="default"><Building2 className="h-3 w-3" />{m.supplier}</StatusPill>
        )}
        {missing && <StatusPill tone="danger">Missing cost</StatusPill>}
        {stale && <StatusPill tone="warning">Legacy price</StatusPill>}
        {m.current_cost != null && <StatusPill tone="success"><TrendingUp className="h-3 w-3" />Live</StatusPill>}
        {m.purchase_count > 0 && <StatusPill tone="muted">{m.purchase_count} orders</StatusPill>}
        {m.sync_status && m.sync_status !== "synced" && <StatusPill tone="info">{m.sync_status}</StatusPill>}
      </div>
    </ModuleCard>
  );
}
