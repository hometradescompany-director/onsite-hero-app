import { pageHead } from "@/lib/site";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { useAuth } from "@/features/auth/AuthProvider";
import { listSavedLeads, setSavedLeadStage } from "@/modules/communications/email-intake/pipeline.functions";
import { SAVED_LEADS_KEY, stageValue } from "@/modules/communications/email-intake/pipeline";
import { useState } from "react";
import { useStore, store, customerById, fmtMoney, uid, LEAD_STAGES, SERVICE_CATEGORIES, type LeadStage, type ServiceCategory } from "@/lib/store";
import { PageHeader } from "@/components/PageHeader";
import { Mail, Plus, Trash2 } from "lucide-react";
import { recordEvent } from "@/modules/steward";

export const Route = createFileRoute("/_app/more/leads")({
  head: () => pageHead("Leads", "Incoming leads and their progress toward becoming customers."), component: LeadsPage });

function LeadsPage() {
  const leads = useStore((s) => s.leads);
  const customers = useStore((s) => s.customers);
  const [adding, setAdding] = useState(false);

  // Saved leads (email enquiries and other server-created leads) sit beside
  // the device-local ones; neither replaces the other.
  const { user } = useAuth();
  const qc = useQueryClient();
  const loadSaved = useServerFn(listSavedLeads);
  const moveSaved = useServerFn(setSavedLeadStage);
  const savedKey = [...SAVED_LEADS_KEY, user?.id ?? "none"];
  const savedQ = useQuery({ queryKey: savedKey, queryFn: () => loadSaved(), enabled: !!user, retry: false });
  const saved = savedQ.data ?? [];
  const moveMut = useMutation({
    mutationFn: (v: { id: string; stage: LeadStage }) => moveSaved({ data: { id: v.id, stage: stageValue(v.stage) } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: SAVED_LEADS_KEY }),
    onError: () => toast.error("The lead's stage could not be changed."),
  });

  const grouped = LEAD_STAGES.map((stage) => ({ stage, items: leads.filter((l) => l.stage === stage), savedItems: saved.filter((l) => l.stage === stage) }));
  const openValue = (xs: { stage: LeadStage; value: number }[]) => xs.filter((l) => l.stage !== "Lost" && l.stage !== "Won").reduce((a, l) => a + l.value, 0);

  return (
    <div>
      <PageHeader
        title="Lead pipeline"
        subtitle={`${leads.length + saved.length} leads · ${fmtMoney(openValue(leads) + openValue(saved))} open`}
        back="/more"
        right={
          <button onClick={() => setAdding(true)} className="grid place-items-center h-9 w-9 rounded-full gradient-primary text-primary-foreground shadow-glow">
            <Plus className="h-5 w-5" />
          </button>
        }
      />
      <div className="px-4 pt-4 space-y-5">
        <Link to="/more/email-intake" data-testid="pipeline-email-intake-link" className="flex items-center gap-2 text-sm text-primary px-1">
          <Mail className="h-4 w-4" /> Review email enquiries
        </Link>
        {savedQ.isError ? <p role="alert" className="text-xs text-destructive px-1">Saved leads could not be loaded. Leads kept on this device are shown below.</p> : null}
        {adding && <NewLead customers={customers} onClose={() => setAdding(false)} />}
        {grouped.map(({ stage, items, savedItems }) => (
          <div key={stage}>
            <div className="flex items-center justify-between mb-2 px-1">
              <h2 className="text-xs uppercase tracking-wider text-muted-foreground">{stage}</h2>
              <span className="text-xs text-muted-foreground">{items.length + savedItems.length} · {fmtMoney(items.reduce((a, l) => a + l.value, 0) + savedItems.reduce((a, l) => a + l.value, 0))}</span>
            </div>
            <div className="space-y-2">
              {savedItems.map((l) => (
                <div key={l.id} data-testid="saved-lead" className="surface rounded-2xl p-3 border border-border shadow-card">
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{l.title}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {l.fromEmail ? "Email enquiry" : l.source ?? "Saved lead"}{l.customerName ? ` · ${l.customerName}` : ""} · {fmtMoney(l.value)}
                    </p>
                    {l.notes ? <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{l.notes}</p> : null}
                  </div>
                  <div className="grid grid-cols-5 gap-1 mt-2">
                    {LEAD_STAGES.map((st) => (
                      <button key={st} aria-label={`Move to ${st}`} disabled={moveMut.isPending} onClick={() => { if (st !== l.stage) moveMut.mutate({ id: l.id, stage: st }); }}
                        className={`text-[10px] font-medium py-1.5 rounded-md ${l.stage === st ? "gradient-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>
                        {st[0]}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              {items.map((l) => {
                const c = customerById(l.customerId);
                return (
                  <div key={l.id} className="surface rounded-2xl p-3 border border-border shadow-card">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{c?.name ?? "—"}</p>
                        <p className="text-xs text-muted-foreground truncate">{l.category} · {fmtMoney(l.value)}</p>
                        {l.notes ? <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{l.notes}</p> : null}
                      </div>
                      <button onClick={() => { store.set((s) => ({ ...s, leads: s.leads.filter((x) => x.id !== l.id) })); recordEvent({ name: "lead.deleted", pillar: "strategy", cellKind: "lead", cellId: l.id, payload: { stage: l.stage, value: l.value } }); }} className="grid place-items-center h-8 w-8 rounded-lg text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-5 gap-1 mt-2">
                      {LEAD_STAGES.map((st) => (
                        <button key={st} onClick={() => { if (st === l.stage) return; const from = l.stage; store.set((s) => ({ ...s, leads: s.leads.map((x) => x.id === l.id ? { ...x, stage: st } : x) })); recordEvent({ name: "lead.stage_changed", pillar: "strategy", cellKind: "lead", cellId: l.id, payload: { from, to: st } }); }}
                          className={`text-[10px] font-medium py-1.5 rounded-md ${l.stage === st ? "gradient-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>
                          {st[0]}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
              {items.length + savedItems.length === 0 && <p className="text-xs text-muted-foreground px-1">—</p>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function NewLead({ customers, onClose }: { customers: any[]; onClose: () => void }) {
  const [f, setF] = useState({ customerId: customers[0]?.id ?? "", category: "Roofing" as ServiceCategory, value: 0, notes: "", stage: "New" as LeadStage });
  return (
    <div className="surface rounded-2xl p-4 border border-border shadow-card space-y-2">
      <p className="text-sm font-semibold">New lead</p>
      <select value={f.customerId} onChange={(e) => setF({ ...f, customerId: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-input border border-border text-sm">
        {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as ServiceCategory })} className="w-full px-3 py-2.5 rounded-xl bg-input border border-border text-sm">
        {SERVICE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
      <input type="number" placeholder="Estimated value" value={f.value || ""} onChange={(e) => setF({ ...f, value: Number(e.target.value) })} className="w-full px-3 py-2.5 rounded-xl bg-input border border-border text-sm" />
      <textarea placeholder="Notes" rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-input border border-border text-sm" />
      <div className="flex gap-2">
        <button onClick={onClose} className="flex-1 py-2.5 rounded-xl bg-secondary text-sm font-medium">Cancel</button>
        <button onClick={() => { const id = uid(); store.set((s) => ({ ...s, leads: [{ id, createdAt: Date.now(), ...f }, ...s.leads] })); recordEvent({ name: "lead.created", pillar: "strategy", cellKind: "lead", cellId: id, payload: { category: f.category, value: f.value, stage: f.stage } }); onClose(); }}
          className="flex-1 py-2.5 rounded-xl gradient-primary text-primary-foreground text-sm font-semibold">Save</button>
      </div>
    </div>
  );
}
