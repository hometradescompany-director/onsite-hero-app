// Atlas — Hub Registry. Industry projections and federated customer products.
import { pageHead } from "@/lib/site";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowUpRight, GitCompare, Layers, Boxes, ShieldAlert, Sprout } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard, MetricCard, SectionHeader } from "@/components/htc";
import { HubIcon, HubSwitcher, hubAccentClass } from "@/components/atlas/HubSwitcher";
import {
  INDUSTRY_HUBS,
  CLASSIFICATION,
  TIER_LABEL,
  TIER_ORDER,
  byTier,
  sharedRegistryKinds,
  useActiveHub,
} from "@/atlas";
import type { ComponentTier } from "@/atlas";
import { HUB_DIRECTORY } from "@/atlas/hub-directory";
import { cn } from "@/lib/utils";
import { CommercialHubDirectory } from "@/components/atlas-public/CommercialHubDirectory";

export const Route = createFileRoute("/_app/more/hubs/")({
  head: () =>
    pageHead("Hub registry", "The registry of hubs declared in Atlas and their current status."),
  component: HubRegistryPage,
});

const POSTURE_TONE: Record<string, string> = {
  extracted: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  "extract-next": "bg-sky-500/15 text-sky-400 border-sky-500/30",
  hold: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  "fork-per-industry": "bg-fuchsia-500/15 text-fuchsia-400 border-fuchsia-500/30",
};

function HubRegistryPage() {
  const { hubId } = useActiveHub();
  const [tier, setTier] = useState<ComponentTier | "all">("all");

  const shared = useMemo(sharedRegistryKinds, []);
  const registryCount = useMemo(
    () => INDUSTRY_HUBS.reduce((n, h) => n + h.registries.length, 0),
    [],
  );
  const rows = tier === "all" ? CLASSIFICATION : byTier(tier);

  return (
    <div className="pb-8">
      <PageHeader
        title="Hub Registry"
        subtitle="One substrate · industry and customer environments"
        back="/more"
        right={<HubSwitcher compact />}
      />

      <div className="px-4 pt-4 space-y-6">
        <div className="grid grid-cols-2 gap-3">
          <MetricCard
            label="Hubs"
            value={HUB_DIRECTORY.length}
            icon={Boxes}
            hint={`${INDUSTRY_HUBS.length} industry projections`}
          />
          <MetricCard
            label="Industry registries"
            value={registryCount}
            icon={Layers}
            tone="info"
            hint={`${shared.length} shared kinds`}
          />
        </div>

        <CommercialHubDirectory />

        <section>
          <SectionHeader eyebrow="Projections" title="Hubs" />
          <div className="space-y-2.5">
            {HUB_DIRECTORY.map((h) => {
              const card = (
                <HtcCard variant="glass" interactive className="p-4">
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        "grid place-items-center h-11 w-11 rounded-xl border shrink-0",
                        hubAccentClass(h.accent),
                      )}
                    >
                      <HubIcon hubId={h.id} className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-[15px] truncate">{h.name}</p>
                        {h.kind === "industry" && h.id === hubId && (
                          <span className="text-[8px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-primary/15 text-primary">
                            active
                          </span>
                        )}
                      </div>
                      <p className="text-[11.5px] text-muted-foreground">{h.tagline}</p>
                      <p className="text-[11px] text-muted-foreground/80 mt-2 leading-snug">
                        <span className="text-foreground/80 font-medium">Pressure:</span>{" "}
                        {h.pressureAxis}
                      </p>
                      <div className="flex flex-wrap gap-1.5 mt-2.5">
                        {h.kind === "industry" ? (
                          <>
                            <Chip>{h.spine.length} spine stages</Chip>
                            <Chip>{h.registries.length} registries</Chip>
                            <Chip>{h.consoles.length} consoles</Chip>
                            <Chip>{h.status}</Chip>
                          </>
                        ) : (
                          <Chip>Snapshot · live commissioning pending</Chip>
                        )}
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  </div>
                </HtcCard>
              );
              return h.kind === "industry" ? (
                <Link key={h.id} to="/more/hubs/$hubId" params={{ hubId: h.id }} className="block">
                  {card}
                </Link>
              ) : (
                <a key={h.id} href={h.href} target="_blank" rel="noopener noreferrer" className="block">
                  {card}
                </a>
              );
            })}
          </div>
        </section>

        <Link to="/more/hubs/genesis" className="block">
          <HtcCard variant="elevated" interactive className="p-4 flex items-center gap-3">
            <span className="grid place-items-center h-11 w-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 shrink-0">
              <Sprout className="h-5 w-5" />
            </span>
            <div className="flex-1 min-w-0">
              <p className="font-semibold">Hub Genesis</p>
              <p className="text-[11.5px] text-muted-foreground">
                Cores, projections, candidate hubs, nexuses, unknown frontier
              </p>
            </div>
            <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
          </HtcCard>
        </Link>

        <Link to="/more/hubs/comparison" className="block">
          <HtcCard variant="elevated" interactive className="p-4 flex items-center gap-3">
            <span className="grid place-items-center h-11 w-11 rounded-xl gradient-primary text-primary-foreground shadow-glow shrink-0">
              <GitCompare className="h-5 w-5" />
            </span>
            <div className="flex-1 min-w-0">
              <p className="font-semibold">Comparison report</p>
              <p className="text-[11.5px] text-muted-foreground">
                What survived, what forked, what failed, what became necessary
              </p>
            </div>
            <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
          </HtcCard>
        </Link>

        <section>
          <SectionHeader
            eyebrow="Before extraction"
            title="Component classification"
            right={
              <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                <ShieldAlert className="h-3 w-3" /> classify, then extract
              </span>
            }
          />
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4">
            {(["all", ...TIER_ORDER] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTier(t as ComponentTier | "all")}
                className={cn(
                  "shrink-0 text-[10.5px] font-semibold rounded-lg px-2.5 py-1.5 border transition",
                  tier === t
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "border-border/60 text-muted-foreground hover:text-foreground",
                )}
              >
                {t === "all"
                  ? `All ${CLASSIFICATION.length}`
                  : `${TIER_LABEL[t]} ${byTier(t).length}`}
              </button>
            ))}
          </div>
          <div className="space-y-2">
            {rows.map((c) => (
              <HtcCard key={c.path} variant="quiet" className="p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold leading-tight">{c.name}</p>
                    <p className="num text-[10px] font-mono text-muted-foreground truncate">
                      {c.path}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded border",
                      POSTURE_TONE[c.posture],
                    )}
                  >
                    {c.posture}
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground mt-1.5 leading-snug">
                  {c.rationale}
                </p>
                <p className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground/70 mt-2">
                  {TIER_LABEL[c.tier]}
                </p>
              </HtcCard>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[9.5px] uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-muted/50 border border-border/60 text-muted-foreground">
      {children}
    </span>
  );
}
