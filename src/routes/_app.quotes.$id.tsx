import { pageHead } from "@/lib/site";
import { createFileRoute, notFound, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { useStore, store, customerById, fmtMoney, uid } from "@/lib/store";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { CheckCircle2, FileText, Send, Trash2, Sparkles } from "lucide-react";
import {
  ImproveQuoteWordingDialog,
  type QuoteSections,
} from "@/modules/trade-assistant/tools/improve-quote-wording";
import { recordEvent } from "@/modules/steward";
import { PermissionButton } from "@/modules/permissions";

export const Route = createFileRoute("/_app/quotes/$id")({
  head: () => pageHead("Quote record", "One quote's line items, totals and status."),
  component: QuoteDetail,
  loader: ({ params }) => {
    const q = store.get().quotes.find((x) => x.id === params.id);
    if (!q) throw notFound();
    return q;
  },
});

function QuoteDetail() {
  const { id } = Route.useParams();
  const router = useRouter();
  const q = useStore((s) => s.quotes.find((x) => x.id === id))!;
  const c = customerById(q.customerId);
  const total = q.lines.reduce((a, l) => a + l.qty * l.price, 0);
  const deposit = total * q.depositPct / 100;
  const [assistantOpen, setAssistantOpen] = useState(false);

  const setStatus = (status: typeof q.status) => {
    if (status === q.status) return;
    const from = q.status;
    store.set((s) => ({ ...s, quotes: s.quotes.map((x) => x.id === id ? { ...x, status } : x) }));
    const name = status === "Sent" ? "quote.sent" : status === "Accepted" ? "quote.accepted" : status === "Declined" ? "quote.declined" : "quote.status_changed";
    recordEvent({ name, pillar: "operations", cellKind: "quote", cellId: id, payload: { number: q.number, from, to: status, total } });
  };

  const applyImprovedWording = (improved: QuoteSections) => {
    store.set((s) => ({
      ...s,
      quotes: s.quotes.map((x) => x.id === id ? { ...x, ...improved } : x),
    }));
  };

  const convertToInvoice = () => {
    const number = `INV-${2100 + store.get().invoices.length + 1}`;
    const invId = uid();
    store.set((s) => ({
      ...s,
      invoices: [{ id: invId, number, customerId: q.customerId, quoteId: q.id, amount: total, depositPaid: 0, paid: false, createdAt: Date.now() }, ...s.invoices],
    }));
    recordEvent({ name: "invoice.issued", pillar: "operations", cellKind: "invoice", cellId: invId, payload: { number, customerId: q.customerId, quoteId: q.id, amount: total } });
    router.navigate({ to: "/more/invoices" });
  };

  return (
    <div>
      <PageHeader title={q.number} subtitle={`${q.category} · ${c?.name ?? ""}`} back="/quotes" />
      <div className="px-4 pt-4 space-y-4">
        <div className="surface rounded-2xl p-4 border border-border shadow-card">
          <div className="flex items-center justify-between">
            <StatusBadge tone={q.status === "Accepted" ? "success" : q.status === "Sent" ? "info" : q.status === "Declined" ? "destructive" : "muted"}>{q.status}</StatusBadge>
            <p className="text-2xl font-semibold">{fmtMoney(total)}</p>
          </div>
          <p className="text-xs text-muted-foreground mt-1 text-right">Deposit {fmtMoney(deposit)} ({q.depositPct}%)</p>
          <div className="grid grid-cols-4 gap-1.5 mt-3">
            {(["Draft", "Sent", "Accepted", "Declined"] as const).map((st) => (
              <button key={st} onClick={() => setStatus(st)}
                className={`text-[10px] font-medium py-2 rounded-lg border ${q.status === st ? "gradient-primary text-primary-foreground border-transparent" : "bg-secondary border-border text-muted-foreground"}`}>
                {st}
              </button>
            ))}
          </div>
        </div>

        <Block title="Line items">
          {q.lines.map((l, i) => (
            <div key={i} className="flex items-start justify-between surface rounded-xl p-3 border border-border">
              <div className="min-w-0 pr-3">
                <p className="text-sm font-medium">{l.description}</p>
                <p className="text-[11px] text-muted-foreground">{l.qty} × {fmtMoney(l.price)}</p>
              </div>
              <p className="text-sm font-semibold whitespace-nowrap">{fmtMoney(l.qty * l.price)}</p>
            </div>
          ))}
        </Block>

        <button
          onClick={() => setAssistantOpen(true)}
          className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl border border-primary/40 bg-primary/5 text-primary text-sm font-semibold"
        >
          <Sparkles className="h-4 w-4" /> Improve wording with assistant
        </button>

        <Block title="What's included"><Body text={q.included} /></Block>
        <Block title="Conditions"><Body text={q.conditions} /></Block>
        <Block title="Warranty & limits"><Body text={q.warranty} /></Block>

        <div className="grid grid-cols-2 gap-2">
          <PermissionButton
            permission="quote.send"
            entityType="quote"
            entityId={id}
            approvalReason={`Send quote ${q.number} (${fmtMoney(total)})`}
            onAction={() => setStatus("Sent")}
            className="inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-secondary border border-border text-sm font-semibold"
          ><Send className="h-4 w-4" /> Mark sent</PermissionButton>
          <PermissionButton
            permission="quote.update"
            entityType="quote"
            entityId={id}
            onAction={() => setStatus("Accepted")}
            className="inline-flex items-center justify-center gap-2 py-3 rounded-xl gradient-primary text-primary-foreground text-sm font-semibold"
          ><CheckCircle2 className="h-4 w-4" /> Accept</PermissionButton>
        </div>
        <PermissionButton
          permission="invoice.create"
          entityType="quote"
          entityId={id}
          onAction={convertToInvoice}
          className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-secondary border border-border text-sm font-semibold"
        ><FileText className="h-4 w-4 text-primary" /> Convert to invoice</PermissionButton>


        <button onClick={() => { if (confirm("Delete quote?")) { store.set((s) => ({ ...s, quotes: s.quotes.filter((x) => x.id !== id) })); recordEvent({ name: "quote.deleted", pillar: "operations", cellKind: "quote", cellId: id, payload: { number: q.number } }); router.navigate({ to: "/quotes" }); } }}
          className="w-full text-sm text-destructive py-3 inline-flex items-center justify-center gap-2"><Trash2 className="h-4 w-4" /> Delete</button>
      </div>

      <ImproveQuoteWordingDialog
        open={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        original={{ included: q.included, conditions: q.conditions, warranty: q.warranty }}
        context={{
          quoteNumber: q.number,
          category: q.category,
          customerName: c?.name,
          lineItems: q.lines,
          total,
        }}
        onAccept={applyImprovedWording}
      />
    </div>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-xs uppercase tracking-wider text-muted-foreground mb-2 px-1">{title}</h2>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

function Body({ text }: { text: string }) {
  return <div className="surface rounded-xl p-3 border border-border text-sm whitespace-pre-wrap leading-relaxed">{text || <span className="text-muted-foreground">—</span>}</div>;
}
