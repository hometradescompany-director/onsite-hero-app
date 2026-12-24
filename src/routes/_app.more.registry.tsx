// Registry Console — Mission Control surface for the Universal Registry Framework.
import { pageHead } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard, MetricCard, SectionHeader, LivePulse } from "@/components/htc";
import { Activity, ShieldCheck, AlertTriangle, Sparkles, Plus, X, ArrowUpRight, Search } from "lucide-react";
import { toast } from "sonner";
import {
  listRegistries, getRegistryDetail, getRegistryHealth,
  listTablesMissingEventTriggers, listProvenance, listSubscriptions, upsertSubscription,
  syncRegistryManifest, birthRegistry, graduateRegistry,
  REGISTRY_MANIFEST, scoreContract, DUTY_KEYS, complianceRatio,
  type RegistryDefinition, type RegistryHealthRow, type RegistryStatus,
} from "@/modules/registry";
import { listRecentSystemEvents } from "@/modules/steward";

export const Route = createFileRoute("/_app/more/registry")({
  head: () => pageHead("Registry console", "Inspect the registries declared in Atlas and their definitions."), component: RegistryConsole });

const STATUS_TONE: Record<RegistryDefinition["status"], string> = {
  live: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  partial: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  contract: "bg-sky-500/15 text-sky-400 border-sky-500/30",
  planned: "bg-muted text-muted-foreground border-border",
};

const PILLARS: RegistryDefinition["pillar"][] = ["operations","intelligence","communications","strategy","steward"];
const FILTERS: (RegistryStatus | "all")[] = ["all","live","contract","partial","planned"];

function RegistryConsole() {
  const fetchHealth = useServerFn(getRegistryHealth);
  const fetchViolations = useServerFn(listTablesMissingEventTriggers);
  const [selected, setSelected] = useState<string | null>(null);
  const [birthOpen, setBirthOpen] = useState(false);
  const [filter, setFilter] = useState<RegistryStatus | "all">("all");
  const [query, setQuery] = useState("");

  const health = useQuery({
    queryKey: ["registry-health"],
    queryFn: () => fetchHealth(),
    staleTime: 15_000,
  });

  const violations = useQuery({
    queryKey: ["registry-violations"],
    queryFn: () => fetchViolations(),
    staleTime: 60_000,
  });

  const healthByKind = useMemo(() => {
    const map = new Map<string, RegistryHealthRow>();
    for (const r of (health.data?.rows ?? []) as RegistryHealthRow[]) map.set(r.kind, r);
    return map;
  }, [health.data]);

  const counts = useMemo(() => {
    const c = { live: 0, partial: 0, contract: 0, planned: 0 };
    for (const r of REGISTRY_MANIFEST) c[r.status]++;
    return c;
  }, []);

  const globalCompliance = useMemo(() => {
    let green = 0, total = 0;
    for (const r of REGISTRY_MANIFEST) {
      if (r.status === "planned") continue;
      const cr = complianceRatio(r);
      green += cr.green; total += cr.total;
    }
    return { green, total, pct: total ? Math.round((green / total) * 100) : 0 };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return REGISTRY_MANIFEST.filter((r) => {
      if (filter !== "all" && r.status !== filter) return false;
      if (!q) return true;
      return r.kind.includes(q) || r.name.toLowerCase().includes(q) || r.description.toLowerCase().includes(q);
    });
  }, [filter, query]);

  return (
    <div className="pb-16">
      <PageHeader
        title="Registry Console"
        subtitle="Universal Registry Framework · doctrine live"
        back="/more"
        right={
          <button
            onClick={() => setBirthOpen(true)}
            className="inline-flex items-center gap-1 rounded-full bg-primary/15 text-primary text-xs font-semibold px-3 py-1.5 border border-primary/30"
          >
            <Plus className="h-3.5 w-3.5" /> Birth
          </button>
        }
      />

      <div className="px-4 pt-4 space-y-5">
        <div className="grid grid-cols-4 gap-2.5">
          <MetricCard label="Live" value={counts.live} icon={ShieldCheck} tone="success" />
          <MetricCard label="Contract" value={counts.contract} icon={Sparkles} tone="info" />
          <MetricCard label="Planned" value={counts.planned} icon={Activity} />
          <MetricCard label="Violations" value={violations.data?.missing?.length ?? 0} icon={AlertTriangle} tone="warning" />
        </div>

        <HtcCard variant="glass" className="p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Global compliance</p>
            <p className="text-2xl font-semibold tabular-nums">{globalCompliance.pct}<span className="text-sm text-muted-foreground">%</span></p>
          </div>
          <div className="h-2 rounded-full bg-muted overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-sky-400 to-primary transition-all"
                 style={{ width: `${globalCompliance.pct}%` }} />
          </div>
          <p className="text-[11px] text-muted-foreground mt-2 tabular-nums">
            {globalCompliance.green} / {globalCompliance.total} duties fulfilled across {REGISTRY_MANIFEST.length - counts.planned} non-planned registries.
          </p>
        </HtcCard>

        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search registries…"
                   className="w-full bg-muted rounded-full pl-9 pr-3 py-2 text-sm outline-none focus:ring-1 focus:ring-primary/40" />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button key={f} onClick={() => setFilter(f)}
                    className={`text-[10px] uppercase tracking-wider px-2.5 py-1 rounded-full border transition ${
                      filter === f ? "bg-primary text-primary-foreground border-primary" : "border-border text-muted-foreground hover:text-foreground"
                    }`}>
              {f}
            </button>
          ))}
        </div>

        {PILLARS.map((p) => {
          const rows = filtered.filter((r) => r.pillar === p);
          if (!rows.length) return null;
          return (
            <section key={p}>
              <SectionHeader eyebrow={p} title={`${rows.length} registries`} live={p === "steward"} />
              <div className="grid grid-cols-1 gap-2.5">
                {rows.map((r) => (
                  <RegistryCard
                    key={r.kind}
                    def={r}
                    health={healthByKind.get(r.kind)}
                    onOpen={() => setSelected(r.kind)}
                  />
                ))}
              </div>
            </section>
          );
        })}

        {violations.data?.missing?.length ? (
          <HtcCard variant="glass" className="p-4">
            <p className="text-xs uppercase tracking-wider text-amber-400 font-semibold mb-2">Doctrine violations</p>
            <p className="text-[11px] text-muted-foreground mb-2">Public tables emitting no events. Attach a trigger, or promote to a registry with an explicit `emits[]` contract.</p>
            <ul className="text-xs space-y-1 text-muted-foreground">
              {violations.data.missing.map((t) => <li key={t} className="font-mono">· {t}</li>)}
            </ul>
          </HtcCard>
        ) : null}
      </div>

      {selected && <RegistryDrawer kind={selected} onClose={() => setSelected(null)} />}
      {birthOpen && <BirthDialog onClose={() => setBirthOpen(false)} />}
    </div>
  );
}

function RegistryCard({ def, health, onOpen }: { def: RegistryDefinition; health?: RegistryHealthRow; onOpen: () => void }) {
  const ratio = complianceRatio(def);
  const scores = scoreContract(def.duties);
  return (
    <HtcCard variant="glass" interactive onClick={onOpen} className="p-3.5 cursor-pointer">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="font-semibold text-sm truncate">{def.name}</p>
            <span className={`text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded border ${STATUS_TONE[def.status]}`}>
              {def.status}
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">{def.description}</p>
          <div className="flex items-center gap-3 mt-2 text-[10px] text-muted-foreground tabular-nums">
            <span>{health?.event_count ?? 0} events</span>
            <span>·</span>
            <span>{def.tableNames.length} tables</span>
            <span>·</span>
            <span>{health?.subscription_count ?? 0} subs</span>
          </div>
        </div>
        <ComplianceRing scores={scores} ratio={ratio} />
      </div>
    </HtcCard>
  );
}

function ComplianceRing({ scores, ratio }: { scores: Record<string, "green"|"amber"|"red">; ratio: { green: number; total: number } }) {
  const size = 44; const r = 18; const cx = size/2; const cy = size/2;
  const seg = (2 * Math.PI) / DUTY_KEYS.length;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {DUTY_KEYS.map((k, i) => {
          const start = i * seg - Math.PI/2;
          const end = start + seg - 0.08;
          const x1 = cx + r * Math.cos(start), y1 = cy + r * Math.sin(start);
          const x2 = cx + r * Math.cos(end),   y2 = cy + r * Math.sin(end);
          const color = scores[k] === "green" ? "#10b981" : scores[k] === "amber" ? "#f59e0b" : "#ef4444";
          return <path key={k} d={`M ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2}`} stroke={color} strokeWidth={3.5} fill="none" strokeLinecap="round" />;
        })}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-[10px] font-semibold tabular-nums">
        {ratio.green}/{ratio.total}
      </div>
    </div>
  );
}

function RegistryDrawer({ kind, onClose }: { kind: string; onClose: () => void }) {
  const qc = useQueryClient();
  const getDetail = useServerFn(getRegistryDetail);
  const listSubs = useServerFn(listSubscriptions);
  const listProv = useServerFn(listProvenance);
  const listEvents = useServerFn(listRecentSystemEvents);
  const graduate = useServerFn(graduateRegistry);
  const addSub = useServerFn(upsertSubscription);

  const detail = useQuery({ queryKey: ["registry", kind], queryFn: () => getDetail({ data: { kind } }) });
  const subs = useQuery({ queryKey: ["registry-subs", kind], queryFn: () => listSubs({ data: { registry_kind: kind } }) });
  const prov = useQuery({ queryKey: ["registry-prov", kind], queryFn: () => listProv({ data: { entity_kind: kind, limit: 20 } }) });
  const events = useQuery({ queryKey: ["registry-events", kind], queryFn: () => listEvents({ data: { limit: 20, cellKind: kind } as any }) });

  const def = detail.data?.definition;
  const runtimeStatus = (detail.data?.runtime as any)?.status as RegistryStatus | undefined;
  const scores = def ? scoreContract(def.duties) : undefined;
  const [pattern, setPattern] = useState("");

  const graduateMut = useMutation({
    mutationFn: () => graduate({ data: { kind } }),
    onSuccess: (r) => {
      toast.success(r.alreadyLive ? "Already live." : `${kind} promoted to live.`);
      qc.invalidateQueries({ queryKey: ["registry"] });
      qc.invalidateQueries({ queryKey: ["registry-events", kind] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const addSubMut = useMutation({
    mutationFn: () => addSub({ data: { registry_kind: kind, event_pattern: pattern.trim(), is_active: true } }),
    onSuccess: () => {
      toast.success("Subscription added.");
      setPattern("");
      qc.invalidateQueries({ queryKey: ["registry-subs", kind] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-xl flex flex-col">
      <div className="safe-top sticky top-0 border-b border-border px-4 py-3 flex items-center gap-3 bg-background/70">
        <button aria-label="Close" onClick={onClose} className="grid place-items-center h-9 w-9 rounded-full hover:bg-accent"><X className="h-5 w-5" /></button>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{def?.pillar}</p>
          <h2 className="text-lg font-semibold truncate">{def?.name ?? kind}</h2>
        </div>
        {def && <LivePulse />}
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
        {def && (
          <>
            <HtcCard variant="glass" className="p-4">
              <p className="text-xs text-muted-foreground">{def.description}</p>
              <div className="grid grid-cols-3 gap-2 mt-3 text-[10px] uppercase tracking-wider text-muted-foreground">
                <div><p className="text-foreground text-sm normal-case">{def.status}</p>manifest</div>
                <div><p className="text-foreground text-sm normal-case">{runtimeStatus ?? "—"}</p>runtime</div>
                <div><p className="text-foreground text-sm normal-case">{def.ownerModule}</p>owner</div>
              </div>
              {def.status === "contract" && runtimeStatus !== "live" && (
                <button onClick={() => graduateMut.mutate()} disabled={graduateMut.isPending}
                        className="mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-xs font-semibold py-2 disabled:opacity-50">
                  <ArrowUpRight className="h-3.5 w-3.5" />
                  {graduateMut.isPending ? "Graduating…" : "Graduate to live"}
                </button>
              )}
            </HtcCard>

            <section>
              <SectionHeader eyebrow="Seven duties" title="Compliance" />
              <HtcCard variant="quiet" className="p-3 space-y-2">
                {DUTY_KEYS.map((k) => {
                  const s = scores![k];
                  const val = def.duties[k];
                  return (
                    <div key={k} className="flex items-start gap-2 text-xs">
                      <span className={`mt-1 h-2 w-2 rounded-full shrink-0 ${s === "green" ? "bg-emerald-400" : s === "amber" ? "bg-amber-400" : "bg-red-400"}`} />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold capitalize">{k}</p>
                        <p className="text-muted-foreground break-words">{Array.isArray(val) ? (val.length ? val.join(" · ") : "—") : (val || "—")}</p>
                      </div>
                    </div>
                  );
                })}
              </HtcCard>
            </section>

            <section>
              <SectionHeader eyebrow="Recent" title="Events" live />
              <div className="space-y-1.5">
                {(events.data?.events ?? []).length === 0 && <p className="text-xs text-muted-foreground px-1">No events yet.</p>}
                {(events.data?.events ?? []).map((e: any) => (
                  <div key={e.id} className="surface rounded-xl border border-border px-3 py-2 text-xs">
                    <p className="font-mono truncate">{e.name}</p>
                    <p className="text-[10px] text-muted-foreground">{e.pillar} · {new Date(e.occurred_at).toLocaleString()}</p>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <SectionHeader eyebrow="Provenance" title={`${prov.data?.rows.length ?? 0} sources`} />
              <div className="space-y-1.5">
                {(prov.data?.rows ?? []).length === 0 && <p className="text-xs text-muted-foreground px-1">No provenance recorded yet.</p>}
                {(prov.data?.rows ?? []).map((p: any) => (
                  <div key={p.id} className="surface rounded-xl border border-border px-3 py-2 text-xs">
                    <p className="font-mono">{p.source}{p.source_ref ? ` · ${p.source_ref}` : ""}</p>
                    <p className="text-[10px] text-muted-foreground">{new Date(p.captured_at).toLocaleString()}</p>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <SectionHeader eyebrow="Subscriptions" title={`${subs.data?.rows.length ?? 0} patterns`} />
              <div className="space-y-1.5 mb-2">
                {(subs.data?.rows ?? []).length === 0 && <p className="text-xs text-muted-foreground px-1">No subscriptions declared.</p>}
                {(subs.data?.rows ?? []).map((s: any) => (
                  <div key={s.id} className="surface rounded-xl border border-border px-3 py-2 text-xs flex items-center justify-between">
                    <p className="font-mono">{s.event_pattern}</p>
                    <span className={`text-[9px] px-1.5 py-0.5 rounded ${s.is_active ? "bg-emerald-500/15 text-emerald-400" : "bg-muted text-muted-foreground"}`}>
                      {s.is_active ? "active" : "paused"}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex gap-1.5">
                <input value={pattern} onChange={(e) => setPattern(e.target.value)}
                       placeholder="event.pattern.* (admin)"
                       className="flex-1 bg-muted rounded-lg px-3 py-2 text-xs font-mono" />
                <button onClick={() => addSubMut.mutate()} disabled={addSubMut.isPending || !pattern.trim()}
                        className="rounded-lg bg-primary text-primary-foreground text-xs font-semibold px-3 disabled:opacity-50">
                  {addSubMut.isPending ? "…" : "Add"}
                </button>
              </div>
            </section>

            {def.permissionKeys.length > 0 && (
              <section>
                <SectionHeader eyebrow="Guarded by" title="Permissions" />
                <div className="flex flex-wrap gap-1.5">
                  {def.permissionKeys.map((k) => (
                    <span key={k} className="text-[10px] font-mono px-2 py-1 rounded-md border border-border bg-muted">{k}</span>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function BirthDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const birth = useServerFn(birthRegistry);
  const sync = useServerFn(syncRegistryManifest);
  const [kind, setKind] = useState("");
  const [name, setName] = useState("");
  const [pillar, setPillar] = useState<RegistryDefinition["pillar"]>("operations");
  const [description, setDescription] = useState("");

  const birthMut = useMutation({
    mutationFn: () => birth({ data: { kind, name, pillar, description } }),
    onSuccess: () => { toast.success(`Registry '${kind}' born as contract.`); qc.invalidateQueries(); onClose(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const syncMut = useMutation({
    mutationFn: () => sync(),
    onSuccess: (r) => { toast.success(`Synced ${r.synced} registries · ${r.changes} changes`); qc.invalidateQueries(); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-xl grid place-items-center px-4">
      <HtcCard variant="glass" className="w-full max-w-md p-5 space-y-3">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Birth pattern</p>
            <h3 className="text-lg font-semibold">New registry</h3>
          </div>
          <button aria-label="Close" onClick={onClose} className="grid place-items-center h-8 w-8 rounded-full hover:bg-accent"><X className="h-4 w-4" /></button>
        </div>
        <input value={kind} onChange={(e) => setKind(e.target.value)} placeholder="kind (snake_case)"
               className="w-full bg-muted rounded-lg px-3 py-2 text-sm font-mono" />
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Display name"
               className="w-full bg-muted rounded-lg px-3 py-2 text-sm" />
        <select value={pillar} onChange={(e) => setPillar(e.target.value as any)}
                className="w-full bg-muted rounded-lg px-3 py-2 text-sm">
          {PILLARS.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)}
                  placeholder="What does this registry own?" rows={3}
                  className="w-full bg-muted rounded-lg px-3 py-2 text-sm resize-none" />
        <div className="flex gap-2 pt-1">
          <button onClick={() => birthMut.mutate()} disabled={birthMut.isPending}
                  className="flex-1 rounded-lg bg-primary text-primary-foreground text-sm font-semibold py-2.5 disabled:opacity-50">
            {birthMut.isPending ? "Birthing…" : "Birth as contract"}
          </button>
          <button onClick={() => syncMut.mutate()} disabled={syncMut.isPending}
                  className="rounded-lg border border-border text-sm font-semibold px-3 py-2.5 disabled:opacity-50">
            {syncMut.isPending ? "Syncing…" : "Sync manifest"}
          </button>
        </div>
        <p className="text-[10px] text-muted-foreground">No tables are created. Storage lands via a deliberate migration when the first real use case arrives.</p>
      </HtcCard>
    </div>
  );
}
