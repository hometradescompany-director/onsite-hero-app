// Legacy Import — controlled migration surface.
// DOCTRINE: legacy Zustand records are read-only until explicitly imported.
// This screen lists every mock customer and shows possible DB matches with
// confidence scores, plus explicit Import / Link / Skip actions.
import { pageHead } from "@/lib/site";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { PageHeader } from "@/components/PageHeader";
import { useStore } from "@/lib/store";
import {
  findCustomerDuplicates, createCustomer, type DuplicateMatch,
} from "@/modules/entity-core";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertTriangle, CheckCircle2, Database, RefreshCw, SkipForward, Upload } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/more/legacy-import")({
  head: () => pageHead("Legacy import", "Bring records from earlier systems into Atlas after a dry run."),
  component: LegacyImport,
});

type RowState = {
  status: "pending" | "importing" | "imported" | "linked" | "skipped";
  dbId?: string;
  matches?: DuplicateMatch[];
};

function LegacyImport() {
  const legacyCustomers = useStore((s) => s.customers);
  const [rows, setRows] = useState<Record<string, RowState>>({});
  const findDup = useServerFn(findCustomerDuplicates);
  const create = useServerFn(createCustomer);

  // Restore any prior imports from sessionStorage (same key used by the
  // customer detail page) so this screen reflects existing progress.
  useEffect(() => {
    const next: Record<string, RowState> = {};
    for (const c of legacyCustomers) {
      const key = `htc:legacy-customer-import:${c.id}`;
      const dbId = typeof window !== "undefined" ? window.sessionStorage.getItem(key) : null;
      if (dbId) next[c.id] = { status: "imported", dbId };
    }
    setRows((r) => ({ ...next, ...r }));
  }, [legacyCustomers]);

  const scanAll = async () => {
    for (const c of legacyCustomers) {
      if (rows[c.id]?.status === "imported") continue;
      try {
        const matches = await findDup({ data: { name: c.name, email: c.email, phone: c.phone } });
        setRows((r) => ({ ...r, [c.id]: { ...r[c.id], status: r[c.id]?.status ?? "pending", matches } }));
      } catch { /* ignore, per-row */ }
    }
  };
  useEffect(() => { void scanAll(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [legacyCustomers.length]);

  const doImport = async (c: typeof legacyCustomers[number], mode: "create_anyway" | "use_existing", existingId?: string) => {
    setRows((r) => ({ ...r, [c.id]: { ...r[c.id], status: "importing" } }));
    try {
      const res = await create({ data: {
        name: c.name, email: c.email, phone: c.phone, address: c.address,
        on_duplicate: mode,
        use_existing_id: existingId,
        legacy_source_id: c.id,
      } });
      try { window.sessionStorage.setItem(`htc:legacy-customer-import:${c.id}`, res.id); } catch { /* ignore */ }
      setRows((r) => ({ ...r, [c.id]: {
        status: mode === "use_existing" ? "linked" : "imported",
        dbId: res.id, matches: r[c.id]?.matches,
      } }));
      toast.success(mode === "use_existing" ? `Linked ${c.name}` : `Imported ${c.name}`);
    } catch (e) {
      setRows((r) => ({ ...r, [c.id]: { ...r[c.id], status: "pending" } }));
      toast.error((e as Error).message);
    }
  };

  const skip = (id: string) => setRows((r) => ({ ...r, [id]: { ...r[id], status: "skipped" } }));

  const summary = useMemo(() => {
    let done = 0, pending = 0, dup = 0;
    for (const c of legacyCustomers) {
      const s = rows[c.id];
      if (s?.status === "imported" || s?.status === "linked") done++;
      else if (s?.status === "skipped") continue;
      else pending++;
      if ((s?.matches?.length ?? 0) > 0 && s?.status !== "imported" && s?.status !== "linked") dup++;
    }
    return { done, pending, dup, total: legacyCustomers.length };
  }, [legacyCustomers, rows]);

  return (
    <div className="pb-16">
      <PageHeader title="Legacy import" subtitle="Zustand customers → canonical database" back="/more" />
      <div className="px-4 pt-4 space-y-3">
        <div className="grid grid-cols-4 gap-2">
          <Stat label="Total" value={summary.total} />
          <Stat label="Imported" value={summary.done} tone="success" />
          <Stat label="Pending" value={summary.pending} tone="warn" />
          <Stat label="Duplicates" value={summary.dup} tone="warn" />
        </div>

        <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 text-xs">
          <AlertTriangle className="h-3.5 w-3.5 mt-0.5 text-amber-600" />
          <span>Nothing is auto-imported. Pick <b>Import</b> to create a new DB record, or <b>Link</b> to attach the legacy slug to an existing match. Legacy records remain in the store as read-only until you finish here.</span>
        </div>

        <div className="flex justify-end">
          <Button size="sm" variant="outline" onClick={scanAll}><RefreshCw className="h-3.5 w-3.5 mr-1" /> Rescan duplicates</Button>
        </div>

        {legacyCustomers.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">No legacy customers in the local store.</p>
        ) : legacyCustomers.map((c) => {
          const s = rows[c.id] ?? { status: "pending" };
          return (
            <div key={c.id} className="surface rounded-2xl border border-border p-3 space-y-2">
              <div className="flex items-start gap-2">
                <div className="flex-1 min-w-0">
                  <Link to="/customers/$id" params={{ id: c.id }} className="text-sm font-medium truncate hover:underline">{c.name}</Link>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {[c.email, c.phone, c.address].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <StatusPill state={s.status} />
              </div>

              {s.status === "pending" && (s.matches?.length ?? 0) > 0 && (
                <div className="space-y-1">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Possible duplicates</p>
                  {s.matches!.map((m) => (
                    <div key={m.id} className="flex items-center gap-2 rounded-lg border border-border bg-secondary/50 p-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium truncate">{m.name}</p>
                        <p className="text-[10px] text-muted-foreground truncate">
                          {[m.email, m.phone].filter(Boolean).join(" · ")} · matched {m.matched_on.join(", ")}
                        </p>
                      </div>
                      <Badge variant="outline" className="text-[10px]">{Math.round(m.score * 100)}%</Badge>
                      <Button size="sm" variant="secondary" className="h-7 text-xs" onClick={() => doImport(c, "use_existing", m.id)}>
                        Link
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              {s.status === "pending" && (
                <div className="grid grid-cols-2 gap-2">
                  <Button size="sm" onClick={() => doImport(c, "create_anyway")}>
                    <Upload className="h-3.5 w-3.5 mr-1" /> Import as new
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => skip(c.id)}>
                    <SkipForward className="h-3.5 w-3.5 mr-1" /> Skip
                  </Button>
                </div>
              )}

              {s.dbId && (
                <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                  <Database className="h-3 w-3 text-emerald-500" />
                  <span className="font-mono">{s.dbId.slice(0, 8)}</span>
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: "success" | "warn" }) {
  const color = tone === "success" ? "text-emerald-600" : tone === "warn" ? "text-amber-600" : "";
  return (
    <div className="surface rounded-xl border border-border p-2 text-center">
      <p className={`text-lg font-semibold ${color}`}>{value}</p>
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
    </div>
  );
}

function StatusPill({ state }: { state: RowState["status"] }) {
  if (state === "imported") return <Badge className="text-[10px] bg-emerald-500/15 text-emerald-700 border-emerald-500/30" variant="outline"><CheckCircle2 className="h-3 w-3 mr-1" /> Imported</Badge>;
  if (state === "linked")   return <Badge className="text-[10px] bg-blue-500/15 text-blue-700 border-blue-500/30" variant="outline">Linked</Badge>;
  if (state === "skipped")  return <Badge variant="outline" className="text-[10px]">Skipped</Badge>;
  if (state === "importing")return <Badge variant="outline" className="text-[10px]">Importing…</Badge>;
  return <Badge variant="outline" className="text-[10px]">Pending</Badge>;
}
