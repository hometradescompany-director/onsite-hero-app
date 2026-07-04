import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Suspense } from "react";
import { getCustomerPortalInvoices } from "@/modules/customer-portal/lib/portal.functions";

export const Route = createFileRoute("/portal/c/$token/invoices")({
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  component: () => (
    <Suspense fallback={<div className="text-sm text-muted-foreground">Loading…</div>}>
      <InvoicesList />
    </Suspense>
  ),
});

const fmtMoney = (n: number | null) => `$${Number(n ?? 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
const fmtDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—";

function InvoicesList() {
  const { token } = Route.useParams();
  const load = useServerFn(getCustomerPortalInvoices);
  const invoices = useSuspenseQuery({
    queryKey: ["portal-invoices", token],
    queryFn: () => load({ data: { token } }),
    staleTime: 30_000,
  }).data ?? [];

  if (!invoices.length) {
    return <p className="text-sm text-muted-foreground">No invoices on record yet.</p>;
  }

  return (
    <ul className="space-y-3">
      {invoices.map((i) => {
        const paid = !!i.paid_at || i.status === "paid";
        const owing = Math.max(0, Number(i.balance_due ?? i.total ?? 0));
        return (
          <li key={i.id} className="rounded-2xl border border-border bg-[var(--surface)] p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">{i.number ?? "Invoice"}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Issued {fmtDate(i.created_at)}
                  {i.due_date && <> · Due {fmtDate(i.due_date)}</>}
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold">{fmtMoney(i.total)}</p>
                <p className={`text-[11px] mt-0.5 ${paid ? "text-emerald-500" : owing > 0 ? "text-[var(--primary)]" : "text-muted-foreground"}`}>
                  {paid ? "Paid" : owing > 0 ? `${fmtMoney(owing)} owing` : "Awaiting"}
                </p>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
