import { pageHead } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useStore, customerById, fmtMoney } from "@/lib/store";
import { MESSAGE_TEMPLATES, fillTemplate } from "@/lib/templates";
import { PageHeader } from "@/components/PageHeader";
import { Copy, MessageSquare, Phone } from "lucide-react";

export const Route = createFileRoute("/_app/more/messages")({
  head: () => pageHead("Messages", "Message threads grouped by customer."), component: MessagesPage });

function MessagesPage() {
  const customers = useStore((s) => s.customers);
  const jobs = useStore((s) => s.jobs);
  const [tplId, setTplId] = useState(MESSAGE_TEMPLATES[0].id);
  const [customerId, setCustomerId] = useState(customers[0]?.id ?? "");
  const [job, setJob] = useState("today's job");
  const [depositPct, setDepositPct] = useState("25");
  const [deposit, setDeposit] = useState("450");
  const [newDate, setNewDate] = useState("Wed 10am");
  const [reason, setReason] = useState("a scheduling conflict");
  const [ref, setRef] = useState("INV-2031");

  const tpl = MESSAGE_TEMPLATES.find((t) => t.id === tplId)!;
  const c = customerById(customerId);
  const out = fillTemplate(tpl.body, {
    name: c?.name?.split(" ")[0] ?? "there",
    job,
    depositPct,
    deposit: deposit.includes("$") ? deposit : fmtMoney(Number(deposit) || 0),
    newDate,
    reason,
    ref,
  });

  const copy = () => navigator.clipboard?.writeText(out);

  return (
    <div>
      <PageHeader title="Quick messages" subtitle="Pre-built scripts" back="/more" />
      <div className="px-4 pt-4 space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {MESSAGE_TEMPLATES.map((t) => (
            <button key={t.id} onClick={() => setTplId(t.id)}
              className={`text-left rounded-2xl p-3 border transition ${tplId === t.id ? "gradient-primary text-primary-foreground border-transparent shadow-glow" : "surface border-border"}`}>
              <p className="text-sm font-semibold">{t.title}</p>
              <p className={`text-[11px] mt-0.5 ${tplId === t.id ? "text-primary-foreground/80" : "text-muted-foreground"}`}>{t.description}</p>
            </button>
          ))}
        </div>

        <div className="surface rounded-2xl p-4 border border-border shadow-card space-y-2">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Fill in</p>
          <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-input border border-border text-sm">
            {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={job} onChange={(e) => setJob(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-input border border-border text-sm">
            <option value="today's job">today's job</option>
            {jobs.map((j) => <option key={j.id} value={j.title}>{j.title}</option>)}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input value={depositPct} onChange={(e) => setDepositPct(e.target.value)} placeholder="Deposit %" className="px-3 py-2.5 rounded-xl bg-input border border-border text-sm" />
            <input value={deposit} onChange={(e) => setDeposit(e.target.value)} placeholder="Deposit $" className="px-3 py-2.5 rounded-xl bg-input border border-border text-sm" />
          </div>
          <input value={newDate} onChange={(e) => setNewDate(e.target.value)} placeholder="New date / ETA" className="w-full px-3 py-2.5 rounded-xl bg-input border border-border text-sm" />
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason" className="w-full px-3 py-2.5 rounded-xl bg-input border border-border text-sm" />
          <input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Payment ref" className="w-full px-3 py-2.5 rounded-xl bg-input border border-border text-sm" />
        </div>

        <div className="surface-elevated rounded-2xl p-4 border border-border shadow-card whitespace-pre-wrap text-sm leading-relaxed">{out}</div>

        <div className="grid grid-cols-3 gap-2">
          <button onClick={copy} className="inline-flex items-center justify-center gap-1.5 py-3 rounded-xl bg-secondary border border-border text-sm font-semibold"><Copy className="h-4 w-4" /> Copy</button>
          <a href={`sms:${c?.phone ?? ""}?body=${encodeURIComponent(out)}`} className="inline-flex items-center justify-center gap-1.5 py-3 rounded-xl gradient-primary text-primary-foreground text-sm font-semibold"><MessageSquare className="h-4 w-4" /> Text</a>
          <a href={`tel:${c?.phone ?? ""}`} className="inline-flex items-center justify-center gap-1.5 py-3 rounded-xl bg-secondary border border-border text-sm font-semibold"><Phone className="h-4 w-4" /> Call</a>
        </div>
      </div>
    </div>
  );
}
