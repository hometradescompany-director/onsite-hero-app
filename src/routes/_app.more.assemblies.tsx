// Assemblies Library — premium visual + virtualized.
// Live-priced from current_costs; falls back to assemblies.default_price.
// Read-only surface; edits happen in existing library / cost-review flows.

import { pageHead } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageHeader } from "@/components/PageHeader";
import {
  listAssemblies,
  listAssemblyCategories,
  type AssemblyRow,
} from "@/modules/assemblies";
import {
  MetricCard,
  ModuleCard,
  StatusPill,
  StickyActionBar,
  SearchBar,
  FilterBar,
} from "@/components/htc-ui";
import { VirtualCardList } from "@/components/virtual";
import { Layers, AlertCircle, ShieldCheck, TrendingUp } from "lucide-react";

export const Route = createFileRoute("/_app/more/assemblies")({
  head: () => pageHead("Assemblies", "Reusable assemblies of materials and labour used to price work in Atlas."), component: AssembliesPage });

function fmt(n: number | null | undefined): string {
  if (n == null) return "—";
  try {
    return new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD" }).format(n);
  } catch {
    return `$${n.toFixed(2)}`;
  }
}

function AssembliesPage() {
  const fetchList = useServerFn(listAssemblies);
  const fetchCats = useServerFn(listAssemblyCategories);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("__all");

  const { data: catData } = useQuery({
    queryKey: ["assembly-categories"],
    queryFn: () => fetchCats(),
    staleTime: 5 * 60_000,
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ["assemblies", q, cat],
    queryFn: () => fetchList({ data: { q, category: cat === "__all" ? null : cat, limit: 1000 } }),
    staleTime: 30_000,
  });

  const items = data?.assemblies ?? [];
  const stats = useMemo(() => {
    const total = items.length;
    const missing = items.filter((a) => a.current_cost == null && a.default_price == null).length;
    const warrantied = items.filter((a) => a.warranty_tier_id).length;
    return { total, missing, warrantied };
  }, [items]);

  const filterOptions = useMemo(() => {
    const base: { value: string; label: string; count?: number }[] = [
      { value: "__all", label: "All", count: items.length },
    ];
    for (const c of catData?.categories ?? []) base.push({ value: c, label: c });
    return base;
  }, [catData, items.length]);

  return (
    <div className="pb-16">
      <PageHeader
        title="Assemblies"
        subtitle="Library · SOP-backed build blocks · live-priced"
        back="/more"
      />
      <div className="px-4 pt-4 space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <MetricCard label="Assemblies" value={stats.total} icon={<Layers className="h-4 w-4" />} tone="info" />
          <MetricCard
            label="Missing cost"
            value={stats.missing}
            icon={<AlertCircle className="h-4 w-4" />}
            tone={stats.missing ? "warning" : "success"}
          />
          <MetricCard
            label="Warrantied"
            value={stats.warrantied}
            icon={<ShieldCheck className="h-4 w-4" />}
            tone="default"
          />
        </div>

        <StickyActionBar>
          <div className="space-y-2">
            <SearchBar value={q} onChange={setQ} placeholder="Search assemblies…" />
            <FilterBar options={filterOptions} value={cat} onChange={setCat} />
          </div>
        </StickyActionBar>

        <VirtualCardList<AssemblyRow>
          items={items}
          getKey={(a) => a.id}
          estimateSize={148}
          height="65vh"
          loading={isLoading}
          error={error}
          emptyTitle="No assemblies match"
          emptyDescription="Try clearing the search or category filter."
          renderItem={(a) => <AssemblyCard a={a} />}
        />
      </div>
    </div>
  );
}

function AssemblyCard({ a }: { a: AssemblyRow }) {
  const price = a.current_cost ?? a.default_price;
  const stale = a.current_cost == null && a.default_price != null;
  const missing = price == null;
  const missingSop = a.sop_count === 0;
  const missingSafety = a.safety_count === 0;
  const missingWarranty = !a.warranty_tier_id;
  const anyWarning = missing || missingSop || missingSafety || missingWarranty;
  return (
    <ModuleCard
      title={a.name}
      subtitle={[a.category, `v${a.version_number}`].filter(Boolean).join(" · ") || undefined}
      warning={anyWarning}
      meta={
        <div className="text-right">
          <p className="text-base font-bold tabular-nums">{fmt(price)}</p>
          <p className="text-[10px] text-muted-foreground">default</p>
        </div>
      }
    >
      {a.description && (
        <p className="text-xs text-muted-foreground line-clamp-2 mb-2">{a.description}</p>
      )}
      <div className="flex items-center gap-2 flex-wrap">
        <StatusPill tone="muted">{a.materials_count} materials</StatusPill>
        <StatusPill tone="muted">{a.labour_count} labour</StatusPill>
        {a.equipment_count > 0 && <StatusPill tone="muted">{a.equipment_count} equip</StatusPill>}
        <StatusPill tone={missingSop ? "warning" : "default"}>{a.sop_count} SOP</StatusPill>
        <StatusPill tone={missingSafety ? "warning" : "default"}>{a.safety_count} safety</StatusPill>
        {a.warranty_tier_name ? (
          <StatusPill tone="info">
            <ShieldCheck className="h-3 w-3" />
            {a.warranty_tier_name}
          </StatusPill>
        ) : (
          <StatusPill tone="warning">No warranty</StatusPill>
        )}
        {missing && <StatusPill tone="danger">Missing cost</StatusPill>}
        {stale && <StatusPill tone="warning">Legacy price</StatusPill>}
        {a.current_cost != null && (
          <StatusPill tone="success">
            <TrendingUp className="h-3 w-3" />
            Live
          </StatusPill>
        )}
        {a.sync_status && a.sync_status !== "synced" && (
          <StatusPill tone="info">{a.sync_status}</StatusPill>
        )}
      </div>
    </ModuleCard>
  );
}
// TODO(ai): expose this card via CommandPalette action "Show assembly impact".
