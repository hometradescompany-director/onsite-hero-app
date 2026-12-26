import { pageHead } from "@/lib/site";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useStore, fmtMoney, customerById } from "@/lib/store";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { FileText, Plus } from "lucide-react";

export const Route = createFileRoute("/_app/quotes/")({
  head: () => pageHead("Quotes", "List of quotes with their status and totals."), component: QuotesPage });

function QuotesPage() {
  const quotes = useStore((s) => s.quotes);
  return (
    <div>
      <PageHeader
        title="Quotes"
        subtitle={`${quotes.length} total`}
        right={
          <Link to="/quotes/new" className="grid place-items-center h-9 w-9 rounded-full gradient-primary text-primary-foreground shadow-glow">
            <Plus className="h-5 w-5" />
          </Link>
        }
      />
      <div className="px-4 pt-3 space-y-2">
        {quotes.length === 0 ? (
          <div className="surface rounded-2xl border border-dashed border-border p-8 text-center">
            <FileText className="h-8 w-8 mx-auto text-muted-foreground" />
            <p className="text-sm text-muted-foreground mt-2">No quotes yet.</p>
            <Link to="/quotes/new" className="inline-block mt-3 px-4 py-2 rounded-xl gradient-primary text-primary-foreground text-sm font-semibold">Create first quote</Link>
          </div>
        ) : quotes.map((q) => {
          const c = customerById(q.customerId);
          const total = q.lines.reduce((a, l) => a + l.qty * l.price, 0);
          return (
            <Link to="/quotes/$id" params={{ id: q.id }} key={q.id} className="block surface rounded-2xl p-3.5 border border-border shadow-card">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-semibold">{q.number} <span className="text-muted-foreground font-normal">· {q.category}</span></p>
                  <p className="text-xs text-muted-foreground mt-0.5">{c?.name}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold">{fmtMoney(total)}</p>
                  <StatusBadge tone={q.status === "Accepted" ? "success" : q.status === "Sent" ? "info" : q.status === "Declined" ? "destructive" : "muted"}>{q.status}</StatusBadge>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
