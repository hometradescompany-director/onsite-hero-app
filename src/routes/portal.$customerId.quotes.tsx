import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useStore, store, fmtMoney as fmtMoneyDemo } from "@/lib/store";
import { Check, ArrowRight } from "lucide-react";
import { listQuotesForCustomer, fmtMoney, type QuoteRow } from "@/lib/quotes-db";

export const Route = createFileRoute("/portal/$customerId/quotes")({ component: PortalQuotes });

function PortalQuotes() {
  const { customerId } = Route.useParams();
  const demoQuotes = useStore((s) => s.quotes.filter((q) => q.customerId === customerId));
  const [liveQuotes, setLiveQuotes] = useState<QuoteRow[]>([]);
  const [loadingLive, setLoadingLive] = useState(true);

  useEffect(() => {
    listQuotesForCustomer(customerId)
      .then(setLiveQuotes)
      .catch(() => setLiveQuotes([]))
      .finally(() => setLoadingLive(false));
  }, [customerId]);

  const accept = (id: string) => {
    store.set((s) => ({ ...s, quotes: s.quotes.map((q) => q.id === id ? { ...q, status: "Accepted" as const } : q) }));
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold">Your quotes</h2>
        <p className="text-xs text-muted-foreground">Review, then accept to lock in your spot.</p>
      </div>

      {/* Live (DB) interactive quotes */}
      {!loadingLive && liveQuotes.length > 0 && (
        <section className="space-y-2">
          {liveQuotes.map((q) => (
            <Link
              key={q.id}
              to="/portal/$customerId/quotes/$quoteId"
              params={{ customerId, quoteId: q.id }}
              className="block rounded-2xl bg-[var(--surface)] border border-border shadow-card p-4 hover:border-primary/40 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{q.number} · {q.category ?? "Project"}</p>
                  <p className="text-base font-semibold mt-0.5 truncate">{q.title}</p>
                  <p className="text-xs text-muted-foreground mt-1">Interactive quote · open to review, comment, or accept</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-lg font-semibold tabular-nums">{fmtMoney(Number(q.total))}</p>
                  <span className="text-[11px] text-primary inline-flex items-center gap-1">Open <ArrowRight className="h-3 w-3" /></span>
                </div>
              </div>
            </Link>
          ))}
        </section>
      )}

      {/* Demo store quotes (legacy preview) */}
      {demoQuotes.length === 0 && liveQuotes.length === 0 && !loadingLive && (
        <p className="text-sm text-muted-foreground">No quotes yet.</p>
      )}

      {demoQuotes.map((q) => {
        const total = q.lines.reduce((a, l) => a + l.qty * l.price, 0);
        const deposit = Math.round(total * (q.depositPct / 100));
        return (
          <article key={q.id} className="rounded-2xl bg-[var(--surface)] border border-border shadow-card p-5 space-y-4">
            <header className="flex items-start justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{q.number} · {q.category}</p>
                <p className="text-2xl font-semibold mt-1">{fmtMoneyDemo(total)}</p>
                <p className="text-[11px] text-muted-foreground">Deposit to start: {fmtMoneyDemo(deposit)} ({q.depositPct}%)</p>
              </div>
              <span className={`text-[11px] font-medium px-2 py-1 rounded-full ${q.status === "Accepted" ? "bg-[var(--success)]/15 text-[var(--success)]" : q.status === "Sent" ? "bg-[var(--primary)]/15 text-[var(--primary)]" : "bg-[var(--muted)] text-muted-foreground"}`}>
                {q.status}
              </span>
            </header>

            <div className="divide-y divide-border border-y border-border">
              {q.lines.map((l, i) => (
                <div key={i} className="py-2 flex items-center justify-between text-sm">
                  <span className="pr-3">{l.description} {l.qty > 1 && <span className="text-muted-foreground">× {l.qty}</span>}</span>
                  <span className="font-medium tabular-nums">{fmtMoneyDemo(l.qty * l.price)}</span>
                </div>
              ))}
            </div>

            <Section title="What's included" body={q.included} />
            <Section title="Conditions" body={q.conditions} />
            <Section title="Warranty & limits" body={q.warranty} />

            {q.status !== "Accepted" && q.status !== "Declined" && (
              <button
                onClick={() => accept(q.id)}
                className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl gradient-primary text-primary-foreground text-sm font-semibold shadow-glow"
              >
                <Check className="h-4 w-4" /> Accept quote
              </button>
            )}
            {q.status === "Accepted" && (
              <p className="text-center text-xs text-[var(--success)] font-medium">✓ Accepted — we'll be in touch about deposit & scheduling.</p>
            )}
          </article>
        );
      })}
    </div>
  );
}

function Section({ title, body }: { title: string; body: string }) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1">{title}</p>
      <p className="text-sm leading-relaxed">{body}</p>
    </div>
  );
}
