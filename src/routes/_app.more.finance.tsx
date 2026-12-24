import { pageHead } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import {
  store, useStore, uid, fmtMoney, fmtDate, customerById,
  type FinanceTxn, type FinanceMatchStatus, type FinancePaymentMethod,
} from "@/lib/store";
import {
  Banknote, Upload, Plus, Link2, FileSpreadsheet, Copy, CheckCircle2,
  AlertCircle, Wallet, Receipt, MessageSquareText, Lock,
} from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/more/finance")({
  head: () => pageHead("Finance hub", "Bank imports, payment matching, deposits and invoices in one place."), component: FinanceHubPage });

type Tab = "overview" | "import" | "match" | "deposits" | "invoices" | "templates";

function FinanceHubPage() {
  const [tab, setTab] = useState<Tab>("overview");
  const txns = useStore((s) => s.financeTxns);
  const invoices = useStore((s) => s.invoices);
  const jobs = useStore((s) => s.jobs);

  const stats = useMemo(() => {
    const inflow = txns.filter((t) => t.amount > 0).reduce((a, t) => a + t.amount, 0);
    const unmatched = txns.filter((t) => t.status === "unmatched" || t.status === "review").length;
    const depositsDue = jobs.reduce((a, j) => a + Math.max(0, (j.depositRequired ?? 0) - (j.depositReceived ?? 0)), 0);
    const invoicesDue = invoices.filter((i) => !i.paid).reduce((a, i) => a + (i.amount - i.depositPaid), 0);
    return { inflow, unmatched, depositsDue, invoicesDue };
  }, [txns, jobs, invoices]);

  return (
    <div>
      <PageHeader title="Finance hub" subtitle="ANNA Business · CSV / manual import" back="/more" />

      <div className="px-4 pt-4 space-y-4">
        <AnnaCard />

        <div className="grid grid-cols-2 gap-2">
          <StatCard label="Money in (all time)" value={fmtMoney(stats.inflow)} icon={Wallet} tone="success" />
          <StatCard label="Unmatched / review" value={String(stats.unmatched)} icon={AlertCircle} tone="warning" />
          <StatCard label="Deposits outstanding" value={fmtMoney(stats.depositsDue)} icon={Banknote} tone="info" />
          <StatCard label="Invoices unpaid" value={fmtMoney(stats.invoicesDue)} icon={Receipt} tone="info" />
        </div>

        <div className="flex gap-2 overflow-x-auto -mx-4 px-4 pb-1 no-scrollbar">
          {([
            ["overview", "Overview"],
            ["import", "Import"],
            ["match", "Matching"],
            ["deposits", "Deposits"],
            ["invoices", "Invoices"],
            ["templates", "Messages"],
          ] as [Tab, string][]).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                tab === k
                  ? "gradient-primary text-primary-foreground border-transparent shadow-glow"
                  : "bg-secondary border-border text-secondary-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "overview" && <OverviewTab />}
        {tab === "import" && <ImportTab />}
        {tab === "match" && <MatchingTab />}
        {tab === "deposits" && <DepositsTab />}
        {tab === "invoices" && <InvoicesTab />}
        {tab === "templates" && <TemplatesTab />}
      </div>
    </div>
  );
}

/* ---------------- ANNA card ---------------- */

function AnnaCard() {
  return (
    <section className="surface rounded-2xl p-4 border border-border shadow-card">
      <div className="flex items-start gap-3">
        <div className="grid place-items-center h-11 w-11 rounded-xl gradient-primary text-primary-foreground shadow-glow">
          <Banknote className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-semibold">ANNA Business</p>
            <StatusBadge tone="warning">CSV / Manual</StatusBadge>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Import statements and log payments by hand. Live bank sync is not active yet.
          </p>
        </div>
      </div>
      <button
        disabled
        className="mt-3 w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/40 text-muted-foreground py-2.5 text-sm font-semibold cursor-not-allowed"
      >
        <Lock className="h-4 w-4" />
        Connect ANNA Business
      </button>
      <p className="text-[11px] text-muted-foreground mt-2 leading-relaxed">
        Direct ANNA Business syncing will be enabled once API, Open Banking, or supported accounting integration access is confirmed.
      </p>
    </section>
  );
}

function StatCard({ label, value, icon: Icon, tone }: { label: string; value: string; icon: any; tone: "success" | "warning" | "info" }) {
  const toneRing = tone === "success" ? "text-success" : tone === "warning" ? "text-warning" : "text-info";
  return (
    <div className="surface rounded-2xl p-3 border border-border shadow-card">
      <div className="flex items-center gap-2">
        <Icon className={`h-4 w-4 ${toneRing}`} />
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
      </div>
      <p className="text-lg font-semibold mt-1">{value}</p>
    </div>
  );
}

/* ---------------- Overview ---------------- */

function OverviewTab() {
  const txns = useStore((s) => s.financeTxns);
  const recent = [...txns].sort((a, b) => b.date - a.date).slice(0, 6);
  return (
    <section className="surface rounded-2xl p-4 border border-border shadow-card">
      <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Recent transactions</p>
      {recent.length === 0 ? (
        <p className="text-sm text-muted-foreground">No transactions yet. Import a CSV or add one manually.</p>
      ) : (
        <ul className="divide-y divide-border">
          {recent.map((t) => <TxnRow key={t.id} t={t} />)}
        </ul>
      )}
    </section>
  );
}

function TxnRow({ t }: { t: FinanceTxn }) {
  const c = t.customerId ? customerById(t.customerId) : undefined;
  return (
    <li className="py-2.5 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-medium truncate">{t.party}</p>
        <p className="text-[11px] text-muted-foreground truncate">
          {fmtDate(t.date)} · {t.method ?? "—"}{t.reference ? ` · ${t.reference}` : ""}{c ? ` · ${c.name}` : ""}
        </p>
      </div>
      <div className="text-right">
        <p className={`text-sm font-semibold ${t.amount >= 0 ? "text-success" : "text-destructive"}`}>
          {t.amount >= 0 ? "+" : "−"}{fmtMoney(Math.abs(t.amount))}
        </p>
        <MatchBadge status={t.status} />
      </div>
    </li>
  );
}

function MatchBadge({ status }: { status: FinanceMatchStatus }) {
  const map: Record<FinanceMatchStatus, { tone: any; label: string }> = {
    matched: { tone: "success", label: "Matched" },
    partial: { tone: "info", label: "Partial" },
    unmatched: { tone: "muted", label: "Unmatched" },
    review: { tone: "warning", label: "Needs review" },
  };
  const { tone, label } = map[status];
  return <StatusBadge tone={tone}>{label}</StatusBadge>;
}

/* ---------------- Import (CSV + manual) ---------------- */

function ImportTab() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [adding, setAdding] = useState(false);

  const onFile = async (file: File) => {
    const text = await file.text();
    const rows = parseCsv(text);
    if (rows.length === 0) { toast.error("CSV looks empty"); return; }
    const header = rows[0].map((h) => h.toLowerCase().trim());
    const idx = (k: string) => header.findIndex((h) => h.includes(k));
    const di = idx("date"), ai = idx("amount"), pi = Math.max(idx("payee"), idx("payer"), idx("name"), idx("party")),
      desc = Math.max(idx("description"), idx("memo")), ref = idx("ref");
    const now = Date.now();
    const txns: FinanceTxn[] = rows.slice(1).filter((r) => r.length > 1).map((r) => ({
      id: uid(),
      date: parseDate(r[di]) ?? now,
      amount: parseFloat((r[ai] ?? "0").replace(/[^0-9.\-]/g, "")) || 0,
      party: (pi >= 0 ? r[pi] : "Unknown") || "Unknown",
      description: desc >= 0 ? r[desc] : undefined,
      reference: ref >= 0 ? r[ref] : undefined,
      method: "Bank transfer",
      status: "unmatched",
      source: "csv",
      createdAt: now,
    }));
    store.set((s) => ({ ...s, financeTxns: [...txns, ...s.financeTxns] }));
    toast.success(`Imported ${txns.length} transactions`);
  };

  return (
    <div className="space-y-3">
      <section
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files?.[0];
          if (f) onFile(f);
        }}
        className="surface rounded-2xl p-5 border border-dashed border-border shadow-card text-center"
      >
        <div className="mx-auto grid place-items-center h-11 w-11 rounded-xl gradient-primary text-primary-foreground shadow-glow mb-2">
          <FileSpreadsheet className="h-5 w-5" />
        </div>
        <p className="text-sm font-semibold">Import ANNA CSV export</p>
        <p className="text-[11px] text-muted-foreground mt-1">Drag a CSV here, or pick a file. Expected columns: date, amount, payer/payee, description, reference.</p>
        <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }} />
        <button onClick={() => fileRef.current?.click()}
          className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-xl gradient-primary text-primary-foreground text-sm font-semibold shadow-glow">
          <Upload className="h-4 w-4" /> Choose CSV
        </button>
      </section>

      {adding ? (
        <ManualTxnForm onClose={() => setAdding(false)} />
      ) : (
        <button onClick={() => setAdding(true)}
          className="w-full flex items-center justify-center gap-2 rounded-2xl border border-border bg-secondary py-3 text-sm font-semibold">
          <Plus className="h-4 w-4" /> Add transaction manually
        </button>
      )}

      <RecentImported />
    </div>
  );
}

function RecentImported() {
  const txns = useStore((s) => s.financeTxns);
  const recent = [...txns].sort((a, b) => b.createdAt - a.createdAt).slice(0, 8);
  if (recent.length === 0) return null;
  return (
    <section className="surface rounded-2xl p-4 border border-border shadow-card">
      <p className="text-xs uppercase tracking-wider text-muted-foreground mb-1">Latest entries</p>
      <ul className="divide-y divide-border">
        {recent.map((t) => <TxnRow key={t.id} t={t} />)}
      </ul>
    </section>
  );
}

function ManualTxnForm({ onClose }: { onClose: () => void }) {
  const customers = useStore((s) => s.customers);
  const jobs = useStore((s) => s.jobs);
  const quotes = useStore((s) => s.quotes);
  const invoices = useStore((s) => s.invoices);

  const [f, setF] = useState<Partial<FinanceTxn>>({
    date: Date.now(), amount: 0, party: "", method: "Bank transfer", status: "unmatched", source: "manual",
  });

  const save = () => {
    if (!f.party || !f.amount) { toast.error("Add party & amount"); return; }
    const txn: FinanceTxn = {
      id: uid(),
      date: f.date ?? Date.now(),
      amount: Number(f.amount),
      party: f.party!,
      description: f.description,
      reference: f.reference,
      method: f.method as FinancePaymentMethod,
      status: (f.customerId || f.invoiceId || f.jobId || f.quoteId) ? "matched" : "unmatched",
      source: "manual",
      customerId: f.customerId,
      jobId: f.jobId,
      quoteId: f.quoteId,
      invoiceId: f.invoiceId,
      notes: f.notes,
      createdAt: Date.now(),
    };
    store.set((s) => ({ ...s, financeTxns: [txn, ...s.financeTxns] }));
    toast.success("Transaction added");
    onClose();
  };

  const input = "w-full px-3 py-2.5 rounded-xl bg-input border border-border text-sm";
  return (
    <section className="surface rounded-2xl p-4 border border-border shadow-card space-y-2">
      <p className="text-sm font-semibold">New transaction</p>
      <div className="grid grid-cols-2 gap-2">
        <input type="date" className={input}
          value={new Date(f.date ?? Date.now()).toISOString().slice(0, 10)}
          onChange={(e) => setF({ ...f, date: new Date(e.target.value).getTime() })} />
        <input type="number" placeholder="Amount (use − for outflow)" className={input}
          value={f.amount || ""} onChange={(e) => setF({ ...f, amount: Number(e.target.value) })} />
      </div>
      <input placeholder="Payer / payee" className={input}
        value={f.party ?? ""} onChange={(e) => setF({ ...f, party: e.target.value })} />
      <input placeholder="Description" className={input}
        value={f.description ?? ""} onChange={(e) => setF({ ...f, description: e.target.value })} />
      <div className="grid grid-cols-2 gap-2">
        <input placeholder="Reference" className={input}
          value={f.reference ?? ""} onChange={(e) => setF({ ...f, reference: e.target.value })} />
        <select className={input} value={f.method}
          onChange={(e) => setF({ ...f, method: e.target.value as FinancePaymentMethod })}>
          {["Bank transfer", "Card", "Cash", "Direct debit", "Other"].map((m) => <option key={m}>{m}</option>)}
        </select>
      </div>

      <p className="text-[11px] uppercase tracking-wider text-muted-foreground mt-2">Link to</p>
      <select className={input} value={f.customerId ?? ""} onChange={(e) => setF({ ...f, customerId: e.target.value || undefined })}>
        <option value="">— Customer —</option>
        {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <div className="grid grid-cols-2 gap-2">
        <select className={input} value={f.jobId ?? ""} onChange={(e) => setF({ ...f, jobId: e.target.value || undefined })}>
          <option value="">— Job —</option>
          {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
        </select>
        <select className={input} value={f.quoteId ?? ""} onChange={(e) => setF({ ...f, quoteId: e.target.value || undefined })}>
          <option value="">— Quote —</option>
          {quotes.map((q) => <option key={q.id} value={q.id}>{q.number}</option>)}
        </select>
      </div>
      <select className={input} value={f.invoiceId ?? ""} onChange={(e) => setF({ ...f, invoiceId: e.target.value || undefined })}>
        <option value="">— Invoice —</option>
        {invoices.map((i) => <option key={i.id} value={i.id}>{i.number} · {fmtMoney(i.amount)}</option>)}
      </select>

      <textarea placeholder="Notes" className={input + " min-h-[64px]"}
        value={f.notes ?? ""} onChange={(e) => setF({ ...f, notes: e.target.value })} />

      <div className="flex gap-2 pt-1">
        <button onClick={onClose} className="flex-1 py-2.5 rounded-xl bg-secondary text-sm font-medium">Cancel</button>
        <button onClick={save} className="flex-1 py-2.5 rounded-xl gradient-primary text-primary-foreground text-sm font-semibold">Save</button>
      </div>
    </section>
  );
}

/* ---------------- Matching ---------------- */

function MatchingTab() {
  const txns = useStore((s) => s.financeTxns);
  const customers = useStore((s) => s.customers);
  const jobs = useStore((s) => s.jobs);
  const invoices = useStore((s) => s.invoices);
  const [filter, setFilter] = useState<"all" | FinanceMatchStatus>("all");

  const list = txns
    .filter((t) => filter === "all" || t.status === filter)
    .sort((a, b) => b.date - a.date);

  const update = (id: string, patch: Partial<FinanceTxn>) => {
    store.set((s) => ({
      ...s,
      financeTxns: s.financeTxns.map((t) => t.id === id ? { ...t, ...patch } : t),
    }));
  };

  return (
    <div className="space-y-2">
      <div className="flex gap-2 overflow-x-auto -mx-4 px-4 pb-1 no-scrollbar">
        {(["all", "unmatched", "review", "partial", "matched"] as const).map((k) => (
          <button key={k} onClick={() => setFilter(k)}
            className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-medium border ${
              filter === k ? "bg-primary text-primary-foreground border-transparent" : "bg-secondary border-border"
            }`}>
            {k === "all" ? "All" : k[0].toUpperCase() + k.slice(1)}
          </button>
        ))}
      </div>

      {list.length === 0 && (
        <p className="text-sm text-muted-foreground text-center py-8">No transactions in this view.</p>
      )}

      {list.map((t) => {
        const c = t.customerId ? customers.find((x) => x.id === t.customerId) : undefined;
        return (
          <section key={t.id} className="surface rounded-2xl p-3 border border-border shadow-card space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{t.party}</p>
                <p className="text-[11px] text-muted-foreground truncate">
                  {fmtDate(t.date)}{t.reference ? ` · ${t.reference}` : ""}{t.description ? ` · ${t.description}` : ""}
                </p>
              </div>
              <div className="text-right">
                <p className={`text-sm font-semibold ${t.amount >= 0 ? "text-success" : "text-destructive"}`}>
                  {t.amount >= 0 ? "+" : "−"}{fmtMoney(Math.abs(t.amount))}
                </p>
                <MatchBadge status={t.status} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select className="px-2 py-2 rounded-lg bg-input border border-border text-xs"
                value={t.customerId ?? ""} onChange={(e) => update(t.id, { customerId: e.target.value || undefined })}>
                <option value="">— Customer —</option>
                {customers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
              <select className="px-2 py-2 rounded-lg bg-input border border-border text-xs"
                value={t.jobId ?? ""} onChange={(e) => update(t.id, { jobId: e.target.value || undefined })}>
                <option value="">— Job —</option>
                {jobs.filter((j) => !t.customerId || j.customerId === t.customerId).map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
              </select>
              <select className="px-2 py-2 rounded-lg bg-input border border-border text-xs"
                value={t.invoiceId ?? ""} onChange={(e) => update(t.id, { invoiceId: e.target.value || undefined })}>
                <option value="">— Invoice —</option>
                {invoices.filter((i) => !t.customerId || i.customerId === t.customerId).map((i) => <option key={i.id} value={i.id}>{i.number}</option>)}
              </select>
              <select className="px-2 py-2 rounded-lg bg-input border border-border text-xs"
                value={t.status} onChange={(e) => update(t.id, { status: e.target.value as FinanceMatchStatus })}>
                {(["unmatched", "matched", "partial", "review"] as FinanceMatchStatus[]).map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => {
                  if (!t.invoiceId && !t.jobId && !t.customerId) { toast.error("Link a customer/job/invoice first"); return; }
                  let applied = false;
                  if (t.invoiceId) {
                    store.set((s) => ({
                      ...s,
                      invoices: s.invoices.map((i) => i.id === t.invoiceId ? {
                        ...i, depositPaid: i.depositPaid + t.amount,
                        paid: i.depositPaid + t.amount >= i.amount,
                      } : i),
                    }));
                    applied = true;
                  } else if (t.jobId) {
                    store.set((s) => ({
                      ...s,
                      jobs: s.jobs.map((j) => j.id === t.jobId ? { ...j, depositReceived: (j.depositReceived ?? 0) + t.amount } : j),
                    }));
                    applied = true;
                  }
                  update(t.id, { status: "matched" });
                  toast.success(applied ? "Applied to record" : "Marked matched");
                  void c;
                }}
                className="flex-1 px-3 py-2 rounded-lg gradient-primary text-primary-foreground text-xs font-semibold inline-flex items-center justify-center gap-1">
                <Link2 className="h-3.5 w-3.5" /> Apply & match
              </button>
              <button onClick={() => update(t.id, { status: "review" })}
                className="px-3 py-2 rounded-lg bg-secondary border border-border text-xs font-medium">Flag</button>
            </div>
          </section>
        );
      })}
    </div>
  );
}

/* ---------------- Deposits ---------------- */

function DepositsTab() {
  const jobs = useStore((s) => s.jobs);
  return (
    <div className="space-y-2">
      {jobs.map((j) => {
        const c = customerById(j.customerId);
        const req = j.depositRequired ?? 0;
        const rec = j.depositReceived ?? 0;
        const bal = Math.max(0, req - rec);
        let tone: any = "muted", label = "No deposit";
        if (req > 0 && rec === 0) { tone = "warning"; label = "Deposit required"; }
        else if (req > 0 && rec < req) { tone = "info"; label = "Balance due"; }
        else if (req > 0 && rec >= req) { tone = "success"; label = "Deposit paid"; }
        return (
          <section key={j.id} className="surface rounded-2xl p-4 border border-border shadow-card">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold truncate">{j.title}</p>
                <p className="text-[11px] text-muted-foreground truncate">{c?.name} · {j.status}</p>
              </div>
              <StatusBadge tone={tone}>{label}</StatusBadge>
            </div>
            <div className="grid grid-cols-3 gap-2 mt-3 text-center">
              <Mini label="Required" value={fmtMoney(req)} />
              <Mini label="Received" value={fmtMoney(rec)} />
              <Mini label="Balance" value={fmtMoney(bal)} />
            </div>
          </section>
        );
      })}
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-muted/40 border border-border py-2">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="text-sm font-semibold">{value}</p>
    </div>
  );
}

/* ---------------- Invoices ---------------- */

function InvoicesTab() {
  const invoices = useStore((s) => s.invoices);
  const jobs = useStore((s) => s.jobs);
  const txns = useStore((s) => s.financeTxns);
  return (
    <div className="space-y-2">
      {invoices.map((i) => {
        const c = customerById(i.customerId);
        const job = jobs.find((j) => j.customerId === i.customerId);
        const linked = txns.find((t) => t.invoiceId === i.id);
        const bal = i.amount - i.depositPaid;
        let tone: any = "warning", label = "Unpaid";
        if (i.paid) { tone = "success"; label = "Paid in full"; }
        else if (i.depositPaid > 0) { tone = "info"; label = "Partial"; }
        return (
          <section key={i.id} className="surface rounded-2xl p-4 border border-border shadow-card">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold truncate">{i.number}</p>
                <p className="text-[11px] text-muted-foreground truncate">{c?.name}{job ? ` · ${job.title}` : ""}</p>
              </div>
              <StatusBadge tone={tone}>{label}</StatusBadge>
            </div>
            <div className="grid grid-cols-3 gap-2 mt-3 text-center">
              <Mini label="Invoice" value={fmtMoney(i.amount)} />
              <Mini label="Paid" value={fmtMoney(i.depositPaid)} />
              <Mini label="Balance" value={fmtMoney(bal)} />
            </div>
            <p className="text-[11px] text-muted-foreground mt-2 flex items-center gap-1">
              <Link2 className="h-3 w-3" />
              {linked ? `Linked to ANNA txn · ${linked.reference ?? linked.party}` : "No linked ANNA transaction yet"}
            </p>
          </section>
        );
      })}
    </div>
  );
}

/* ---------------- Message templates ---------------- */

const FINANCE_TEMPLATES: { key: string; title: string; body: string }[] = [
  { key: "deposit", title: "Deposit request", body: "Hi {{name}}, to lock in your booking we just need the deposit of {{amount}}. ANNA Business transfer details:\nAccount: Home Trades Co\nBSB: ___ ___\nAcct: ___ ___ ___\nRef: {{reference}}\nOnce received we'll schedule your job and order materials." },
  { key: "reminder", title: "Payment reminder", body: "Hi {{name}}, friendly reminder your invoice {{reference}} for {{amount}} is due {{due_date}}. Easiest way to pay is bank transfer to our ANNA Business account — details on the invoice. Thanks!" },
  { key: "overdue", title: "Overdue payment", body: "Hi {{name}}, invoice {{reference}} for {{amount}} is now overdue. Could you please action this in the next 48 hours, or reply with a plan? Happy to chat if anything's holding it up." },
  { key: "thanks", title: "Thank you for payment", body: "Thanks {{name}} — payment of {{amount}} received against {{reference}}. Receipt will follow by email. Appreciate your business." },
  { key: "before-materials", title: "Payment required before scheduling materials", body: "Hi {{name}}, we're ready to order materials for your job. Once the deposit of {{amount}} clears in our ANNA Business account we'll lock in the supplier and confirm your start date." },
  { key: "completed", title: "Job completed & invoice sent", body: "Hi {{name}}, all done at {{address}} — great working with you. Final invoice {{reference}} for {{amount}} has just been sent. Payment terms and bank details are on the invoice. Cheers!" },
];

function TemplatesTab() {
  return (
    <div className="space-y-2">
      <p className="text-[11px] text-muted-foreground px-1 flex items-center gap-1">
        <MessageSquareText className="h-3.5 w-3.5" /> Quick-copy templates. Tokens like <code className="px-1 bg-muted rounded">{"{{name}}"}</code> stay editable.
      </p>
      {FINANCE_TEMPLATES.map((t) => (
        <section key={t.key} className="surface rounded-2xl p-4 border border-border shadow-card">
          <div className="flex items-center justify-between gap-2 mb-2">
            <p className="font-semibold text-sm">{t.title}</p>
            <button
              onClick={() => {
                navigator.clipboard?.writeText(t.body);
                toast.success("Copied");
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-secondary border border-border text-[11px] font-semibold">
              <Copy className="h-3.5 w-3.5" /> Copy
            </button>
          </div>
          <p className="text-sm whitespace-pre-wrap leading-relaxed text-muted-foreground">{t.body}</p>
        </section>
      ))}
      <p className="text-[11px] text-muted-foreground text-center pt-2 flex items-center justify-center gap-1">
        <CheckCircle2 className="h-3.5 w-3.5 text-success" /> Always reconcile against your ANNA Business statement.
      </p>
    </div>
  );
}

/* ---------------- CSV helpers ---------------- */

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') { inQ = false; }
      else { cell += ch; }
    } else {
      if (ch === '"') inQ = true;
      else if (ch === ",") { row.push(cell); cell = ""; }
      else if (ch === "\n" || ch === "\r") {
        if (cell.length || row.length) { row.push(cell); rows.push(row); row = []; cell = ""; }
        if (ch === "\r" && text[i + 1] === "\n") i++;
      } else cell += ch;
    }
  }
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

function parseDate(s: string | undefined): number | null {
  if (!s) return null;
  const trimmed = s.trim();
  // Try ISO first
  const iso = Date.parse(trimmed);
  if (!isNaN(iso)) return iso;
  // DD/MM/YYYY or DD-MM-YYYY
  const m = trimmed.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (m) {
    let [_, d, mo, y] = m;
    const yr = y.length === 2 ? 2000 + parseInt(y) : parseInt(y);
    return new Date(yr, parseInt(mo) - 1, parseInt(d)).getTime();
  }
  return null;
}
