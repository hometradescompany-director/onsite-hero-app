import { createFileRoute } from "@tanstack/react-router";
import { useStore, store, fmtMoney } from "@/lib/store";
import { Check } from "lucide-react";

export const Route = createFileRoute("/portal/$customerId/quotes")({ component: PortalQuotes });

function PortalQuotes() {
  const { customerId } = Route.useParams();
  const quotes = useStore((s) => s.quotes.filter((q) => q.customerId === customerId));

  const accept = (id: string) => {
    store.set((s) => ({ ...s, quotes: s.quotes.map((q) => q.id === id ? { ...q, status: "Accepted" as const } : q) }));
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Your quotes</h2>
        <p className="text-xs text-muted-foreground">Review, then accept to lock in your spot.</p>
      </div>

      {quotes.length === 0 && <p className="text-sm text-muted-foreground">No quotes yet.</p>}

      {quotes.map((q) => {
        const total = q.lines.reduce((a, l) => a + l.qty * l.price, 0);
        const deposit = Math.round(total * (q.depositPct / 100));
        return (
          <article key={q.id} className="rounded-2xl bg-[var(--surface)] border border-border shadow-card p-5 space-y-4">
            <header className="flex items-start justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{q.number} · {q.category}</p>
                <p className="text-2xl font-semibold mt-1">{fmtMoney(total)}</p>
                <p className="text-[11px] text-muted-foreground">Deposit to start: {fmtMoney(deposit)} ({q.depositPct}%)</p>
              </div>
              <span className={`text-[11px] font-medium px-2 py-1 rounded-full ${q.status === "Accepted" ? "bg-[var(--success)]/15 text-[var(--success)]" : q.status === "Sent" ? "bg-[var(--primary)]/15 text-[var(--primary)]" : "bg-[var(--muted)] text-muted-foreground"}`}>
                {q.status}
              </span>
            </header>

            <div className="divide-y divide-border border-y border-border">
              {q.lines.map((l, i) => (
                <div key={i} className="py-2 flex items-center justify-between text-sm">
                  <span className="pr-3">{l.description} {l.qty > 1 && <span className="text-muted-foreground">× {l.qty}</span>}</span>
                  <span className="font-medium tabular-nums">{fmtMoney(l.qty * l.price)}</span>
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
