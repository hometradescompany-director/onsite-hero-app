import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { CheckCircle2, AlertCircle, AlertTriangle, Search, Loader2, Sparkles } from "lucide-react";
import type { DocumentUploadRow, ExtractedPayload, IntakeDocKind } from "../types";
import { searchCustomers, jobsForCustomer } from "../lib/db";
import { commitDocument } from "../lib/commit.functions";
import { findMatches, type MatchResult } from "../lib/match.functions";

const KIND_LABELS: Record<IntakeDocKind, string> = {
  accepted_quote: "Accepted quote",
  paid_invoice: "Paid invoice",
  material_receipt: "Material receipt",
  supplier_receipt: "Supplier receipt",
  job_document: "Job document",
  unknown: "Unknown",
};

export function ReviewPanel({ doc }: { doc: DocumentUploadRow }) {
  const nav = useNavigate();
  const commit = useServerFn(commitDocument);
  const match = useServerFn(findMatches);
  const payload: ExtractedPayload = (doc.extracted ?? {}) as ExtractedPayload;

  const [kind, setKind] = useState<IntakeDocKind>(doc.kind ?? "unknown");
  const [customerSearch, setCustomerSearch] = useState(payload.customer_name ?? "");
  const [matches, setMatches] = useState<any[]>([]);
  const [customerId, setCustomerId] = useState<string | null>(doc.customer_id);
  const [jobId, setJobId] = useState<string | null>(doc.job_id);
  const [jobs, setJobs] = useState<any[]>([]);
  const [createCustomer, setCreateCustomer] = useState(true);
  const [createJob, setCreateJob] = useState(kind === "accepted_quote" || kind === "paid_invoice");
  const [busy, setBusy] = useState(false);
  const [auto, setAuto] = useState<MatchResult | null>(null);
  const [force, setForce] = useState(false);

  const [overrides, setOverrides] = useState<Partial<ExtractedPayload>>({});
  const merged: ExtractedPayload = { ...payload, doc_kind: kind, ...overrides };

  // Run server-side multi-signal matcher on mount.
  useEffect(() => {
    match({ data: { documentId: doc.id } }).then(setAuto).catch(() => {});
  }, [doc.id]);

  useEffect(() => {
    const t = setTimeout(async () => {
      if (customerSearch.length >= 2) setMatches(await searchCustomers(customerSearch));
      else setMatches([]);
    }, 200);
    return () => clearTimeout(t);
  }, [customerSearch]);

  useEffect(() => {
    if (customerId) jobsForCustomer(customerId).then(setJobs);
    else setJobs([]);
  }, [customerId]);

  const conf = doc.confidence ?? merged.confidence ?? 0;
  const confTone = conf >= 0.8 ? "text-[var(--success)]" : conf >= 0.5 ? "text-[var(--warning)]" : "text-destructive";
  const hasDuplicates = (auto?.duplicates.length ?? 0) > 0;

  // Reconciliation: when AI extracted line items, sum should ≈ total.
  // A wider-than-1% gap usually means an item is missing or duplicated.
  const liSum = (merged.line_items ?? []).reduce(
    (s, li) => s + (li.total_price ?? (li.quantity ?? 1) * (li.unit_price ?? 0)),
    0,
  );
  const totalAmt = merged.total_amount ?? 0;
  const subAmt = merged.subtotal ?? (totalAmt - (merged.gst_amount ?? 0));
  const reconBase = subAmt > 0 ? subAmt : totalAmt;
  const reconGap = liSum && reconBase ? Math.abs(liSum - reconBase) : 0;
  const reconPct = reconBase ? reconGap / reconBase : 0;
  const showRecon = (merged.line_items?.length ?? 0) > 0 && reconBase > 0 && reconPct > 0.01;


  const onCommit = async () => {
    if (hasDuplicates && !force) {
      toast.error("Confirm duplicates before importing");
      return;
    }
    setBusy(true);
    try {
      const r = await commit({
        data: {
          documentId: doc.id,
          customerId, jobId,
          supplierId: auto?.supplier?.id ?? null,
          createCustomer, createJob, force,
          overrides: { ...overrides, doc_kind: kind },
        },
      });
      toast.success(`Imported · ${r.events.length + 1} event${r.events.length ? "s" : ""} emitted`);
      if (r.jobId) nav({ to: "/jobs/$id", params: { id: r.jobId } as any });
      else if (r.customerId) nav({ to: "/customers/$id", params: { id: r.customerId } as any });
      else nav({ to: "/more/document-intake" });
    } catch (e: any) {
      toast.error(e.message ?? "Commit failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* DUPLICATE WARNINGS — always at the top */}
      {hasDuplicates && (
        <div className="surface rounded-2xl border border-[var(--warning)] p-4 space-y-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-[var(--warning)]" />
            <p className="text-sm font-semibold">Possible duplicate{auto!.duplicates.length > 1 ? "s" : ""}</p>
          </div>
          <ul className="text-xs space-y-1 ml-1">
            {auto!.duplicates.map((d, i) => (
              <li key={i} className="text-muted-foreground">· {d.reason}</li>
            ))}
          </ul>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={force} onChange={(e) => setForce(e.target.checked)} />
            Import anyway (creates a new record)
          </label>
        </div>
      )}

      <div className="surface rounded-2xl border border-border shadow-card p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            {conf >= 0.5 ? <CheckCircle2 className={`h-4 w-4 ${confTone}`} /> : <AlertCircle className={`h-4 w-4 ${confTone}`} />}
            <span className={`text-xs font-medium ${confTone}`}>Confidence: {(conf * 100).toFixed(0)}%</span>
          </div>
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as IntakeDocKind)}
            className="text-xs bg-background border border-border rounded-lg px-2 py-1"
          >
            {Object.entries(KIND_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>

        <Grid>
          <Field label="Customer name" value={merged.customer_name} onChange={(v) => setOverrides((o) => ({ ...o, customer_name: v }))} />
          <Field label="Phone" value={merged.customer_phone} onChange={(v) => setOverrides((o) => ({ ...o, customer_phone: v }))} />
          <Field label="Email" value={merged.customer_email} onChange={(v) => setOverrides((o) => ({ ...o, customer_email: v }))} />
          <Field label="Address" value={merged.customer_address ?? merged.job_address} onChange={(v) => setOverrides((o) => ({ ...o, customer_address: v }))} />
          <Field label="Vendor / supplier" value={merged.vendor_name} onChange={(v) => setOverrides((o) => ({ ...o, vendor_name: v }))} />
          <Field label="Doc number" value={merged.doc_number} onChange={(v) => setOverrides((o) => ({ ...o, doc_number: v }))} />
          <Field label="Doc date" value={merged.doc_date} onChange={(v) => setOverrides((o) => ({ ...o, doc_date: v }))} />
          <Field label="Total ($)" value={merged.total_amount?.toString()} onChange={(v) => setOverrides((o) => ({ ...o, total_amount: parseFloat(v) || 0 }))} />
          <Field label="GST ($)" value={merged.gst_amount?.toString()} onChange={(v) => setOverrides((o) => ({ ...o, gst_amount: parseFloat(v) || 0 }))} />
          <Field label="Payment status" value={merged.payment_status} onChange={(v) => setOverrides((o) => ({ ...o, payment_status: v as any }))} />
        </Grid>

        {merged.job_description && (
          <div className="mt-3">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Job description</p>
            <p className="text-sm">{merged.job_description}</p>
          </div>
        )}
      </div>

      {/* CUSTOMER MATCH */}
      <div className="surface rounded-2xl border border-border shadow-card p-4 space-y-3">
        <p className="text-sm font-semibold">Customer match</p>

        {/* Auto-suggested candidates */}
        {auto && auto.customers.length > 0 && !customerId && (
          <div className="space-y-1.5">
            <p className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
              <Sparkles className="h-3 w-3" /> Suggested matches
            </p>
            {auto.customers.map((c) => (
              <button
                key={c.id}
                onClick={() => { setCustomerId(c.id); setCustomerSearch(c.name); setCreateCustomer(false); }}
                className="w-full text-left px-3 py-2 rounded-lg border border-border hover:bg-muted text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium text-sm">{c.name}</span>
                  <span className={`text-[10px] ${c.score >= 0.7 ? "text-[var(--success)]" : "text-[var(--warning)]"}`}>
                    {(c.score * 100).toFixed(0)}%
                  </span>
                </div>
                <p className="text-muted-foreground">{c.reasons.join(" · ")}</p>
                {c.address && <p className="text-muted-foreground truncate">{c.address}</p>}
              </button>
            ))}
          </div>
        )}

        <div className="relative">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={customerSearch}
            onChange={(e) => { setCustomerSearch(e.target.value); setCustomerId(null); }}
            placeholder="Search existing customers…"
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-background border border-border text-sm"
          />
        </div>
        {matches.length > 0 && !customerId && (
          <div className="space-y-1">
            {matches.map((c) => (
              <button
                key={c.id}
                onClick={() => { setCustomerId(c.id); setCustomerSearch(c.name); setCreateCustomer(false); }}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-muted text-sm"
              >
                <span className="font-medium">{c.name}</span>
                {c.address && <span className="text-muted-foreground"> · {c.address}</span>}
              </button>
            ))}
          </div>
        )}
        {customerId ? (
          <p className="text-xs text-[var(--success)]">✓ Linking to existing customer</p>
        ) : (
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={createCustomer} onChange={(e) => setCreateCustomer(e.target.checked)} />
            Create new customer from extracted data
          </label>
        )}
      </div>

      {/* JOB */}
      {(kind === "accepted_quote" || kind === "paid_invoice" || kind === "material_receipt" || kind === "supplier_receipt" || kind === "job_document") && (
        <div className="surface rounded-2xl border border-border shadow-card p-4 space-y-3">
          <p className="text-sm font-semibold">Job assignment</p>
          {auto && auto.jobs.length > 0 && !jobId && (
            <div className="space-y-1.5">
              <p className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                <Sparkles className="h-3 w-3" /> Suggested jobs
              </p>
              {auto.jobs.map((j) => (
                <button
                  key={j.id}
                  onClick={() => setJobId(j.id)}
                  className="w-full text-left px-3 py-2 rounded-lg border border-border hover:bg-muted text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-sm truncate">{j.title}</span>
                    <span className="text-[10px] text-muted-foreground">{(j.score * 100).toFixed(0)}%</span>
                  </div>
                  <p className="text-muted-foreground">{j.reasons.join(" · ")}</p>
                </button>
              ))}
            </div>
          )}
          {jobs.length > 0 && (
            <select
              value={jobId ?? ""}
              onChange={(e) => setJobId(e.target.value || null)}
              className="w-full text-sm bg-background border border-border rounded-lg px-2 py-2"
            >
              <option value="">— Assign to existing job —</option>
              {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
            </select>
          )}
          {!jobId && customerId && (
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={createJob} onChange={(e) => setCreateJob(e.target.checked)} />
              Create new job from extracted data
            </label>
          )}
          {!customerId && (kind === "material_receipt" || kind === "supplier_receipt") && (
            <p className="text-xs text-muted-foreground">Receipt can stay unassigned and be linked to a job later.</p>
          )}
        </div>
      )}

      {/* SUPPLIER auto-link */}
      {auto?.supplier && (
        <div className="surface rounded-2xl border border-border shadow-card p-4">
          <p className="text-sm font-semibold mb-1">Supplier</p>
          <p className="text-xs text-muted-foreground">
            ✓ Linking to existing supplier <span className="text-foreground font-medium">{auto.supplier.name}</span>
          </p>
        </div>
      )}

      {/* LINE ITEMS */}
      {merged.line_items && merged.line_items.length > 0 && (
        <div className="surface rounded-2xl border border-border shadow-card p-4">
          <p className="text-sm font-semibold mb-3">Line items ({merged.line_items.length})</p>
          <div className="space-y-2">
            {merged.line_items.map((li, i) => (
              <div key={i} className="flex justify-between gap-3 text-xs border-b border-border pb-2 last:border-0">
                <div className="min-w-0">
                  <p className="font-medium truncate">{li.name}</p>
                  <p className="text-muted-foreground">
                    {li.category && <span className="mr-2">{li.category}</span>}
                    {li.quantity ?? 1} {li.unit ?? ""}{li.unit_price ? ` @ $${li.unit_price.toFixed(2)}` : ""}
                  </p>
                </div>
                <p className="font-semibold whitespace-nowrap">${(li.total_price ?? (li.quantity ?? 1) * (li.unit_price ?? 0)).toFixed(2)}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Line-item sum</span>
            <span className="font-mono">${liSum.toFixed(2)} / ${reconBase.toFixed(2)}</span>
          </div>
          {showRecon && (
            <div className="mt-2 flex items-start gap-2 text-[11px] text-[var(--warning)]">
              <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
              <span>
                Line items don't add up to the document total ({(reconPct * 100).toFixed(1)}% gap).
                Review for missing or duplicated lines before importing.
              </span>
            </div>
          )}
        </div>
      )}


      <div className="flex gap-2">
        <button
          onClick={onCommit}
          disabled={busy || (!customerId && !createCustomer && kind !== "material_receipt" && kind !== "supplier_receipt") || (hasDuplicates && !force)}
          className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-primary text-primary-foreground font-semibold disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
          Confirm & import
        </button>
        <button
          onClick={() => nav({ to: "/more/document-intake" })}
          className="px-4 py-3 rounded-xl border border-border text-sm"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-3">{children}</div>;
}

function Field({ label, value, onChange }: { label: string; value?: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</span>
      <input
        defaultValue={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        className="w-full mt-0.5 px-2 py-1.5 rounded-lg bg-background border border-border text-sm"
      />
    </label>
  );
}
