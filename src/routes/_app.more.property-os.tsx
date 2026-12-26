// Property OS — virtualized cross-property asset overview.
// Each card shows asset identity, condition/health, warranty window,
// linked jobs/quotes/photos/documents, and any maintenance recommendation.
// Reads via /modules/properties/lib/property-os.functions (property_assets +
// knowledge_graph_edges). No new tables.

import { pageHead } from "@/lib/site";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageHeader } from "@/components/PageHeader";
import {
  listPropertyOsAssets, listPropertyOsCategories, type PropertyOsAssetRow,
} from "@/modules/properties/lib/property-os.functions";
import {
  MetricCard, ModuleCard, StatusPill, StickyActionBar, SearchBar, FilterBar,
  HealthScoreIndicator, WarningPanel,
} from "@/components/htc-ui";
import { VirtualCardList } from "@/components/virtual";
import {
  Building2, Package, ShieldCheck, ShieldAlert, Calendar, FileText,
  Camera, Briefcase, Sparkles,
} from "lucide-react";

export const Route = createFileRoute("/_app/more/property-os")({
  head: () => pageHead("Property OS", "Property health, upcoming maintenance and forecasts across the portfolio."), component: PropertyOsPage });

function fmtDate(s: string | null): string {
  if (!s) return "—";
  try { return new Date(s).toLocaleDateString(); } catch { return s; }
}

function PropertyOsPage() {
  const fetchAssets = useServerFn(listPropertyOsAssets);
  const fetchCats = useServerFn(listPropertyOsCategories);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("__all");

  const { data: catData } = useQuery({
    queryKey: ["property-os-cats"], queryFn: () => fetchCats(), staleTime: 5 * 60_000,
  });
  const { data, isLoading, error } = useQuery({
    queryKey: ["property-os-assets", q, cat],
    queryFn: () => fetchAssets({ data: { q, category: cat === "__all" ? undefined : cat, limit: 800 } }),
    staleTime: 30_000,
  });

  const assets = data?.assets ?? [];
  const stats = useMemo(() => {
    const total = assets.length;
    const critical = assets.filter((a) => a.condition === "critical" || a.condition === "poor").length;
    const warrantyExpiring = assets.filter((a) => a.warranty_status === "expiring").length;
    const withRecs = assets.filter((a) => a.recommendation).length;
    return { total, critical, warrantyExpiring, withRecs };
  }, [assets]);

  const filterOptions = useMemo(() => {
    const base: { value: string; label: string; count?: number }[] = [
      { value: "__all", label: "All", count: assets.length },
    ];
    for (const c of catData?.categories ?? []) base.push({ value: c, label: c });
    return base;
  }, [catData, assets.length]);

  return (
    <div className="pb-16">
      <PageHeader title="Property OS" subtitle="Assets · condition · warranty · linked work" back="/more" />
      <div className="px-4 pt-4 space-y-4">
        <div className="grid grid-cols-4 gap-2">
          <MetricCard label="Assets" value={stats.total} icon={<Package className="h-4 w-4" />} tone="info" />
          <MetricCard label="Poor/critical" value={stats.critical} icon={<ShieldAlert className="h-4 w-4" />} tone={stats.critical ? "danger" : "success"} />
          <MetricCard label="Warranty exp." value={stats.warrantyExpiring} icon={<ShieldCheck className="h-4 w-4" />} tone={stats.warrantyExpiring ? "warning" : "default"} />
          <MetricCard label="With actions" value={stats.withRecs} icon={<Sparkles className="h-4 w-4" />} tone={stats.withRecs ? "warning" : "success"} />
        </div>

        {stats.critical > 0 && (
          <WarningPanel title={`${stats.critical} asset(s) in poor or critical condition`} tone="danger">
            Prioritise inspection and remedial work — links to related jobs are shown per-asset.
          </WarningPanel>
        )}

        <StickyActionBar>
          <div className="space-y-2">
            <SearchBar value={q} onChange={setQ} placeholder="Search asset name…" />
            <FilterBar options={filterOptions} value={cat} onChange={setCat} />
          </div>
        </StickyActionBar>

        <VirtualCardList<PropertyOsAssetRow>
          items={assets}
          getKey={(a) => a.id}
          estimateSize={172}
          height="62vh"
          loading={isLoading}
          error={error}
          emptyTitle="No property assets yet"
          emptyDescription="Register assets from the property detail page — Property OS aggregates them here."
          renderItem={(a) => <AssetCard a={a} />}
        />
      </div>
    </div>
  );
}

function AssetCard({ a }: { a: PropertyOsAssetRow }) {
  const wTone =
    a.warranty_status === "active" ? "success" :
    a.warranty_status === "expiring" ? "warning" :
    a.warranty_status === "expired" ? "danger" : "muted";
  return (
    <ModuleCard
      title={a.name}
      subtitle={[a.category, a.subtype].filter(Boolean).join(" · ") || undefined}
      warning={a.condition === "critical" || a.condition === "poor"}
      meta={<HealthScoreIndicator score={a.health_score} />}
    >
      {a.property_address && (
        <Link
          to="/more/properties/$id"
          params={{ id: a.property_id }}
          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground mb-2 min-w-0"
        >
          <Building2 className="h-3 w-3 shrink-0" />
          <span className="truncate">{a.property_address}</span>
        </Link>
      )}
      <div className="flex items-center gap-2 flex-wrap mb-2">
        <StatusPill tone={a.condition === "excellent" || a.condition === "good" ? "success" : a.condition === "fair" ? "info" : a.condition === "unknown" ? "muted" : "danger"}>
          {a.condition}
        </StatusPill>
        {a.installed_at && (
          <StatusPill tone="muted">
            <Calendar className="h-3 w-3" /> installed {fmtDate(a.installed_at)}
          </StatusPill>
        )}
        <StatusPill tone={wTone}>
          <ShieldCheck className="h-3 w-3" />
          warranty {a.warranty_status}{a.warranty_until ? ` · ${fmtDate(a.warranty_until)}` : ""}
        </StatusPill>
      </div>
      <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1"><Briefcase className="h-3 w-3" />{a.linked_jobs}</span>
        <span className="inline-flex items-center gap-1"><FileText className="h-3 w-3" />{a.linked_documents}</span>
        <span className="inline-flex items-center gap-1"><Camera className="h-3 w-3" />{a.linked_photos}</span>
        <span className="inline-flex items-center gap-1">$ quotes {a.linked_quotes}</span>
      </div>
      {a.recommendation && (
        <p className="mt-2 text-xs bg-warning/10 text-warning rounded-lg px-2 py-1.5 inline-flex items-start gap-1.5">
          <Sparkles className="h-3 w-3 mt-0.5 shrink-0" />
          <span>{a.recommendation}</span>
        </p>
      )}
      {/* TODO(ai): CommandPalette action "Book maintenance for this asset". */}
    </ModuleCard>
  );
}
