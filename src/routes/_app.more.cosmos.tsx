import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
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
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { CosmosView } from "@/components/cosmos/CosmosView";
import {
  buildCosmos,
  computeCosmosHealth,
  surveyCosmos,
  EMPTY_TELEMETRY,
  SEVERITY_LABEL,
  type CosmosLayer,
  type CosmosNode,
  type HealthSeverity,
} from "@/modules/cosmos";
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


export const Route = createFileRoute("/_app/more/cosmos")({
  component: CosmosPage,
  head: () => ({
    meta: [
      { title: "Cosmos — the spatial projection of Atlas" },
      {
        name: "description",
        content:
          "Navigate Atlas as a map: domains as galaxies, consoles as star systems, modules as planets, registries as moons.",
      },
      { property: "og:title", content: "Cosmos — the spatial projection of Atlas" },
      {
        property: "og:description",
        content: "Every body on the map is a real system object. Descend to reach it.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

const KIND_LABEL: Record<CosmosNode["kind"], string> = {
  universe: "Universe",
  galaxy: "Galaxy · Domain",
  system: "Star system · Console",
  planet: "Planet · Module",
  moon: "Moon · Registry",
  belt: "Belt object · Unowned registry",
};

const LIGHT_LABEL: Record<CosmosNode["luminosity"], string> = {
  bright: "Observed · live",
  lit: "Partially observed",
  dim: "Contract only",
  dark: "Dark object · declared, not observed",
};

function CosmosPage() {
  const nav = useNavigate();
  const map = useMemo(() => buildCosmos(), []);
  const [path, setPath] = useState<CosmosNode[]>([map.universe]);
  const [selected, setSelected] = useState<CosmosNode | null>(null);
  const [layer, setLayer] = useState<CosmosLayer>("none");

  const focus = path[path.length - 1];
  const survey = useMemo(() => surveyCosmos(focus), [focus]);

  const fetchTelemetry = useServerFn(getCosmosTelemetry);
  const telemetryQuery = useQuery({
    queryKey: ["cosmos", "telemetry"],
    queryFn: () => fetchTelemetry(),
    enabled: layer !== "none",
    staleTime: 60_000,
  });
  const telemetry = telemetryQuery.data ?? EMPTY_TELEMETRY;

  const health = useMemo(() => {
    if (layer === "none") return null;
    return computeCosmosHealth(focus, layer, telemetry);
  }, [focus, layer, telemetry]);

  const descend = (node: CosmosNode) => {
    if (node.children.length === 0) return;
    setPath((p) => [...p, node]);
    setSelected(null);
  };


  return (
    <div>
      <PageHeader
        title="Cosmos"
        subtitle="The spatial projection of Atlas · every body is a real system object"
        back="/more"
      />

      <div className="px-4 pt-3 pb-8 space-y-4">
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

        <CosmosView
          map={map}
          path={path}
          onDescend={descend}
          onSelect={setSelected}
          selectedId={selected?.id}
        />

        {/* civilisation health at this scale */}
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
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              Tap a body to inspect it. Cosmos invents nothing — every object here
              is a Domain, Console, Module or Registry already declared in the
              Operating System.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
