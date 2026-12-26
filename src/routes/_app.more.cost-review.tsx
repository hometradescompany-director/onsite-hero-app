import { pageHead } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
import {
  getDashboard,
  listCostChanges,
  listCostWarnings,
  getEntityImpact,
  listDraftQuotesNeedingReview,
  recalculateDraftQuote,
  preserveQuoteSnapshot,
  duplicateQuoteWithCurrentPricing,
  markImpactReviewed,
} from "@/modules/cost-review";
import type { CostChangeRow } from "@/modules/cost-review/types";
import { recordEvent } from "@/modules/steward";
import {
  TrendingUp, TrendingDown, AlertTriangle, RefreshCw, Copy,
  ShieldCheck, Activity, ChevronRight, Package, Layers,
} from "lucide-react";
import { MetricCard, StatusPill, StickyActionBar, FilterBar } from "@/components/htc-ui";
import { VirtualTable, type VirtualTableColumn } from "@/components/virtual";

export const Route = createFileRoute("/_app/more/cost-review")({
  head: () => pageHead("Cost review", "Review recorded job costs against quoted amounts and flag differences."),
  component: CostReviewPage,
});

const TABS = ["Dashboard", "Cost Changes", "Warnings", "Draft Quotes", "Impact"] as const;
type Tab = typeof TABS[number];

function fmt(n: number | null | undefined, currency = "AUD"): string {
  if (n == null) return "—";
  try {
    return new Intl.NumberFormat("en-AU", { style: "currency", currency }).format(n);
  } catch { return `$${n.toFixed(2)}`; }
}
function pct(p: number | null): string {
  if (p == null) return "—";
  const s = p > 0 ? "+" : "";
  return `${s}${p.toFixed(1)}%`;
}

function CostReviewPage() {
  const [tab, setTab] = useState<Tab>("Dashboard");
  return (
    <div className="pb-10">
      <PageHeader title="Cost Review" subtitle="Price history · dependency impact · draft-quote hygiene" back="/more" />
      <div className="px-4 pt-4">
        <div className="flex gap-1 overflow-x-auto pb-2 -mx-1 px-1">
          {TABS.map((t) => (
            <button key={t} onClick={() => setTab(t)}
              className={`text-xs whitespace-nowrap px-3 py-1.5 rounded-full border ${tab === t ? "gradient-primary text-primary-foreground border-transparent" : "bg-secondary border-border text-muted-foreground"}`}>
              {t}
            </button>
          ))}
        </div>
        {tab === "Dashboard" && <DashboardTab />}
        {tab === "Cost Changes" && <ChangesTab />}
        {tab === "Warnings" && <WarningsTab />}
        {tab === "Draft Quotes" && <DraftsTab />}
        {tab === "Impact" && <ImpactTab />}
      </div>
    </div>
  );
}

/* --------------------------------- Dashboard --------------------------------- */
function DashboardTab() {
  const fetchDash = useServerFn(getDashboard);
  const { data, isLoading, error } = useQuery({
    queryKey: ["cost-review-dashboard"], queryFn: () => fetchDash({ data: { days: 30 } }),
    staleTime: 60_000,
  });
  if (isLoading) return <p className="text-sm text-muted-foreground py-6">Loading…</p>;
  if (error) return <ErrorBox err={error as Error} />;
  if (!data) return null;
  return (
    <div className="space-y-4 pt-4">
      <div className="grid grid-cols-2 gap-3">
        <StatCard icon={AlertTriangle} label="Missing costs" value={String(data.missing_cost_count)} tone="warning" />
        <StatCard icon={Activity} label="Drafts to review" value={String(data.draft_quotes_needing_review.length)} tone="info" />
      </div>
      <Section title="Biggest cost increases (30d)" icon={TrendingUp}>
        {data.biggest_increases.length === 0 ? <Empty text="No increases recorded." /> :
          data.biggest_increases.map((c) => <ChangeRow key={c.history_id} c={c} />)}
      </Section>
      <Section title="Biggest cost decreases (30d)" icon={TrendingDown}>
        {data.biggest_decreases.length === 0 ? <Empty text="No decreases recorded." /> :
          data.biggest_decreases.map((c) => <ChangeRow key={c.history_id} c={c} />)}
      </Section>
      <Section title="Assemblies most affected" icon={Activity}>
        {data.most_affected_assemblies.length === 0 ? <Empty text="No assemblies impacted." /> :
          data.most_affected_assemblies.map((a) => (
            <div key={a.id} className="surface rounded-xl p-3 border border-border flex items-center justify-between">
              <p className="text-sm font-medium truncate">{a.name}</p>
              <span className="text-xs text-muted-foreground">{a.change_count} changed inputs</span>
            </div>
          ))}
      </Section>
      <Section title="Draft quotes needing review" icon={AlertTriangle}>
        {data.draft_quotes_needing_review.length === 0 ? <Empty text="All drafts are current." /> :
          data.draft_quotes_needing_review.map((q) => (
            <div key={q.id} className="surface rounded-xl p-3 border border-border">
              <p className="text-sm font-medium">{q.number} · {q.title}</p>
              <p className="text-xs text-muted-foreground">{q.stale_lines} line(s) never synced to library</p>
            </div>
          ))}
      </Section>
      <Section title="Supplier price volatility" icon={TrendingUp}>
        {data.supplier_volatility.length === 0 ? <Empty text="No supplier price movement." /> :
          data.supplier_volatility.map((s) => (
            <div key={s.supplier_id} className="surface rounded-xl p-3 border border-border flex items-center justify-between">
              <p className="text-sm font-medium truncate">{s.supplier_name}</p>
              <span className="text-xs text-muted-foreground">{s.change_count} changes</span>
            </div>
          ))}
      </Section>
    </div>
  );
}

/* -------------------------------- Cost Changes ------------------------------- */

// Compact row used by the dashboard's biggest-mover sections. The Changes tab
// itself renders via VirtualTable.
function ChangeRow({ c }: { c: CostChangeRow }) {
  const up = (c.pct_change ?? 0) > 0;
  const down = (c.pct_change ?? 0) < 0;
  return (
    <div className="surface rounded-xl p-3 border border-border">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium truncate">{c.entity_name ?? c.entity_id.slice(0, 8)}</p>
          <p className="text-[11px] text-muted-foreground">{c.entity_kind} · {c.cost_type}{c.unit ? ` / ${c.unit}` : ""}</p>
          {c.supplier_name && <p className="text-[11px] text-muted-foreground">Supplier: {c.supplier_name}</p>}
        </div>
        <div className="text-right shrink-0">
          <p className="text-sm font-semibold">{fmt(c.current_amount, c.currency)}</p>
          <p className="text-[11px] text-muted-foreground">was {fmt(c.previous_amount, c.currency)}</p>
          <p className={`text-[11px] font-medium ${up ? "text-destructive" : down ? "text-primary" : "text-muted-foreground"}`}>{pct(c.pct_change)}</p>
        </div>
      </div>
      <p className="text-[10px] text-muted-foreground mt-1">{new Date(c.effective_from).toLocaleString()} · {c.source ?? "manual"}</p>
    </div>
  );
}

const KIND_OPTIONS: Array<{ label: string; value: string }> = [
  { label: "All", value: "" },
  { label: "Materials", value: "material" },
  { label: "Labour", value: "labour_task" },
  { label: "Equipment", value: "equipment" },
  { label: "Assemblies", value: "assembly" },
];

// Impact counts per changed entity — cheap read of dependency_map for the
// visible rows only. Keeps the table honest without a new view/table.
function useImpactCounts(rows: CostChangeRow[]) {
  const fetchImpact = useServerFn(getEntityImpact);
  const keys = useMemo(() => rows.map((r) => `${r.entity_kind}:${r.entity_id}`).slice(0, 60), [rows]);
  const { data } = useQuery({
    queryKey: ["cost-impact-counts", keys],
    enabled: keys.length > 0,
    staleTime: 60_000,
    queryFn: async () => {
      const out = new Map<string, number>();
      // Fan out but cap concurrency — keep it simple: sequential in small batches.
      for (const k of keys) {
        const [kind, id] = k.split(":");
        try {
          const imp = await fetchImpact({ data: { entity_kind: kind, entity_id: id } });
          out.set(k, imp.assemblies.length + imp.quote_modules.length + imp.draft_quotes.length);
        } catch { out.set(k, 0); }
      }
      return out;
    },
  });
  return data ?? new Map<string, number>();
}

function ChangesTab() {
  const [kind, setKind] = useState<string>("");
  const fetchChanges = useServerFn(listCostChanges);
  const { data, isLoading, error } = useQuery({
    queryKey: ["cost-changes", kind],
    queryFn: () => fetchChanges({ data: { entity_kind: kind || undefined, limit: 500 } }),
  });

  const rows = data ?? [];
  const impact = useImpactCounts(rows);

  const summary = useMemo(() => {
    let up = 0, down = 0, sumUp = 0, sumDown = 0;
    for (const r of rows) {
      if ((r.pct_change ?? 0) > 0) { up++; sumUp += r.pct_change ?? 0; }
      else if ((r.pct_change ?? 0) < 0) { down++; sumDown += r.pct_change ?? 0; }
    }
    return { total: rows.length, up, down, avgUp: up ? sumUp / up : 0, avgDown: down ? sumDown / down : 0 };
  }, [rows]);

  const columns: VirtualTableColumn<CostChangeRow>[] = [
    {
      key: "entity", header: "Entity", width: "minmax(180px,1.6fr)",
      cell: (c) => (
        <div className="min-w-0">
          <p className="text-sm font-medium truncate">{c.entity_name ?? c.entity_id.slice(0, 8)}</p>
          <p className="text-[10px] text-muted-foreground truncate">{c.entity_kind} · {c.cost_type}{c.unit ? ` / ${c.unit}` : ""}</p>
        </div>
      ),
    },
    {
      key: "previous", header: "Previous", width: "110px", align: "right",
      cell: (c) => <span className="text-xs text-muted-foreground">{fmt(c.previous_amount, c.currency)}</span>,
    },
    {
      key: "current", header: "Current", width: "110px", align: "right",
      cell: (c) => <span className="text-sm font-semibold">{fmt(c.current_amount, c.currency)}</span>,
    },
    {
      key: "pct", header: "Δ %", width: "80px", align: "right",
      cell: (c) => {
        const p = c.pct_change;
        if (p == null) return <span className="text-xs text-muted-foreground">—</span>;
        const tone = p > 0 ? "text-destructive" : p < 0 ? "text-success" : "text-muted-foreground";
        return <span className={`text-xs font-medium ${tone}`}>{pct(p)}</span>;
      },
    },
    {
      key: "source", header: "Source", width: "120px",
      cell: (c) => (
        <div className="min-w-0">
          <p className="text-xs truncate">{c.source ?? "manual"}</p>
          {c.supplier_name && <p className="text-[10px] text-muted-foreground truncate">{c.supplier_name}</p>}
        </div>
      ),
    },
    {
      key: "effective", header: "Effective", width: "140px",
      cell: (c) => <span className="text-[11px] text-muted-foreground tabular-nums">{new Date(c.effective_from).toLocaleDateString()}</span>,
    },
    {
      key: "impact", header: "Impact", width: "90px", align: "right",
      cell: (c) => {
        const n = impact.get(`${c.entity_kind}:${c.entity_id}`);
        if (n == null) return <span className="text-[10px] text-muted-foreground">…</span>;
        return n === 0
          ? <span className="text-[11px] text-muted-foreground">0</span>
          : <StatusPill tone={n > 5 ? "warning" : "info"}>{n} deps</StatusPill>;
      },
    },
  ];

  const filterOptions = KIND_OPTIONS.map((o) => ({ value: o.value, label: o.label }));

  return (
    <div className="pt-4 space-y-3">
      {/* Sticky summary strip + filter — stays visible while scrolling the table. */}
      <StickyActionBar>
        <div className="space-y-3">
          <div className="grid grid-cols-4 gap-2">
            <MetricCard label="Changes" value={summary.total} tone="info" icon={<Activity className="h-4 w-4" />} />
            <MetricCard label="Increases" value={summary.up} tone="warning" icon={<TrendingUp className="h-4 w-4" />} hint={summary.up ? `avg ${summary.avgUp.toFixed(1)}%` : undefined} />
            <MetricCard label="Decreases" value={summary.down} tone="success" icon={<TrendingDown className="h-4 w-4" />} hint={summary.down ? `avg ${summary.avgDown.toFixed(1)}%` : undefined} />
            <MetricCard label="Filter" value={kind || "All"} tone="default" icon={<Package className="h-4 w-4" />} />
          </div>
          <FilterBar options={filterOptions} value={kind} onChange={setKind} />
        </div>
      </StickyActionBar>

      <VirtualTable<CostChangeRow>
        items={rows}
        columns={columns}
        getKey={(c) => c.history_id}
        rowHeight={56}
        height="60vh"
        loading={isLoading}
        error={error}
        emptyTitle="No cost changes recorded"
        emptyDescription="Cost history captures new prices as they arrive from library edits, doc-intake commits, or manual updates."
      />
      {/* TODO(ai): CommandPalette action "Explain this change" → Impact tab prefilled. */}
    </div>
  );
}

/* ---------------------------------- Warnings --------------------------------- */
function WarningsTab() {
  const fetchWarns = useServerFn(listCostWarnings);
  const { data, isLoading, error } = useQuery({
    queryKey: ["cost-warnings"], queryFn: () => fetchWarns({ data: { staleDays: 180 } }),
  });
  if (isLoading) return <p className="text-sm text-muted-foreground pt-4">Loading…</p>;
  if (error) return <ErrorBox err={error as Error} />;
  return (
    <div className="pt-4 space-y-2">
      {(data ?? []).length === 0 ? <Empty text="No warnings — pricing is healthy." /> :
        (data ?? []).map((w, i) => (
          <div key={i} className={`rounded-xl p-3 border ${w.severity === "critical" ? "border-destructive/50 bg-destructive/5" : w.severity === "warning" ? "border-amber-500/40 bg-amber-500/5" : "border-border surface"}`}>
            <p className="text-sm font-medium">{w.entity_name ?? w.entity_kind}</p>
            <p className="text-xs text-muted-foreground">{w.message}</p>
            <p className="text-[10px] text-muted-foreground mt-1">{w.kind}</p>
          </div>
        ))}
    </div>
  );
}

/* ------------------------------- Draft Quotes -------------------------------- */
function DraftsTab() {
  const qc = useQueryClient();
  const fetchDrafts = useServerFn(listDraftQuotesNeedingReview);
  const recalc = useServerFn(recalculateDraftQuote);
  const preserve = useServerFn(preserveQuoteSnapshot);
  const dup = useServerFn(duplicateQuoteWithCurrentPricing);

  const { data, isLoading, error } = useQuery({
    queryKey: ["draft-quotes-review"], queryFn: () => fetchDrafts({ data: { limit: 50 } }),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["draft-quotes-review"] });

  const mRecalc = useMutation({
    mutationFn: (id: string) => recalc({ data: { quote_id: id } }),
    onSuccess: (_r, id) => { toast.success("Draft recalculated"); recordEvent({ name: "quote.recalculated", pillar: "operations", cellKind: "quote", cellId: id, payload: {} }); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const mPreserve = useMutation({
    mutationFn: (id: string) => preserve({ data: { quote_id: id, reason: "user_kept_snapshot" } }),
    onSuccess: () => { toast.success("Snapshot preserved"); invalidate(); },
  });
  const mDup = useMutation({
    mutationFn: (id: string) => dup({ data: { quote_id: id } }),
    onSuccess: (r) => { toast.success(`Duplicated as ${r.new_number}`); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) return <p className="text-sm text-muted-foreground pt-4">Loading…</p>;
  if (error) return <ErrorBox err={error as Error} />;
  if (!data?.length) return <Empty text="No drafts need re-pricing." />;

  return (
    <div className="pt-4 space-y-3">
      <div className="rounded-xl p-3 border border-amber-500/40 bg-amber-500/5 text-xs">
        Library pricing has changed since these drafts were created. Accepted quotes and jobs are never auto-recalculated.
      </div>
      {data.map((q) => {
        const up = q.delta > 0;
        return (
          <div key={q.quote_id} className="surface rounded-xl p-3 border border-border">
            <div className="flex items-start justify-between">
              <div className="min-w-0">
                <p className="text-sm font-medium">{q.number} · {q.title}</p>
                <p className="text-[11px] text-muted-foreground">{q.stale_lines} stale line(s)</p>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold">{fmt(q.potential_new_total)}</p>
                <p className={`text-[11px] ${up ? "text-destructive" : "text-primary"}`}>Δ {q.delta > 0 ? "+" : ""}{fmt(q.delta)}</p>
                <p className="text-[10px] text-muted-foreground">was {fmt(q.total)}</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1.5 mt-3">
              <button onClick={() => mRecalc.mutate(q.quote_id)} disabled={mRecalc.isPending}
                className="text-[11px] py-2 rounded-lg gradient-primary text-primary-foreground font-semibold inline-flex items-center justify-center gap-1">
                <RefreshCw className="h-3 w-3" /> Update
              </button>
              <button onClick={() => mPreserve.mutate(q.quote_id)}
                className="text-[11px] py-2 rounded-lg bg-secondary border border-border inline-flex items-center justify-center gap-1">
                <ShieldCheck className="h-3 w-3" /> Keep
              </button>
              <button onClick={() => mDup.mutate(q.quote_id)} disabled={mDup.isPending}
                className="text-[11px] py-2 rounded-lg bg-secondary border border-border inline-flex items-center justify-center gap-1">
                <Copy className="h-3 w-3" /> Duplicate
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ----------------------------------- Impact ---------------------------------- */
function ImpactTab() {
  const [kind, setKind] = useState("material");
  const [id, setId] = useState("");
  const fetchImpact = useServerFn(getEntityImpact);
  const markReviewed = useServerFn(markImpactReviewed);
  const [submitted, setSubmitted] = useState<{ kind: string; id: string } | null>(null);
  const { data, isLoading, error } = useQuery({
    queryKey: ["impact", submitted?.kind, submitted?.id],
    queryFn: () => fetchImpact({ data: { entity_kind: submitted!.kind, entity_id: submitted!.id } }),
    enabled: !!submitted,
  });
  return (
    <div className="pt-4 space-y-3">
      <div className="surface rounded-xl p-3 border border-border space-y-2">
        <p className="text-xs text-muted-foreground">Inspect downstream impact for any library entity.</p>
        <select value={kind} onChange={(e) => setKind(e.target.value)} className="w-full bg-secondary text-sm rounded-lg p-2 border border-border">
          {KIND_OPTIONS.filter((o) => o.value).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <input value={id} onChange={(e) => setId(e.target.value)} placeholder="Entity UUID"
          className="w-full bg-secondary text-sm rounded-lg p-2 border border-border" />
        <button onClick={() => id && setSubmitted({ kind, id })}
          className="w-full py-2 rounded-lg gradient-primary text-primary-foreground text-sm font-semibold">Show impact</button>
      </div>
      {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {error && <ErrorBox err={error as Error} />}
      {data && (
        <div className="space-y-3">
          <ImpactList title="Assemblies" items={data.assemblies.map((a) => a.name)} />
          <ImpactList title="Quote modules" items={data.quote_modules.map((m) => m.name)} />
          <ImpactList title="Draft quotes" items={data.draft_quotes.map((q) => `${q.number} — ${fmt(q.total)}`)} />
          <ImpactList title="Accepted quotes (protected)" items={data.accepted_quotes.map((q) => `${q.number} — ${fmt(q.total)}`)} />
          <ImpactList title="Jobs" items={data.jobs.map((j) => `${j.title} (${j.status})`)} />
          <ImpactList title="Suppliers" items={data.suppliers.map((s) => s.name)} />
          <button
            onClick={async () => {
              await markReviewed({ data: { entity_kind: submitted!.kind, entity_id: submitted!.id } });
              toast.success("Impact review logged");
            }}
            className="w-full py-2 rounded-lg bg-secondary border border-border text-sm font-semibold">
            Mark impact reviewed
          </button>
        </div>
      )}
    </div>
  );
}

function ImpactList({ title, items }: { title: string; items: string[] }) {
  return (
    <section>
      <h3 className="text-xs uppercase tracking-wider text-muted-foreground mb-1.5 px-1">{title} ({items.length})</h3>
      {items.length === 0 ? <Empty text="None." /> :
        <div className="space-y-1.5">
          {items.map((s, i) => (
            <div key={i} className="surface rounded-lg p-2 border border-border text-sm flex items-center justify-between">
              <span className="truncate">{s}</span>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            </div>
          ))}
        </div>}
    </section>
  );
}

/* ---------------------------------- Helpers ---------------------------------- */
function Section({ title, icon: Icon, children }: { title: string; icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-xs uppercase tracking-wider text-muted-foreground mb-2 px-1 inline-flex items-center gap-1.5">
        <Icon className="h-3.5 w-3.5" /> {title}
      </h2>
      <div className="space-y-2">{children}</div>
    </section>
  );
}
function StatCard({ icon: Icon, label, value, tone }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string; tone: "warning" | "info" | "success" }) {
  const cls = tone === "warning" ? "border-amber-500/40 bg-amber-500/5" : tone === "success" ? "border-primary/40 bg-primary/5" : "border-border surface";
  return (
    <div className={`rounded-xl p-3 border ${cls}`}>
      <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground"><Icon className="h-3.5 w-3.5" />{label}</div>
      <p className="text-2xl font-semibold mt-1">{value}</p>
    </div>
  );
}
function Empty({ text }: { text: string }) {
  return <p className="text-xs text-muted-foreground py-3 text-center">{text}</p>;
}
function ErrorBox({ err }: { err: Error }) {
  return (
    <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm">
      <p className="font-semibold text-destructive">Failed to load</p>
      <p className="text-xs text-muted-foreground mt-1">{err.message}</p>
    </div>
  );
}
