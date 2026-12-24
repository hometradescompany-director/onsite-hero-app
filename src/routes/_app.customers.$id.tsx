// Customer detail — LEGACY route reading src/lib/store.ts (Zustand).
// DOCTRINE (see src/modules/relationships/DOCTRINE.md):
//   Zustand is read-only until the record is imported to the canonical
//   `customers` table. Universal panels (notes/attachments/relationships)
//   only appear once the user explicitly imports the record via the
//   ImportLegacyCustomerDialog — no silent bridging.
import { pageHead } from "@/lib/site";
import { createFileRoute, Link, notFound, useRouter } from "@tanstack/react-router";
import { useStore, store, fmtMoney, fmtDate } from "@/lib/store";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge, toneForJob, toneForLead } from "@/components/StatusBadge";
import { Mail, MapPin, Phone, Trash2, Link2, ExternalLink, Database, Upload, AlertTriangle } from "lucide-react";
import { useEffect, useState } from "react";
import { recordEvent } from "@/modules/steward";
import { NotesPanel, AttachmentsPanel, RelationshipsPanel } from "@/modules/entity-core";
import { ImportLegacyCustomerDialog } from "@/modules/customers/components/ImportLegacyCustomerDialog";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_app/customers/$id")({
  head: () => pageHead("Customer record", "One customer's contact details, properties, jobs, quotes and history in Atlas."),
  component: CustomerDetail,
  loader: ({ params }) => {
    const c = store.get().customers.find((x) => x.id === params.id);
    if (!c) throw notFound();
    return c;
  },
});

function CustomerDetail() {
  const { id } = Route.useParams();
  const router = useRouter();
  const c = useStore((s) => s.customers.find((x) => x.id === id))!;
  const jobs = useStore((s) => s.jobs.filter((j) => j.customerId === id));
  const leads = useStore((s) => s.leads.filter((l) => l.customerId === id));
  const quotes = useStore((s) => s.quotes.filter((q) => q.customerId === id));

  // Read-only: has this legacy slug been imported already? We stash the
  // resolved DB uuid in sessionStorage keyed by legacy slug so nav within
  // the session skips the dialog.
  const storageKey = `htc:legacy-customer-import:${id}`;
  const [dbId, setDbId] = useState<string | null>(() =>
    typeof window === "undefined" ? null : window.sessionStorage.getItem(storageKey),
  );
  const [importOpen, setImportOpen] = useState(false);
  const onImported = (uuid: string) => {
    setDbId(uuid);
    try { window.sessionStorage.setItem(storageKey, uuid); } catch { /* ignore */ }
  };



  return (
    <div>
      <PageHeader title={c.name} subtitle={c.address} back="/customers" />
      <div className="px-4 pt-4 space-y-4">
        <div className="surface rounded-2xl p-4 border border-border shadow-card space-y-2">
          <Row icon={Phone} label={c.phone} href={`tel:${c.phone}`} />
          {c.email ? <Row icon={Mail} label={c.email} href={`mailto:${c.email}`} /> : null}
          <Row icon={MapPin} label={c.address} />
          <div className="grid grid-cols-2 gap-2 pt-2">
            <a href={`tel:${c.phone}`} className="text-center py-2.5 rounded-xl gradient-primary text-primary-foreground text-sm font-semibold">Call</a>
            <a href={`sms:${c.phone}`} className="text-center py-2.5 rounded-xl bg-secondary border border-border text-sm font-medium">Message</a>
          </div>
        </div>

        <PortalLinkCard dbId={dbId} />

        <Block title="Jobs">
          {jobs.length === 0 ? <Empty msg="No jobs yet." /> : jobs.map((j) => (
            <Link to="/jobs/$id" params={{ id: j.id }} key={j.id} className="flex items-center justify-between surface rounded-2xl p-3 border border-border">
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">{j.title}</p>
                <p className="text-[11px] text-muted-foreground">{fmtDate(j.scheduledFor)}</p>
              </div>
              <StatusBadge tone={toneForJob(j.status)}>{j.status}</StatusBadge>
            </Link>
          ))}
        </Block>

        <Block title="Leads">
          {leads.length === 0 ? <Empty msg="No leads." /> : leads.map((l) => (
            <div key={l.id} className="flex items-center justify-between surface rounded-2xl p-3 border border-border">
              <div>
                <p className="text-sm font-medium">{l.category} · {fmtMoney(l.value)}</p>
                {l.notes ? <p className="text-[11px] text-muted-foreground">{l.notes}</p> : null}
              </div>
              <StatusBadge tone={toneForLead(l.stage)}>{l.stage}</StatusBadge>
            </div>
          ))}
        </Block>

        <Block title="Quotes">
          {quotes.length === 0 ? <Empty msg="No quotes." /> : quotes.map((q) => (
            <Link to="/quotes/$id" params={{ id: q.id }} key={q.id} className="flex items-center justify-between surface rounded-2xl p-3 border border-border">
              <div>
                <p className="text-sm font-medium">{q.number} · {q.category}</p>
                <p className="text-[11px] text-muted-foreground">{fmtMoney(q.lines.reduce((a, x) => a + x.qty * x.price, 0))}</p>
              </div>
              <StatusBadge tone={q.status === "Accepted" ? "success" : q.status === "Sent" ? "info" : "muted"}>{q.status}</StatusBadge>
            </Link>
          ))}
        </Block>
        {dbId ? (
          <div className="flex items-center gap-2 px-1 text-[11px] text-muted-foreground">
            <Database className="h-3 w-3 text-emerald-500" />
            <span>Linked to database record <span className="font-mono">{dbId.slice(0, 8)}</span></span>
          </div>
        ) : (
          <div className="surface rounded-2xl border border-amber-500/40 bg-amber-500/5 p-3 space-y-2">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">Local legacy record</p>
                <p className="text-[11px] text-muted-foreground">
                  Notes, files and links require a database record. Import to unlock linking to properties, quotes and jobs.
                </p>
              </div>
            </div>
            <Button size="sm" className="w-full" onClick={() => setImportOpen(true)}>
              <Upload className="h-4 w-4 mr-1" /> Import to database
            </Button>
          </div>
        )}
        {dbId && <RelationshipsPanel kind="customer" id={dbId} linkables={["property", "quote", "job", "invoice"]} />}
        {dbId && <NotesPanel entity_kind="customer" entity_id={dbId} />}
        {dbId && <AttachmentsPanel entity_kind="customer" entity_id={dbId} />}

        <ImportLegacyCustomerDialog
          open={importOpen}
          onOpenChange={setImportOpen}
          legacy={{ legacy_id: id, name: c.name, phone: c.phone, email: c.email, address: c.address }}
          onImported={onImported}
        />




        <button
          onClick={() => { if (confirm("Delete customer?")) { store.set((s) => ({ ...s, customers: s.customers.filter((x) => x.id !== id) })); recordEvent({ name: "customer.deleted", pillar: "communications", cellKind: "customer", cellId: id, payload: { name: c.name } }); router.navigate({ to: "/customers" }); } }}
          className="w-full text-sm text-destructive py-3 inline-flex items-center justify-center gap-2"
        >
          <Trash2 className="h-4 w-4" /> Delete customer
        </button>
      </div>
    </div>
  );
}

function Row({ icon: Icon, label, href }: any) {
  const inner = (
    <div className="flex items-center gap-3 text-sm">
      <Icon className="h-4 w-4 text-muted-foreground" />
      <span className="truncate">{label}</span>
    </div>
  );
  return href ? <a href={href}>{inner}</a> : inner;
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-xs uppercase tracking-wider text-muted-foreground mb-2 px-1">{title}</h2>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

function Empty({ msg }: { msg: string }) {
  return <div className="text-xs text-muted-foreground px-1">{msg}</div>;
}

function PortalLinkCard({ dbId }: { dbId: string | null }) {
  const [copied, setCopied] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [rotating, setRotating] = useState(false);

  useEffect(() => {
    if (!dbId) { setToken(null); return; }
    let cancelled = false;
    setLoading(true);
    import("@/integrations/supabase/client").then(({ supabase }) =>
      supabase.from("customers").select("public_token").eq("id", dbId).single().then(({ data }) => {
        if (cancelled) return;
        setToken((data as { public_token?: string } | null)?.public_token ?? null);
        setLoading(false);
      }),
    );
    return () => { cancelled = true; };
  }, [dbId]);

  const url = token && typeof window !== "undefined" ? `${window.location.origin}/portal/c/${token}` : "";
  const copy = async () => {
    if (!url) return;
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {}
  };
  const rotate = async () => {
    if (!dbId) return;
    if (!window.confirm("Rotate this customer's portal link? The previous link will stop working.")) return;
    setRotating(true);
    try {
      const { rotateCustomerPortalToken } = await import("@/modules/customer-portal/lib/portal.functions");
      const { token: newToken } = await rotateCustomerPortalToken({ data: { customerId: dbId } });
      setToken(newToken);
    } catch (e) {
      window.alert("Could not rotate link: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setRotating(false);
    }
  };

  return (
    <div className="surface rounded-2xl p-4 border border-border shadow-card">
      <div className="flex items-center gap-2 mb-2">
        <Link2 className="h-4 w-4 text-primary" />
        <p className="text-sm font-semibold">Customer portal</p>
      </div>
      {!dbId ? (
        <p className="text-[11px] text-muted-foreground">
          Import this customer to the database (button above) to generate a private portal share link.
        </p>
      ) : (
        <>
          <p className="text-[11px] text-muted-foreground mb-3">
            Share this private link — no login needed. They'll see jobs, quotes, invoices, photos and documents.
          </p>
          <div className="flex gap-2">
            <button
              onClick={copy}
              disabled={!token || loading}
              className="flex-1 py-2.5 rounded-xl gradient-primary text-primary-foreground text-sm font-semibold disabled:opacity-60"
            >
              {loading ? "Loading…" : copied ? "Copied!" : "Copy portal link"}
            </button>
            {token && (
              <a
                href={`/portal/c/${token}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2.5 rounded-xl bg-secondary border border-border text-sm font-medium inline-flex items-center gap-1"
              >
                Open <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
          <button
            onClick={rotate}
            disabled={rotating || !token}
            className="mt-2 text-[11px] text-muted-foreground hover:text-foreground underline disabled:opacity-50"
          >
            {rotating ? "Rotating…" : "Rotate link (invalidate previous)"}
          </button>
        </>
      )}
    </div>
  );
}

