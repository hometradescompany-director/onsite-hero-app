import { pageHead } from "@/lib/site";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { listAllQuotesForStaff, fmtMoney } from "@/lib/quotes-db";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/features/auth/AuthProvider";
import { Plus, ArrowRight } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/more/live-quotes/")({
  head: () => pageHead("Live quotes", "Quotes currently shared with customers and their decision status."), component: LiveQuotesIndex });

function LiveQuotesIndex() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [customers, setCustomers] = useState<{ id: string; name: string }[]>([]);
  const [creating, setCreating] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [title, setTitle] = useState("");
  const [addingCustomer, setAddingCustomer] = useState(false);
  const [newCust, setNewCust] = useState({ name: "", phone: "", email: "", address: "" });
  const [savingCustomer, setSavingCustomer] = useState(false);
  const { user } = useAuth();
  const nav = useNavigate();

  const reload = () => {
    setLoading(true);
    listAllQuotesForStaff().then(setRows).catch(() => setRows([])).finally(() => setLoading(false));
  };

  const loadCustomers = () => {
    supabase.from("customers").select("id,name").order("name").then(({ data }) => setCustomers(data ?? []));
  };

  useEffect(() => {
    reload();
    loadCustomers();
  }, []);

  const saveNewCustomer = async () => {
    if (!newCust.name.trim()) { toast.error("Customer name required"); return; }
    setSavingCustomer(true);
    const { data, error } = await supabase
      .from("customers")
      .insert({ name: newCust.name.trim(), phone: newCust.phone || null, email: newCust.email || null, address: newCust.address || null, created_by: user?.id })
      .select("id,name")
      .single();
    setSavingCustomer(false);
    if (error) { toast.error(error.message); return; }
    setCustomers((cs) => [...cs, data!].sort((a, b) => a.name.localeCompare(b.name)));
    setCustomerId(data!.id);
    setAddingCustomer(false);
    setNewCust({ name: "", phone: "", email: "", address: "" });
    toast.success("Customer added");
  };

  const create = async () => {
    if (!customerId || !title.trim()) { toast.error("Pick a customer and title"); return; }
    const { data, error } = await supabase
      .from("quotes")
      .insert({ customer_id: customerId, title: title.trim(), status: "draft", created_by: user?.id, total: 0, subtotal: 0, tax: 0 })
      .select("id")
      .single();
    if (error) { toast.error(error.message); return; }
    nav({ to: "/more/live-quotes/$id", params: { id: data!.id } });
  };

  return (
    <div>
      <PageHeader title="Interactive quotes" subtitle="Customer-facing SOP-driven quotes" back="/more" />
      <div className="px-4 pt-4 space-y-4">
        {!creating ? (
          <button onClick={() => setCreating(true)} className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl gradient-primary text-primary-foreground text-sm font-semibold shadow-glow">
            <Plus className="h-4 w-4" /> New interactive quote
          </button>
        ) : (
          <div className="surface rounded-2xl p-4 border border-border space-y-3">
            <div className="flex gap-2">
              <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="flex-1 px-3 py-2.5 rounded-xl bg-input border border-border text-sm">
                <option value="">{customers.length === 0 ? "No customers yet — tap + New" : "Select customer…"}</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <button type="button" onClick={() => setAddingCustomer((v) => !v)} className="px-3 py-2.5 rounded-xl border border-border text-sm font-medium whitespace-nowrap">
                {addingCustomer ? "Close" : "+ New"}
              </button>
            </div>

            {addingCustomer && (
              <div className="rounded-xl border border-border bg-background p-3 space-y-2">
                <p className="text-xs font-semibold text-muted-foreground">New customer</p>
                {(["name", "phone", "email", "address"] as const).map((k) => (
                  <input key={k} placeholder={k[0].toUpperCase() + k.slice(1) + (k === "name" ? " *" : "")} value={newCust[k]}
                    onChange={(e) => setNewCust({ ...newCust, [k]: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-input border border-border text-sm" />
                ))}
                <button onClick={saveNewCustomer} disabled={savingCustomer} className="w-full py-2 rounded-lg gradient-primary text-primary-foreground text-sm font-semibold disabled:opacity-60">
                  {savingCustomer ? "Saving…" : "Save customer"}
                </button>
              </div>
            )}

            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Quote title (e.g. Bathroom refresh)" className="w-full px-3 py-2.5 rounded-xl bg-input border border-border text-sm" />
            <div className="flex gap-2">
              <button onClick={() => setCreating(false)} className="flex-1 py-2.5 rounded-xl border border-border text-sm">Cancel</button>
              <button onClick={create} className="flex-1 py-2.5 rounded-xl gradient-primary text-primary-foreground text-sm font-semibold">Create draft</button>
            </div>
          </div>
        )}

        {loading && <p className="text-sm text-muted-foreground">Loading…</p>}
        {!loading && rows.length === 0 && <p className="text-sm text-muted-foreground">No interactive quotes yet.</p>}

        <div className="space-y-2">
          {rows.map((q) => (
            <Link key={q.id} to="/more/live-quotes/$id" params={{ id: q.id }} className="flex items-center justify-between gap-3 surface rounded-2xl p-4 border border-border shadow-card">
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{q.number} · {q.status}</p>
                <p className="font-semibold truncate">{q.title}</p>
                <p className="text-xs text-muted-foreground truncate">{q.customer?.name ?? "—"}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-sm font-semibold tabular-nums">{fmtMoney(Number(q.total))}</p>
                <ArrowRight className="h-4 w-4 inline-block text-muted-foreground" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
