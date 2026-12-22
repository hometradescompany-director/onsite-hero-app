// Cosmos Console — the Map lens of Atlas.
// Extracted verbatim from the former /more/cosmos route so the spatial
// projection, telemetry, orbits, search and audit trail are preserved whole.
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Activity,
  ChevronRight,
  Compass,
  ExternalLink,
  HeartPulse,
  Hourglass,
  Layers,
  Search,
  ShieldCheck,
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { CosmosView } from "@/components/cosmos/CosmosView";
import { CosmosSearchPanel } from "@/components/cosmos/CosmosSearchPanel";
import { OrbitTimelineInspector } from "@/components/cosmos/OrbitTimelineInspector";
import { AuditTrailDrawer } from "@/components/cosmos/AuditTrailDrawer";
import {
  buildCosmos,
  computeCosmosHealth,
  surveyCosmos,
  EMPTY_TELEMETRY,
  SEVERITY_LABEL,
  orbitsForFocus,
  type CosmosLayer,
  type CosmosNode,
  type CosmosOrbit,
  type HealthSeverity,
} from "@/modules/cosmos";
import { buildCampaignCosmos } from "@/modules/cosmos/campaign-overlay";
import { buildSoftwareConstellationCosmos } from "@/modules/cosmos/software-overlay";
import { CAMPAIGN_ROOT } from "@/modules/software/campaign-identity";
import { getCosmosTelemetry } from "@/lib/cosmos-telemetry.functions";

const LAYERS: Array<{
  id: CosmosLayer;
  label: string;
  icon: typeof Layers;
  hint: string;
}> = [
  { id: "none", label: "Structure", icon: Layers, hint: "Pure projection — luminosity only." },
  { id: "decay", label: "Decay", icon: Hourglass, hint: "Time since each registry last emitted, against its declared cadence." },
  { id: "liveness", label: "Liveness", icon: HeartPulse, hint: "Declared status against observed evidence, including device heartbeat." },
  { id: "throughput", label: "Throughput", icon: Activity, hint: "Event volume observed in the last 7 days." },
];

const SEVERITY_DOT: Record<HealthSeverity, string> = {
  ok: "bg-success",
  watch: "bg-info",
  warn: "bg-warning",
  critical: "bg-destructive",
  unknown: "bg-muted-foreground",
};



const KIND_LABEL: Record<CosmosNode["kind"], string> = {
  universe: "Universe",
  galaxy: "Galaxy · Domain",
  system: "Star system · Console",
  planet: "Planet · Module",
  moon: "Moon · Registry",
  belt: "Belt object · Unowned registry",
  star: "Star · Software identity",
};

const LIGHT_LABEL: Record<CosmosNode["luminosity"], string> = {
  bright: "Observed · live",
  lit: "Partially observed",
  dim: "Contract only",
  dark: "Dark object · declared, not observed",
};

export function CosmosConsole({ back, onSelectEntity, immersive = false, active = true }: { active?: boolean; immersive?: boolean; back?: string; onSelectEntity?: (sel: { kind: string; id: string; label: string }) => void }) {
  const nav = useNavigate();
  const canonical = useMemo(() => buildCosmos(), []);
  // Opt-in lens. The canonical domain view stays the default and is never
  // replaced — the campaign view regroups the same bodies, nothing more.
  const [grouping, setGrouping] = useState<"domain" | "campaign" | "software">("domain");
  const map = useMemo(() => {
    if (grouping === "campaign") return buildCampaignCosmos(canonical);
    if (grouping === "software") return buildSoftwareConstellationCosmos();
    return canonical;
  }, [grouping, canonical]);
  const [path, setPath] = useState<CosmosNode[]>([canonical.universe]);
  const [selected, setSelected] = useState<CosmosNode | null>(null);
  const [layer, setLayer] = useState<CosmosLayer>("none");
  const [searchOpen, setSearchOpen] = useState(false);
  const [orbit, setOrbit] = useState<CosmosOrbit | null>(null);
  const [audited, setAudited] = useState<CosmosNode | null>(null);

  // Switching lens returns to the root of that lens. Software reconciliation
  // has no runtime telemetry contract yet, so health overlays fail closed to
  // Structure rather than implying liveness from repository evidence.
  useEffect(() => {
    setPath([map.universe]);
    setSelected(null);
    setOrbit(null);
    if (grouping === "software") setLayer("none");
  }, [map, grouping]);

  useEffect(()=>{if(!active){setSearchOpen(false);setOrbit(null);setAudited(null);}},[active]);

  // ⌘K / Ctrl+K opens the map's address bar.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if(!active)return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);

  const focus = path[path.length - 1];
  const survey = useMemo(() => surveyCosmos(focus), [focus]);
  const orbits = useMemo(() => orbitsForFocus(focus, map), [focus, map]);

  const fetchTelemetry = useServerFn(getCosmosTelemetry);
  const telemetryQuery = useQuery({
    queryKey: ["cosmos", "telemetry"],
    queryFn: () => fetchTelemetry(),
    enabled: active && layer !== "none",
    staleTime: 60_000,
  });
  const telemetry = telemetryQuery.data ?? EMPTY_TELEMETRY;

  const health = useMemo(() => {
    if (layer === "none") return null;
    return computeCosmosHealth(focus, layer, telemetry);
  }, [focus, layer, telemetry]);

  const select = (node: CosmosNode | null) => {
    setSelected(node);
    if (node && onSelectEntity) onSelectEntity({ kind: node.kind, id: node.id, label: node.label });
  };

  const descend = (node: CosmosNode) => {
    if (node.children.length === 0) return;
    setPath((p) => [...p, node]);
    setSelected(null);
    setOrbit(null);
  };



  if (immersive) return (
    <section className="flex h-full min-h-0 flex-col gap-2 p-3" aria-label="Atlas cosmic environment">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button onClick={()=>setSearchOpen(true)} className="rounded-lg border border-border px-3 py-2">Find a body</button>
        {path.map((node,i)=><button key={node.id} onClick={()=>{setPath(path.slice(0,i+1));setSelected(null);setOrbit(null);}} className="rounded-lg border border-border px-3 py-2">{node.label}</button>)}
        <label className="ml-auto">View <select aria-label="Cosmic grouping" value={grouping} onChange={e=>setGrouping(e.target.value as "domain"|"campaign")} className="rounded border border-border bg-background p-2"><option value="domain">Domains</option><option value="campaign">Campaign identities</option></select></label>
        <label>Overlay <select aria-label="Cosmic overlay" value={layer} onChange={e=>setLayer(e.target.value as CosmosLayer)} className="rounded border border-border bg-background p-2">{LAYERS.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
      </div>
      <div className="relative min-h-0 flex-1">
        <CosmosView immersive active={active} map={map} path={path} onDescend={descend} onSelect={select} selectedId={selected?.id} layer={layer} healthByNodeId={health?.byNodeId} orbits={orbits} onSelectOrbit={setOrbit} selectedOrbitId={orbit?.id}/>
        {selected && <aside aria-label="Selected cosmic body" className="absolute bottom-8 right-2 top-2 z-20 w-[min(320px,calc(100%_-_16px))] overflow-auto rounded-xl border border-border bg-background/95 p-4">
          <button onClick={()=>select(null)} className="float-right rounded border border-border px-2 py-1" aria-label="Close body inspector">Close</button>
          <p className="text-xs text-muted-foreground">{KIND_LABEL[selected.kind]}</p><h2 className="mt-4 text-lg font-semibold">{selected.label}</h2><p className="my-3 text-sm">{selected.blurb}</p><p className="break-all text-xs text-muted-foreground">{selected.source}</p><p className="my-3 text-xs">{LIGHT_LABEL[selected.luminosity]}</p>
          {(()=>{const h=health?.byNodeId.get(selected.id);return h?<div className="my-3 rounded border border-border px-3 py-2"><p className="flex items-center gap-2 text-xs font-semibold"><span className={`h-2 w-2 rounded-full ${SEVERITY_DOT[h.severity]}`}/>{LAYERS.find(item=>item.id===layer)!.label} · {SEVERITY_LABEL[h.severity]} · {h.label}</p><p className="mt-1 text-[11px] text-muted-foreground">{h.detail}</p></div>:null;})()}
          {selected.children.length>0 && <button onClick={()=>descend(selected)} className="my-2 block rounded border border-border px-3 py-2">Descend ({selected.children.length})</button>}
          {selected.to && <button onClick={()=>nav({ to: selected.to! })} className="my-2 block rounded bg-primary px-3 py-2 font-semibold text-primary-foreground">Open the real surface</button>}
          <button onClick={()=>setAudited(selected)} className="my-2 block rounded border border-border px-3 py-2">Audit trail</button>
        </aside>}
        {orbit && <aside aria-label="Orbit event inspector" className="absolute bottom-8 left-2 top-2 z-20 w-[min(360px,calc(100%_-_16px))] overflow-auto rounded-xl bg-background/95 p-2"><OrbitTimelineInspector orbit={orbit} onClose={()=>setOrbit(null)}/></aside>}
      </div>
      <p className="text-[10px] text-muted-foreground">A1-A1 remains perspective-dependent · {LAYERS.find(item=>item.id===layer)?.hint}{layer!=="none"&&telemetryQuery.isError?" · telemetry unavailable":""}</p>
      <CosmosSearchPanel open={searchOpen} onClose={()=>setSearchOpen(false)} universe={map.universe} onJump={(nextPath,node)=>{setPath(nextPath.length?nextPath:[map.universe]);setSelected(node);setOrbit(null);}}/>
      {audited && <AuditTrailDrawer node={audited} universe={map.universe} onJump={(nextPath,node)=>{setPath(nextPath.length?nextPath:[map.universe]);setSelected(node);setOrbit(null);}} onClose={()=>setAudited(null)}/>}
    </section>
  );

  return (
    <div>
      <PageHeader
        title="Map"
        subtitle="The spatial lens of Atlas · every body is a real system object"
        back={back}
      />

      <div className="px-4 pt-3 pb-8 space-y-4">
        {/* global address bar — jump to any body by name or ID */}
        <button
          onClick={() => setSearchOpen(true)}
          className="surface flex w-full items-center gap-2 rounded-xl border border-border px-3 py-2.5 text-left text-xs text-muted-foreground hover:text-foreground"
        >
          <Search className="h-4 w-4" />
          <span className="flex-1">Jump to any module, console, domain or registry…</span>
          <kbd className="hidden rounded border border-border px-1.5 py-0.5 font-mono text-[10px] sm:inline">
            ⌘K
          </kbd>
        </button>

        <CosmosSearchPanel
          open={searchOpen}
          onClose={() => setSearchOpen(false)}
          universe={map.universe}
          onJump={(nextPath, node) => {
            setPath(nextPath.length > 0 ? nextPath : [map.universe]);
            setSelected(node);
            setOrbit(null);
          }}
        />

        {/* breadcrumb — scale ladder */}
        <div className="flex flex-wrap items-center gap-1 text-xs">
          {path.map((n, i) => (
            <span key={n.id} className="flex items-center gap-1">
              <button
                onClick={() => {
                  setPath(path.slice(0, i + 1));
                  setSelected(null);
                }}
                className={
                  i === path.length - 1
                    ? "font-semibold text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }
              >
                {n.label}
              </button>
              {i < path.length - 1 && (
                <ChevronRight className="h-3 w-3 text-muted-foreground" />
              )}
            </span>
          ))}
        </div>

        {/* grouping lens — canonical domains, or the campaign-identity lens */}
        <div className="space-y-1.5">
          <div className="flex gap-2">
            {(
              [
                { id: "domain", label: "Domains", hint: "Canonical Atlas spine — the source of truth." },
                {
                  id: "campaign",
                  label: "Campaign identities",
                  hint: `${CAMPAIGN_ROOT.label} lens — the same bodies regrouped. Declared, non-canonical.`,
                },
                {
                  id: "software",
                  label: "Software stars",
                  hint: "Core Constellation lens — federation identities reconciled to repository embodiments.",
                },
              ] as const
            ).map((g) => (
              <button
                key={g.id}
                onClick={() => setGrouping(g.id)}
                aria-pressed={grouping === g.id}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  grouping === g.id
                    ? "gradient-primary border-transparent text-primary-foreground shadow-glow"
                    : "surface border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                <Compass className="h-3.5 w-3.5" />
                {g.label}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground">
            {grouping === "domain"
              ? "Canonical Atlas spine — the source of truth."
              : grouping === "campaign"
                ? `${CAMPAIGN_ROOT.label} lens — the same bodies regrouped. Declared, non-canonical; bodies with no declared campaign identity appear under Unassigned.`
                : "Core Constellation lens — each star is an existing federation identity or repository embodiment. Brightness reflects reconciliation evidence, not runtime health."}
          </p>
        </div>

        {/* health overlay switch */}
        <div className="space-y-2">
          {grouping === "software" && (
            <p className="rounded-xl border border-border bg-background/40 px-3 py-2 text-[11px] text-muted-foreground">
              Software-star luminosity shows federation/repository reconciliation evidence only. Runtime health remains unobserved until a canonical telemetry contract exists.
            </p>
          )}
          <div className="flex gap-2 overflow-x-auto pb-1">
            {LAYERS.map((l) => {
              const Icon = l.icon;
              const active = layer === l.id;
              return (
                <button
                  key={l.id}
                  onClick={() => grouping !== "software" && setLayer(l.id)}
                  aria-pressed={active}
                  disabled={grouping === "software" && l.id !== "none"}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    active
                      ? "gradient-primary border-transparent text-primary-foreground shadow-glow"
                      : "surface border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {l.label}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-muted-foreground">
            {LAYERS.find((l) => l.id === layer)!.hint}
            {layer !== "none" && telemetryQuery.isFetching && " · reading telemetry…"}
            {layer !== "none" && telemetryQuery.isError && " · telemetry unavailable"}
          </p>
        </div>

        <CosmosView
          map={map}
          path={path}
          onDescend={descend}
          onSelect={select}
          selectedId={selected?.id}
          layer={layer}
          healthByNodeId={health?.byNodeId}
          orbits={orbits}
          onSelectOrbit={setOrbit}
          selectedOrbitId={orbit?.id}
        />

        {orbit && (
          <OrbitTimelineInspector orbit={orbit} onClose={() => setOrbit(null)} />
        )}

        {/* readout at this scale */}
        {health ? (
          <div className="grid grid-cols-5 gap-2">
            {(["critical", "warn", "watch", "ok", "unknown"] as const).map((s) => (
              <div
                key={s}
                className="surface rounded-xl border border-border px-2 py-2 text-center"
              >
                <span
                  className={`mx-auto mb-1 block h-1.5 w-1.5 rounded-full ${SEVERITY_DOT[s]}`}
                />
                <p className="text-lg font-semibold">{health.counts[s]}</p>
                <p className="text-[9px] uppercase tracking-wider text-muted-foreground">
                  {s}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-2">
            {(["bright", "lit", "dim", "dark"] as const).map((k) => (
              <div
                key={k}
                className="surface rounded-xl border border-border px-3 py-2 text-center"
              >
                <p className="text-lg font-semibold">{survey[k]}</p>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  {k === "dark" ? "dark" : k}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* what needs attention, worst first */}
        {health && (
          <div className="surface rounded-2xl border border-border p-4 space-y-3">
            <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              Needs attention · {LAYERS.find((l) => l.id === layer)!.label}
            </p>
            {health.attention.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nothing at this scale is warning or critical on this layer.
              </p>
            ) : (
              <ul className="space-y-2">
                {health.attention.slice(0, 8).map(({ node, health: h }) => (
                  <li key={node.id}>
                    <button
                      onClick={() => select(node)}
                      className="flex w-full items-start gap-2.5 rounded-xl border border-border bg-background/40 px-3 py-2 text-left hover:bg-muted"
                    >
                      <span
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${SEVERITY_DOT[h.severity]}`}
                      />
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold">{node.label}</span>
                        <span className="block text-[11px] text-muted-foreground">
                          {SEVERITY_LABEL[h.severity]} · {h.label}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}


        {/* inspector */}
        <div className="surface rounded-2xl border border-border p-4 space-y-2">
          {selected ? (
            <>
              <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                {KIND_LABEL[selected.kind]}
              </p>
              <h2 className="text-base font-semibold">{selected.label}</h2>
              <p className="text-sm text-muted-foreground">{selected.blurb}</p>
              <p className="text-[11px] text-muted-foreground">{selected.source}</p>
              <p className="text-[11px] text-muted-foreground">
                {LIGHT_LABEL[selected.luminosity]}
              </p>
              {health &&
                (() => {
                  const h = health.byNodeId.get(selected.id);
                  if (!h) return null;
                  return (
                    <div className="rounded-xl border border-border bg-background/40 px-3 py-2">
                      <p className="flex items-center gap-2 text-xs font-semibold">
                        <span
                          className={`h-2 w-2 rounded-full ${SEVERITY_DOT[h.severity]}`}
                        />
                        {LAYERS.find((l) => l.id === layer)!.label} ·{" "}
                        {SEVERITY_LABEL[h.severity]} · {h.label}
                      </p>
                      <p className="mt-1 text-[11px] text-muted-foreground">{h.detail}</p>
                    </div>
                  );
                })()}

              <div className="flex flex-wrap gap-2 pt-1">
                {selected.children.length > 0 && (
                  <button
                    onClick={() => descend(selected)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold hover:bg-muted"
                  >
                    <Compass className="h-3.5 w-3.5" />
                    Descend ({selected.children.length})
                  </button>
                )}
                {selected.to && (
                  <button
                    onClick={() => nav({ to: selected.to! })}
                    className="inline-flex items-center gap-1.5 rounded-xl gradient-primary px-3 py-2 text-xs font-semibold text-primary-foreground shadow-glow"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open the real surface
                  </button>
                )}
                <button
                  onClick={() => setAudited(selected)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold hover:bg-muted"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Audit trail
                </button>
              </div>

            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              Tap a body to inspect it. Cosmos invents nothing — every object here
              is projected from an existing Atlas declaration, registry, module,
              console, domain, or reconciled software identity.
            </p>
          )}
        </div>
      </div>

      {audited && (
        <AuditTrailDrawer
          node={audited}
          universe={map.universe}
          onJump={(nextPath, node) => {
            setPath(nextPath.length > 0 ? nextPath : [map.universe]);
            setSelected(node);
            setOrbit(null);
          }}
          onClose={() => setAudited(null)}
        />
      )}
    </div>
  );
}

