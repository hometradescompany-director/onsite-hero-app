// Quote Modules Library — premium visual + virtualized.
// Reusable priced bundles that compose into full quotes.
// Read-only browse surface; composition/edit lives in existing quote builder.

import { pageHead } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageHeader } from "@/components/PageHeader";
import {
  listQuoteModules,
  listQuoteModuleCategories,
  type QuoteModuleRow,
} from "@/modules/quote-modules";
import {
  MetricCard,
  ModuleCard,
  StatusPill,
  StickyActionBar,
  SearchBar,
  FilterBar,
} from "@/components/htc-ui";
import { VirtualCardList } from "@/components/virtual";
import { Package, AlertCircle, ShieldCheck, TrendingUp } from "lucide-react";

export const Route = createFileRoute("/_app/more/quote-modules")({
  head: () => pageHead("Quote modules", "Priced building blocks that are combined into quotes."), component: QuoteModulesPage });

function fmt(n: number | null | undefined): string {
  if (n == null) return "—";
  try {
    return new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD" }).format(n);
  } catch {
    return `$${n.toFixed(2)}`;
  }
}

function QuoteModulesPage() {
  const fetchList = useServerFn(listQuoteModules);
  const fetchCats = useServerFn(listQuoteModuleCategories);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("__all");

  const { data: catData } = useQuery({
    queryKey: ["quote-module-categories"],
    queryFn: () => fetchCats(),
    staleTime: 5 * 60_000,
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ["quote-modules", q, cat],
    queryFn: () => fetchList({ data: { q, category: cat === "__all" ? null : cat, limit: 1000 } }),
    staleTime: 30_000,
  });

  const items = data?.modules ?? [];
  const stats = useMemo(() => {
    const total = items.length;
    const missing = items.filter((m) => m.current_cost == null && m.default_price == null).length;
    const warrantied = items.filter((m) => m.warranty_tier_id).length;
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
        title="Quote Modules"
        subtitle="Library · reusable priced bundles · live-priced"
        back="/more"
      />
      <div className="px-4 pt-4 space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <MetricCard label="Modules" value={stats.total} icon={<Package className="h-4 w-4" />} tone="info" />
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
            <SearchBar value={q} onChange={setQ} placeholder="Search quote modules…" />
            <FilterBar options={filterOptions} value={cat} onChange={setCat} />
          </div>
        </StickyActionBar>

        <VirtualCardList<QuoteModuleRow>
          items={items}
          getKey={(m) => m.id}
          estimateSize={156}
          height="65vh"
          loading={isLoading}
          error={error}
          emptyTitle="No quote modules match"
          emptyDescription="Try clearing the search or category filter."
          renderItem={(m) => <ModuleRowCard m={m} />}
        />
      </div>
    </div>
  );
}

function ModuleRowCard({ m }: { m: QuoteModuleRow }) {
  const price = m.current_cost ?? m.default_price;
  const stale = m.current_cost == null && m.default_price != null;
  const missing = price == null;
  const missingDesc = !m.summary || m.summary.trim().length === 0;
  const noAssemblies = m.assemblies_count === 0;
  const missingWarranty = !m.warranty_tier_id;
  const anyWarning = missing || missingDesc || noAssemblies || missingWarranty || !m.is_active;
  return (
    <ModuleCard
      title={m.name}
      subtitle={[m.category, `v${m.version_number}`].filter(Boolean).join(" · ") || undefined}
      warning={anyWarning}
      meta={
        <div className="text-right">
          <p className="text-base font-bold tabular-nums">{fmt(price)}</p>
          <p className="text-[10px] text-muted-foreground">default</p>
        </div>
      }
    >
      {m.summary ? (
        <p className="text-xs text-muted-foreground line-clamp-2 mb-2">{m.summary}</p>
      ) : (
        <p className="text-xs text-warning mb-2">No customer-facing description</p>
      )}
      <div className="flex items-center gap-2 flex-wrap">
        <StatusPill tone={noAssemblies ? "warning" : "muted"}>{m.assemblies_count} assemblies</StatusPill>
        {m.items_count > m.assemblies_count && (
          <StatusPill tone="muted">{m.items_count} items</StatusPill>
        )}
        {m.warranty_tier_name ? (
          <StatusPill tone="info">
            <ShieldCheck className="h-3 w-3" />
            {m.warranty_tier_name}
          </StatusPill>
        ) : (
          <StatusPill tone="warning">No warranty</StatusPill>
        )}
        <StatusPill tone={m.is_active ? "success" : "muted"}>
          {m.is_active ? "Active" : "Inactive"}
        </StatusPill>
        {missing && <StatusPill tone="danger">Missing cost</StatusPill>}
        {stale && <StatusPill tone="warning">Legacy price</StatusPill>}
        {m.current_cost != null && (
          <StatusPill tone="success">
            <TrendingUp className="h-3 w-3" />
            Live
          </StatusPill>
        )}
        {m.sync_status && m.sync_status !== "synced" && (
          <StatusPill tone="info">{m.sync_status}</StatusPill>
        )}
      </div>
    </ModuleCard>
  );
}
// TODO(ai): expose "Add to quote" as a CommandPalette action for module cards.
