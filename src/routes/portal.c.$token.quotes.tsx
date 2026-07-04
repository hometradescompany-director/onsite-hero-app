import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Suspense } from "react";
import { getCustomerPortalQuotes } from "@/modules/customer-portal/lib/portal.functions";

export const Route = createFileRoute("/portal/c/$token/quotes")({
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  component: () => (
    <Suspense fallback={<div className="text-sm text-muted-foreground">Loading…</div>}>
      <QuotesList />
    </Suspense>
  ),
});

const fmtMoney = (n: number) => `$${Number(n).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

const statusLabel: Record<string, string> = {
  sent: "Awaiting review",
  viewed: "Awaiting your decision",
  changes_requested: "Changes requested",
  accepted: "Accepted",
  declined: "Declined",
  superseded: "Superseded",
  expired: "Expired",
};

function QuotesList() {
  const { token } = Route.useParams();
  const load = useServerFn(getCustomerPortalQuotes);
  const quotes = useSuspenseQuery({
    queryKey: ["portal-quotes", token],
    queryFn: () => load({ data: { token } }),
    staleTime: 30_000,
  }).data ?? [];

  if (!quotes.length) {
    return <p className="text-sm text-muted-foreground">No quotes on record yet.</p>;
  }

  return (
    <ul className="space-y-3">
      {quotes.map((q) => {
        const canOpen = !!q.public_token;
        const inner = (
          <div className="rounded-2xl border border-border bg-[var(--surface)] p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">{q.title}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {q.number ?? "Quote"} · {statusLabel[q.status] ?? q.status}
                </p>
              </div>
              <p className="text-sm font-semibold whitespace-nowrap">{fmtMoney(q.total)}</p>
            </div>
            {canOpen && (
              <p className="text-[11px] text-[var(--primary)] mt-3 font-medium">Open interactive quote →</p>
            )}
          </div>
        );
        return (
          <li key={q.id}>
            {canOpen ? (
              <Link to="/portal/quote/$publicToken" params={{ publicToken: q.public_token! } as any}>
                {inner}
              </Link>
            ) : inner}
          </li>
        );
      })}
    </ul>
  );
}
