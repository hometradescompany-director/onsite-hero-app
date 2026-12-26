// Customer Relationship Dashboard — first contact, LTV, health, etc.
import { pageHead } from "@/lib/site";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageHeader } from "@/components/PageHeader";
import { getRelationshipSummary } from "@/modules/communications/lib/list.functions";
import { Heart, Banknote, MessageCircle, Calendar } from "lucide-react";

export const Route = createFileRoute("/_app/more/relationships")({
  head: () => pageHead("Relationships", "Recorded relationships between people, properties, jobs and systems."),
  component: RelationshipsPage,
});

function fmtMoney(n: number) {
  return new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: 0 }).format(n || 0);
}
function fmtDate(s: string | null) {
  return s ? new Date(s).toLocaleDateString() : "—";
}
function healthTone(score: number) {
  if (score >= 70) return "text-emerald-500";
  if (score >= 40) return "text-amber-500";
  return "text-rose-500";
}

function RelationshipsPage() {
  const fn = useServerFn(getRelationshipSummary);
  const q = useQuery({ queryKey: ["relationship-summary"], queryFn: () => fn({ data: {} }) });

  const rows = q.data ?? [];
  const sorted = [...rows].sort((a, b) => b.health_score - a.health_score);

  return (
    <div>
      <PageHeader title="Customer Relationships" subtitle="Lifetime value · health · last contact" back="/more" />
      <div className="px-4 pt-4 space-y-3">
        {q.isLoading ? <div className="text-sm text-muted-foreground">Loading…</div> : null}
        {sorted.map((r) => (
          <Link key={r.customer_id} to="/customers/$id" params={{ id: r.customer_id }}
            className="block surface rounded-2xl p-4 border border-border shadow-card">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-semibold truncate">{r.customer_name}</div>
                <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                  <Calendar className="size-3" /> first {fmtDate(r.first_contact_at)} · last {fmtDate(r.last_contact_at)}
                </div>
              </div>
              <div className={`text-right ${healthTone(r.health_score)}`}>
                <Heart className="size-4 inline" /> <span className="font-bold">{r.health_score}</span>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-2 mt-3 text-xs">
              <Metric icon={<Banknote className="size-3" />} label="LTV" value={fmtMoney(r.ltv)} />
              <Metric label="Jobs" value={String(r.total_jobs)} />
              <Metric label="Avg" value={fmtMoney(r.avg_job_value)} />
              <Metric icon={<MessageCircle className="size-3" />} label="Msgs" value={String(r.comm_count)} />
            </div>
            {(r.open_quotes || r.open_invoices) ? (
              <div className="mt-2 flex flex-wrap gap-1">
                {r.open_quotes ? <Pill tone="amber">{r.open_quotes} open quote{r.open_quotes>1?"s":""} · {fmtMoney(r.open_quote_total)}</Pill> : null}
                {r.open_invoices ? <Pill tone="rose">{r.open_invoices} unpaid · {fmtMoney(r.open_invoice_total)}</Pill> : null}
              </div>
            ) : null}
          </Link>
        ))}
        {!q.isLoading && sorted.length === 0 ? (
          <div className="text-sm text-muted-foreground">No customers yet.</div>
        ) : null}
      </div>
    </div>
  );
}

function Metric({ icon, label, value }: { icon?: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl bg-secondary/40 p-2">
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground flex items-center gap-1">{icon}{label}</div>
      <div className="font-semibold mt-0.5">{value}</div>
    </div>
  );
}
function Pill({ tone, children }: { tone: "amber" | "rose"; children: React.ReactNode }) {
  const cls = tone === "amber" ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
    : "bg-rose-500/15 text-rose-700 dark:text-rose-300";
  return <span className={`text-[10px] uppercase tracking-wide rounded-full px-2 py-0.5 ${cls}`}>{children}</span>;
}
