// Portal Quotes — Mission Control glassmorphism.
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Suspense } from "react";
import { FileText, ArrowRight, Clock, CheckCircle2, XCircle, AlertCircle } from "lucide-react";
import { getCustomerPortalQuotes } from "@/modules/customer-portal/lib/portal.functions";

export const Route = createFileRoute("/portal/c/$token/quotes")({
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  component: () => (
    <Suspense fallback={<Skeleton />}>
      <QuotesList />
    </Suspense>
  ),
});

const fmtMoney = (n: number) => `$${Number(n).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

const statusMeta: Record<string, { label: string; tone: string; icon: any }> = {
  sent:               { label: "Awaiting review",     tone: "text-[var(--primary)]",           icon: Clock },
  viewed:             { label: "Awaiting decision",   tone: "text-[var(--primary)]",           icon: AlertCircle },
  changes_requested:  { label: "Changes requested",   tone: "text-[var(--warning)]",           icon: AlertCircle },
  accepted:           { label: "Accepted",            tone: "text-emerald-400",                icon: CheckCircle2 },
  declined:           { label: "Declined",            tone: "text-[var(--destructive)]",       icon: XCircle },
  superseded:         { label: "Superseded",          tone: "text-muted-foreground",           icon: Clock },
  expired:            { label: "Expired",             tone: "text-muted-foreground",           icon: Clock },
};

function Header({ count }: { count: number }) {
  return (
    <header className="mb-4">
      <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Quotes</p>
      <div className="flex items-baseline justify-between gap-3 mt-0.5">
        <h1 className="text-xl font-semibold">Your proposals</h1>
        <span className="text-[10px] uppercase tracking-widest text-signal glass px-2 py-1 rounded-full inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--primary)] pulse-ring" />
          {count} on file
        </span>
      </div>
    </header>
  );
}

function Skeleton() {
  return (
    <>
      <Header count={0} />
      <div className="space-y-3">
        {[0,1,2].map((i) => (
          <div key={i} className="glass rounded-2xl h-24 animate-pulse" />
        ))}
      </div>
    </>
  );
}

function EmptyState() {
  return (
    <div className="glass-strong rounded-2xl p-8 text-center">
      <span className="mx-auto h-12 w-12 rounded-2xl glass grid place-items-center text-[var(--primary)]">
        <FileText className="h-5 w-5" />
      </span>
      <p className="text-sm font-semibold mt-3">No quotes yet</p>
      <p className="text-xs text-muted-foreground mt-1">New proposals from your tradesperson will land here.</p>
    </div>
  );
}

function QuotesList() {
  const { token } = Route.useParams();
  const load = useServerFn(getCustomerPortalQuotes);
  const quotes = useSuspenseQuery({
    queryKey: ["portal-quotes", token],
    queryFn: () => load({ data: { token } }),
    staleTime: 30_000,
  }).data ?? [];

  return (
    <>
      <Header count={quotes.length} />
      {!quotes.length ? <EmptyState /> : (
        <ul className="space-y-3">
          {quotes.map((q) => {
            const canOpen = !!q.public_token;
            const meta = statusMeta[q.status] ?? { label: q.status, tone: "text-muted-foreground", icon: Clock };
            const Icon = meta.icon;
            const card = (
              <div className="glass-strong rounded-2xl p-4 border hairline transition-transform active:scale-[0.99]">
                <div className="flex items-start gap-3">
                  <span className="h-10 w-10 rounded-xl glass grid place-items-center text-[var(--primary)] shrink-0">
                    <FileText className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold truncate">{q.title}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                      {q.number ?? "Quote"}
                    </p>
                    <p className={`text-[11px] mt-1.5 inline-flex items-center gap-1 ${meta.tone}`}>
                      <Icon className="h-3 w-3" /> {meta.label}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-base font-semibold tracking-tight">{fmtMoney(q.total)}</p>
                    {canOpen && (
                      <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-[var(--primary)]">
                        Open <ArrowRight className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
            return (
              <li key={q.id}>
                {canOpen ? (
                  <Link to="/portal/quote/$publicToken" params={{ publicToken: q.public_token! } as any}>
                    {card}
                  </Link>
                ) : card}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
