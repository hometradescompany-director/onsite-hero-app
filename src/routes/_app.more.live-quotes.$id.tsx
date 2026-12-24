import { pageHead } from "@/lib/site";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { publishQuoteToPortal } from "@/modules/customer-portal/lib/quote-portal.functions";
import { PendingVerificationCard } from "@/modules/customer-portal/components/PendingVerificationCard";
import { Copy, ExternalLink, Radio } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { useAuth } from "@/features/auth/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import {
  fetchQuoteFull, fetchActions, fetchVersions, fetchComments,
  updateLineItem, setQuoteStatus, publishVersionSnapshot, fmtMoney, quoteTotal,
  type FullQuote, type LineItemRow, type ActionRow, type VersionRow, type CommentRow, type Upgrade,
} from "@/lib/quotes-db";
import { Plus, Trash2, Save, Eye, Send, History, MessagesSquare } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/more/live-quotes/$id")({
  head: () => pageHead("Quote editor", "Edit one live quote's line items, pricing and customer-facing wording."), component: StaffQuoteEditor });

function StaffQuoteEditor() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const [quote, setQuote] = useState<FullQuote | null>(null);
  const [actions, setActions] = useState<ActionRow[]>([]);
  const [versions, setVersions] = useState<VersionRow[]>([]);
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [changeSummary, setChangeSummary] = useState("");

  const reload = async () => {
    setLoading(true);
    const [q, a, v, c] = await Promise.all([
      fetchQuoteFull(id), fetchActions(id), fetchVersions(id), fetchComments(id),
    ]);
    setQuote(q); setActions(a); setVersions(v); setComments(c);
    setLoading(false);
  };
  useEffect(() => { void reload(); /* eslint-disable-next-line */ }, [id]);

  const total = useMemo(() => quote ? quoteTotal(quote.line_items) : 0, [quote]);

  const recalcQuoteTotal = async () => {
    if (!quote) return;
    const t = quoteTotal(quote.line_items);
    await supabase.from("quotes").update({ subtotal: t, total: t }).eq("id", id);
  };

  const addLine = async () => {
    if (!quote) return;
    const pos = quote.line_items.length;
    const { error } = await supabase.from("quote_line_items").insert({
      quote_id: id, description: "New line item", quantity: 1, unit_price: 0, amount: 0, position: pos,
    });
    if (error) { toast.error(error.message); return; }
    await reload();
  };

  const removeLine = async (lid: string) => {
    if (!confirm("Delete this line item?")) return;
    await supabase.from("quote_line_items").delete().eq("id", lid);
    await reload();
    await recalcQuoteTotal();
  };

  const saveLine = async (li: LineItemRow, patch: Partial<LineItemRow>) => {
    const next = { ...patch };
    if (patch.quantity !== undefined || patch.unit_price !== undefined) {
      const q = Number(patch.quantity ?? li.quantity);
      const p = Number(patch.unit_price ?? li.unit_price);
      next.amount = q * p;
    }
    await updateLineItem(li.id, next);
    await reload();
    await recalcQuoteTotal();
  };

  const publishRevision = async () => {
    if (!user) return;
    if (!changeSummary.trim()) { toast.error("Add a change summary"); return; }
    try {
      const v = await publishVersionSnapshot({ quoteId: id, changeSummary: changeSummary.trim(), createdBy: user.id });
      toast.success(`Published V${v}`);
      setChangeSummary("");
      await reload();
    } catch (e: any) { toast.error(e.message ?? "Could not publish"); }
  };

  const sendToCustomer = async () => {
    await setQuoteStatus(id, "sent");
    toast.success("Marked as sent");
    await reload();
  };

  if (loading || !quote) {
    return <div className="p-6"><PageHeader title="Loading…" back="/more/live-quotes" /></div>;
  }

  return (
    <div>
      <PageHeader title={quote.title} subtitle={`${quote.number} · ${quote.status}`} back="/more/live-quotes" />
      <div className="px-4 pt-4 space-y-4">
        <div className="surface rounded-2xl p-4 border border-border shadow-card flex items-center justify-between gap-3 flex-wrap">
          <div>
            <p className="text-xs text-muted-foreground">Total</p>
            <p className="text-2xl font-semibold">{fmtMoney(total)}</p>
          </div>
          <PortalActions quoteId={id} status={quote.status as string} onPublished={reload} />
        </div>

        <section className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-semibold">Line items</h2>
            <button onClick={addLine} className="text-xs font-semibold text-primary inline-flex items-center gap-1"><Plus className="h-3 w-3" /> Add line</button>
          </div>
          {quote.line_items.map((li) => (
            <LineEditor key={li.id} li={li} onSave={(patch) => saveLine(li, patch)} onRemove={() => removeLine(li.id)} comments={comments.filter((c) => c.line_item_id === li.id)} />
          ))}
        </section>

        <PendingVerificationCard quoteId={id} />

        {/* Customer activity */}

        <section className="space-y-2">
          <h2 className="text-sm font-semibold px-1 inline-flex items-center gap-1.5"><MessagesSquare className="h-4 w-4" /> Customer activity</h2>
          <div className="surface rounded-2xl p-3 border border-border space-y-2">
            {actions.length === 0 && <p className="text-xs text-muted-foreground">No customer actions yet.</p>}
            {actions.map((a) => (
              <div key={a.id} className="text-xs">
                <span className="font-medium capitalize">{a.action.replace("_", " ")}</span>
                <span className="text-muted-foreground"> · {a.actor_role} · {new Date(a.created_at).toLocaleString()}</span>
                {a.reason && <p className="text-muted-foreground mt-0.5">"{a.reason}"</p>}
              </div>
            ))}
          </div>
        </section>

        {/* Versions */}
        <section className="space-y-2">
          <h2 className="text-sm font-semibold px-1 inline-flex items-center gap-1.5"><History className="h-4 w-4" /> Versions</h2>
          <div className="surface rounded-2xl p-3 border border-border space-y-2">
            <div className="flex gap-2">
              <input value={changeSummary} onChange={(e) => setChangeSummary(e.target.value)} placeholder="What changed in this revision?" className="flex-1 px-3 py-2 rounded-xl bg-input border border-border text-xs" />
              <button onClick={publishRevision} className="px-3 rounded-xl gradient-primary text-primary-foreground text-xs font-semibold">Publish revision</button>
            </div>
            {versions.length === 0 && <p className="text-xs text-muted-foreground">No revisions published yet.</p>}
            {versions.map((v) => (
              <div key={v.id} className="text-xs flex items-baseline gap-2">
                <span className="font-semibold">V{v.version_number}</span>
                <span className="text-muted-foreground">{v.change_summary || "—"}</span>
                <span className="ml-auto text-muted-foreground">{new Date(v.created_at).toLocaleDateString()}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function LineEditor({
  li, onSave, onRemove, comments,
}: {
  li: LineItemRow;
  onSave: (patch: Partial<LineItemRow>) => Promise<void>;
  onRemove: () => void;
  comments: CommentRow[];
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Partial<LineItemRow>>({});
  const cur = { ...li, ...draft };
  const upgrades = (cur.optional_upgrades as unknown as Upgrade[]) ?? [];
  const materials = (cur.materials as unknown as { name: string; brand?: string }[]) ?? [];
  const sop = (cur.sop_included as string[]) ?? [];

  const setField = <K extends keyof LineItemRow>(k: K, v: LineItemRow[K]) => setDraft((d) => ({ ...d, [k]: v }));

  const save = async () => {
    if (Object.keys(draft).length === 0) { setOpen(false); return; }
    await onSave(draft);
    setDraft({});
    setOpen(false);
  };

  return (
    <div className="surface rounded-2xl p-3 border border-border space-y-2">
      <div className="flex items-start gap-2">
        <input
          value={cur.description}
          onChange={(e) => setField("description", e.target.value)}
          className="flex-1 px-3 py-2 rounded-lg bg-input border border-border text-sm"
        />
        <button onClick={onRemove} className="grid place-items-center h-9 w-9 rounded-lg bg-secondary text-destructive"><Trash2 className="h-4 w-4" /></button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <input type="number" value={Number(cur.quantity)} onChange={(e) => setField("quantity", Number(e.target.value) as any)} placeholder="Qty" className="px-3 py-2 rounded-lg bg-input border border-border text-sm" />
        <input type="number" value={Number(cur.unit_price)} onChange={(e) => setField("unit_price", Number(e.target.value) as any)} placeholder="Unit price" className="px-3 py-2 rounded-lg bg-input border border-border text-sm" />
        <div className="px-3 py-2 rounded-lg bg-muted text-sm text-right tabular-nums">{fmtMoney(Number(cur.quantity) * Number(cur.unit_price))}</div>
      </div>
      <div className="flex items-center justify-between">
        <button onClick={() => setOpen((o) => !o)} className="text-xs text-primary font-semibold">
          {open ? "Hide SOP fields" : "Edit SOP fields"}
        </button>
        {comments.length > 0 && <span className="text-[11px] text-muted-foreground">{comments.length} customer note{comments.length > 1 ? "s" : ""}</span>}
      </div>

      {open && (
        <div className="space-y-3 pt-2 border-t border-border">
          <Field label="Included works (one per line)">
            <textarea
              rows={4}
              value={sop.join("\n")}
              onChange={(e) => setField("sop_included", e.target.value.split("\n").filter(Boolean) as any)}
              className="w-full px-3 py-2 rounded-lg bg-input border border-border text-xs"
            />
          </Field>
          <Field label="Workmanship standards">
            <textarea rows={3} value={cur.workmanship_standards ?? ""} onChange={(e) => setField("workmanship_standards", e.target.value as any)} className="w-full px-3 py-2 rounded-lg bg-input border border-border text-xs" />
          </Field>
          <Field label="Why this matters">
            <textarea rows={3} value={cur.why_it_matters ?? ""} onChange={(e) => setField("why_it_matters", e.target.value as any)} className="w-full px-3 py-2 rounded-lg bg-input border border-border text-xs" />
          </Field>
          <Field label="Warranty note">
            <textarea rows={2} value={cur.warranty_note ?? ""} onChange={(e) => setField("warranty_note", e.target.value as any)} className="w-full px-3 py-2 rounded-lg bg-input border border-border text-xs" />
          </Field>

          <Field label="Materials">
            <div className="space-y-1.5">
              {materials.map((m, i) => (
                <div key={i} className="flex gap-2">
                  <input value={m.name} onChange={(e) => { const next = [...materials]; next[i] = { ...m, name: e.target.value }; setField("materials", next as any); }} placeholder="Name" className="flex-1 px-3 py-1.5 rounded-lg bg-input border border-border text-xs" />
                  <input value={m.brand ?? ""} onChange={(e) => { const next = [...materials]; next[i] = { ...m, brand: e.target.value }; setField("materials", next as any); }} placeholder="Brand" className="flex-1 px-3 py-1.5 rounded-lg bg-input border border-border text-xs" />
                  <button onClick={() => setField("materials", materials.filter((_, j) => j !== i) as any)} className="grid place-items-center h-7 w-7 rounded-lg bg-secondary text-destructive"><Trash2 className="h-3 w-3" /></button>
                </div>
              ))}
              <button onClick={() => setField("materials", [...materials, { name: "" }] as any)} className="text-xs text-primary font-semibold inline-flex items-center gap-1"><Plus className="h-3 w-3" /> Add material</button>
            </div>
          </Field>

          <Field label="Optional upgrades">
            <div className="space-y-1.5">
              {upgrades.map((up, i) => (
                <div key={i} className="grid grid-cols-[1fr_90px_28px] gap-2">
                  <input value={up.label} onChange={(e) => { const n = [...upgrades]; n[i] = { ...up, label: e.target.value }; setField("optional_upgrades", n as any); }} placeholder="Label" className="px-3 py-1.5 rounded-lg bg-input border border-border text-xs" />
                  <input type="number" value={up.price} onChange={(e) => { const n = [...upgrades]; n[i] = { ...up, price: Number(e.target.value) }; setField("optional_upgrades", n as any); }} placeholder="$" className="px-3 py-1.5 rounded-lg bg-input border border-border text-xs" />
                  <button onClick={() => setField("optional_upgrades", upgrades.filter((_, j) => j !== i) as any)} className="grid place-items-center h-7 w-7 rounded-lg bg-secondary text-destructive"><Trash2 className="h-3 w-3" /></button>
                </div>
              ))}
              <button onClick={() => setField("optional_upgrades", [...upgrades, { id: crypto.randomUUID(), label: "", price: 0 }] as any)} className="text-xs text-primary font-semibold inline-flex items-center gap-1"><Plus className="h-3 w-3" /> Add upgrade</button>
            </div>
          </Field>

          <button onClick={save} className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl gradient-primary text-primary-foreground text-sm font-semibold">
            <Save className="h-4 w-4" /> Save changes
          </button>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1 block">{label}</span>
      {children}
    </label>
  );
}

function PortalActions({ quoteId, status, onPublished }: {
  quoteId: string; status: string; onPublished: () => Promise<void> | void;
}) {
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const publish = useServerFn(publishQuoteToPortal);

  useEffect(() => {
    void supabase.from("quotes").select("public_token").eq("id", quoteId).maybeSingle()
      .then(({ data }) => setToken((data as { public_token?: string } | null)?.public_token ?? null));
  }, [quoteId]);

  const url = token ? `${typeof window !== "undefined" ? window.location.origin : ""}/portal/quote/${token}` : null;
  const published = ["sent","viewed","changes_requested","accepted","declined"].includes(status);

  const handlePublish = async () => {
    try {
      setBusy(true);
      await publish({ data: { quoteId } });
      toast.success(published ? "Portal link refreshed" : "Published to customer portal");
      await onPublished();
    } catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); }
  };

  const copyUrl = async () => {
    if (!url) return;
    await navigator.clipboard.writeText(url);
    toast.success("Portal link copied");
  };

  return (
    <div className="flex gap-2 flex-wrap items-center">
      {published && url && (
        <>
          <button onClick={copyUrl} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-background text-xs font-semibold">
            <Copy className="h-3.5 w-3.5" /> Copy link
          </button>
          <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-background text-xs font-semibold">
            <ExternalLink className="h-3.5 w-3.5" /> Preview as customer
          </a>
        </>
      )}
      <button
        disabled={busy}
        onClick={handlePublish}
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl gradient-primary text-primary-foreground text-xs font-semibold disabled:opacity-50"
      >
        <Radio className="h-3.5 w-3.5" /> {published ? "Republish" : "Publish to portal"}
      </button>
      <button
        disabled
        title="PDF export coming soon"
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border text-xs font-semibold text-muted-foreground opacity-60 cursor-not-allowed"
      >
        Export PDF
      </button>
    </div>
  );
}
