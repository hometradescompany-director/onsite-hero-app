// Knowledge Graph Viewer — virtualized read of the unified `knowledge_graph_edges` view.
// Filter by from_kind / to_kind / relation. Complements System Map (structural)
// with an operational, browsable edge list.

import { pageHead } from "@/lib/site";
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageHeader } from "@/components/PageHeader";
import {
  MetricCard, StatusPill, StickyActionBar, SearchBar, FilterBar,
} from "@/components/htc-ui";
import { VirtualTable } from "@/components/virtual";
import { GitBranch, Network, ArrowRight } from "lucide-react";

interface EdgeRow {
  id: string | null;
  from_kind: string | null;
  from_id: string | null;
  to_kind: string | null;
  to_id: string | null;
  relation: string | null;
  created_at: string | null;
}

interface ListEdgesInput {
  limit?: number;
  fromKind?: string | null;
  toKind?: string | null;
  relation?: string | null;
}

export const listGraphEdges = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: ListEdgesInput | undefined) => ({
    limit: Math.min(Math.max(input?.limit ?? 1000, 1), 5000),
    fromKind: input?.fromKind ?? null,
    toKind: input?.toKind ?? null,
    relation: input?.relation ?? null,
  }))
  .handler(async ({ data, context }) => {
    let q = context.supabase
      .from("knowledge_graph_edges")
      .select("id,from_kind,from_id,to_kind,to_id,relation,created_at")
      .order("created_at", { ascending: false, nullsFirst: false })
      .limit(data.limit);
    if (data.fromKind) q = q.eq("from_kind", data.fromKind);
    if (data.toKind) q = q.eq("to_kind", data.toKind);
    if (data.relation) q = q.eq("relation", data.relation);
    const { data: rows, error } = await q;
    if (error) throw error;
    return { edges: (rows ?? []) as EdgeRow[] };
  });

export const Route = createFileRoute("/_app/more/knowledge-graph")({
  head: () => pageHead("Knowledge graph", "Explore the recorded relationships between entities as a graph."), component: GraphPage });

function GraphPage() {
  const fetchEdges = useServerFn(listGraphEdges);
  const [text, setText] = useState("");
  const [kind, setKind] = useState<string>("__all");
  const [relation, setRelation] = useState<string>("__all");

  const { data, isLoading, error } = useQuery({
    queryKey: ["kg-edges"], queryFn: () => fetchEdges({ data: { limit: 2000 } }), staleTime: 30_000,
  });
  const edges = data?.edges ?? [];

  const kindOptions = useMemo(() => {
    const s = new Set<string>();
    for (const e of edges) { if (e.from_kind) s.add(e.from_kind); if (e.to_kind) s.add(e.to_kind); }
    return [{ value: "__all", label: "All kinds", count: edges.length }, ...Array.from(s).sort().map((v) => ({ value: v, label: v }))];
  }, [edges]);

  const relationOptions = useMemo(() => {
    const s = new Set<string>();
    for (const e of edges) if (e.relation) s.add(e.relation);
    return [{ value: "__all", label: "All relations" }, ...Array.from(s).sort().map((v) => ({ value: v, label: v }))];
  }, [edges]);

  const filtered = useMemo(() => {
    const t = text.trim().toLowerCase();
    return edges.filter((e) => {
      if (kind !== "__all" && e.from_kind !== kind && e.to_kind !== kind) return false;
      if (relation !== "__all" && e.relation !== relation) return false;
      if (!t) return true;
      const hay = `${e.from_kind ?? ""} ${e.from_id ?? ""} ${e.relation ?? ""} ${e.to_kind ?? ""} ${e.to_id ?? ""}`.toLowerCase();
      return hay.includes(t);
    });
  }, [edges, text, kind, relation]);

  return (
    <div className="pb-16">
      <PageHeader title="Knowledge Graph" subtitle="Every relationship the Hub knows about" back="/more" />
      <div className="px-4 pt-4 space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <MetricCard label="Edges" value={edges.length} icon={<Network className="h-4 w-4" />} tone="info" />
          <MetricCard label="Kinds" value={kindOptions.length - 1} icon={<GitBranch className="h-4 w-4" />} />
          <MetricCard label="Relations" value={relationOptions.length - 1} icon={<ArrowRight className="h-4 w-4" />} />
        </div>

        <StickyActionBar>
          <div className="space-y-2">
            <SearchBar value={text} onChange={setText} placeholder="Search kind / id / relation…" />
            <FilterBar options={kindOptions} value={kind} onChange={setKind} />
            <FilterBar options={relationOptions} value={relation} onChange={setRelation} />
          </div>
        </StickyActionBar>

        <VirtualTable<EdgeRow>
          items={filtered}
          getKey={(e, i) => e.id ?? `${e.from_id}-${e.to_id}-${i}`}
          rowHeight={44}
          height="60vh"
          loading={isLoading}
          error={error}
          emptyTitle="No edges match"
          columns={[
            { key: "from", header: "From", cell: (e) => <KindRef kind={e.from_kind} id={e.from_id} /> },
            { key: "rel", header: "Relation", width: "160px", cell: (e) => e.relation ? <StatusPill tone="info">{e.relation}</StatusPill> : "—" },
            { key: "to", header: "To", cell: (e) => <KindRef kind={e.to_kind} id={e.to_id} /> },
            { key: "when", header: "Created", width: "120px", align: "right", cell: (e) => e.created_at ? relativeTime(e.created_at) : "—" },
          ]}
        />
      </div>
    </div>
  );
}

function KindRef({ kind, id }: { kind: string | null; id: string | null }) {
  return (
    <span className="inline-flex items-center gap-1.5 min-w-0">
      <StatusPill tone="muted">{kind ?? "?"}</StatusPill>
      <code className="text-[11px] text-muted-foreground truncate font-mono">{id ? id.slice(0, 8) : "—"}</code>
    </span>
  );
}

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.round(diff / 60_000);
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.round(h / 24);
  return `${d}d`;
}
