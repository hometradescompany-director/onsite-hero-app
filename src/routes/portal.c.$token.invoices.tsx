// Portal Invoices — Mission Control glassmorphism.
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Suspense } from "react";
import { Wallet, CheckCircle2, Clock } from "lucide-react";
import { getCustomerPortalInvoices } from "@/modules/customer-portal/lib/portal.functions";

export const Route = createFileRoute("/portal/c/$token/invoices")({
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  component: () => (
    <Suspense fallback={<Skeleton />}>
      <InvoicesList />
    </Suspense>
  ),
});

const fmtMoney = (n: number | null) =>
  `$${Number(n ?? 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
const fmtDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—";

function Header({ owing, count }: { owing: number; count: number }) {
  return (
    <header className="mb-4">
      <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Finance</p>
      <h1 className="text-xl font-semibold mt-0.5">Your invoices</h1>
      <div className="mt-4 glass-strong rounded-2xl p-4 border hairline overflow-hidden relative">
        <span className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-[var(--primary)]/15 blur-2xl" />
        <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Outstanding balance</p>
        <p className="text-3xl font-semibold tracking-tight mt-1">{fmtMoney(owing)}</p>
        <p className="text-[11px] text-muted-foreground mt-1">across {count} invoice{count === 1 ? "" : "s"}</p>
      </div>
    </header>
  );
}

function Skeleton() {
  return (
    <>
      <Header owing={0} count={0} />
      <div className="space-y-3">
        {[0,1,2].map((i) => <div key={i} className="glass rounded-2xl h-24 animate-pulse" />)}
      </div>
    </>
  );
}

function EmptyState() {
  return (
    <div className="glass-strong rounded-2xl p-8 text-center">
      <span className="mx-auto h-12 w-12 rounded-2xl glass grid place-items-center text-[var(--primary)]">
        <Wallet className="h-5 w-5" />
      </span>
      <p className="text-sm font-semibold mt-3">No invoices yet</p>
      <p className="text-xs text-muted-foreground mt-1">Invoices will appear here once issued.</p>
    </div>
  );
}

function InvoicesList() {
  const { token } = Route.useParams();
  const load = useServerFn(getCustomerPortalInvoices);
  const invoices = useSuspenseQuery({
    queryKey: ["portal-invoices", token],
    queryFn: () => load({ data: { token } }),
    staleTime: 30_000,
  }).data ?? [];

  const totalOwing = invoices.reduce((sum, i) => {
    const paid = !!i.paid_at || i.status === "paid";
    return paid ? sum : sum + Math.max(0, Number(i.balance_due ?? i.total ?? 0));
  }, 0);

  return (
    <>
      <Header owing={totalOwing} count={invoices.length} />
      {!invoices.length ? <EmptyState /> : (
        <ul className="space-y-3">
          {invoices.map((i) => {
            const paid = !!i.paid_at || i.status === "paid";
            const owing = Math.max(0, Number(i.balance_due ?? i.total ?? 0));
            return (
              <li key={i.id} className="glass-strong rounded-2xl p-4 border hairline">
                <div className="flex items-start gap-3">
                  <span className={`h-10 w-10 rounded-xl grid place-items-center shrink-0 ${paid ? "bg-emerald-500/15 text-emerald-400" : "glass text-[var(--primary)]"}`}>
                    {paid ? <CheckCircle2 className="h-5 w-5" /> : <Clock className="h-5 w-5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold truncate">{i.number ?? "Invoice"}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Issued {fmtDate(i.created_at)}
                      {i.due_date && <> · Due {fmtDate(i.due_date)}</>}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-base font-semibold tracking-tight">{fmtMoney(i.total)}</p>
                    <p className={`text-[11px] mt-0.5 ${paid ? "text-emerald-400" : owing > 0 ? "text-[var(--primary)]" : "text-muted-foreground"}`}>
                      {paid ? "Paid" : owing > 0 ? `${fmtMoney(owing)} owing` : "Awaiting"}
                    </p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
