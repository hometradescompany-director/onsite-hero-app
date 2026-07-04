import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Suspense, useEffect } from "react";
import { Hammer, FileText, Receipt, Image as ImageIcon, ShieldCheck } from "lucide-react";
import {
  getCustomerPortal,
  getCustomerPortalInvoices,
  getCustomerPortalQuotes,
  recordCustomerPortalView,
} from "@/modules/customer-portal/lib/portal.functions";

export const Route = createFileRoute("/portal/c/$token/")({
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  component: () => (
    <Suspense fallback={<div className="text-sm text-muted-foreground">Loading…</div>}>
      <PortalHome />
    </Suspense>
  ),
});

const fmtMoney = (n: number | null | undefined) =>
  typeof n === "number" ? `$${n.toLocaleString(undefined, { maximumFractionDigits: 0 })}` : "—";

function PortalHome() {
  const { token } = Route.useParams();
  const loadHome = useServerFn(getCustomerPortal);
  const loadQuotes = useServerFn(getCustomerPortalQuotes);
  const loadInvoices = useServerFn(getCustomerPortalInvoices);
  const recordView = useServerFn(recordCustomerPortalView);

  useEffect(() => {
    recordView({ data: { token } }).catch(() => {});
  }, [token, recordView]);

  const home = useSuspenseQuery({
    queryKey: ["portal-customer", token],
    queryFn: () => loadHome({ data: { token } }),
    staleTime: 30_000,
  }).data!;
  const quotes = useSuspenseQuery({
    queryKey: ["portal-quotes", token],
    queryFn: () => loadQuotes({ data: { token } }),
    staleTime: 30_000,
  }).data ?? [];
  const invoices = useSuspenseQuery({
    queryKey: ["portal-invoices", token],
    queryFn: () => loadInvoices({ data: { token } }),
    staleTime: 30_000,
  }).data ?? [];

  const pendingQuote = quotes.find((q) => q.status === "sent" || q.status === "viewed");
  const owing = invoices.reduce((a, i) => a + Math.max(0, Number(i.balance_due ?? i.total ?? 0)), 0);

  return (
    <div className="space-y-5">
      <section className="rounded-3xl bg-[var(--surface)] border border-border shadow-card p-5">
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Your portal</p>
        <h2 className="text-lg font-semibold mt-1">Welcome back</h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          {home.counts.jobs} job{home.counts.jobs === 1 ? "" : "s"} · {home.counts.quotes} quote{home.counts.quotes === 1 ? "" : "s"} · {home.counts.invoices} invoice{home.counts.invoices === 1 ? "" : "s"} on record
        </p>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <Tile to="/portal/c/$token/quotes" icon={FileText} label="Quotes"
          value={pendingQuote ? "Action needed" : `${quotes.length} on file`} highlight={!!pendingQuote} />
        <Tile to="/portal/c/$token/invoices" icon={Receipt} label="Balance"
          value={owing > 0 ? `${fmtMoney(owing)} owing` : "All paid"} highlight={owing > 0} />
        <Tile to="/portal/c/$token/photos" icon={ImageIcon} label="Photos" value="View gallery" />
        <Tile to="/portal/c/$token/documents" icon={ShieldCheck} label="Docs & warranty" value="View files" />
      </div>

      <Link to="/portal/c/$token/jobs" params={{ token } as any}
        className="flex items-center justify-between rounded-2xl bg-[var(--surface)] border border-border p-4">
        <div className="flex items-center gap-3">
          <span className="h-9 w-9 rounded-xl bg-[var(--accent)] grid place-items-center text-[var(--accent-foreground)]">
            <Hammer className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-medium">All your jobs</p>
            <p className="text-[11px] text-muted-foreground">{home.counts.jobs} on record</p>
          </div>
        </div>
        <span className="text-xs text-muted-foreground">View →</span>
      </Link>
    </div>
  );
}

function Tile({ to, icon: Icon, label, value, highlight }: any) {
  const { token } = Route.useParams();
  return (
    <Link to={to} params={{ token } as any}
      className={`rounded-2xl border p-4 bg-[var(--surface)] ${highlight ? "border-[var(--primary)]/50 shadow-glow" : "border-border"}`}>
      <Icon className={`h-4 w-4 ${highlight ? "text-[var(--primary)]" : "text-muted-foreground"}`} />
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground mt-2">{label}</p>
      <p className={`text-sm font-semibold mt-0.5 ${highlight ? "text-[var(--primary)]" : ""}`}>{value}</p>
    </Link>
  );
}
