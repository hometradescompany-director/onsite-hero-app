// Atlas — single industry hub overview: spine, consoles, registries, lexicon.
import { pageHead } from "@/lib/site";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowUpRight, Languages, ShieldAlert, Waypoints } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard, MetricCard, SectionHeader } from "@/components/htc";
import { HubIcon, hubAccentClass } from "@/components/atlas/HubSwitcher";
import { SpineRail, SpineStageDetail } from "@/components/atlas/SpineRail";
import { getHub } from "@/atlas";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/more/hubs/$hubId/")({
  head: () => pageHead("Hub overview", "Overview of one hub and the consoles it contains."),
  component: HubOverview,
});

const STATUS_TONE: Record<string, string> = {
  live: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  partial: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  contract: "bg-sky-500/15 text-sky-400 border-sky-500/30",
  planned: "bg-muted text-muted-foreground border-border",
};

function HubOverview() {
  const { hubId } = Route.useParams();
  const hub = getHub(hubId);
  const [stageId, setStageId] = useState<string | null>(null);

  if (!hub) {
    return (
      <div>
        <PageHeader title="Unknown hub" back="/more/hubs" />
        <p className="px-4 pt-6 text-sm text-muted-foreground">
          No industry hub is declared with id “{hubId}”.
        </p>
      </div>
    );
  }

  const stage = hub.spine.find((s) => s.id === stageId) ?? null;
  const registries = stageId
    ? hub.registries.filter((r) => r.spineStageId === stageId)
    : hub.registries;

  return (
    <div className="pb-8">
      <PageHeader title={hub.name} subtitle={hub.tagline} back="/more/hubs" />

      <div className="px-4 pt-4 space-y-6">
        <HtcCard variant="glass" className="p-4">
          <div className="flex items-start gap-3">
            <span className={cn("grid place-items-center h-11 w-11 rounded-xl border shrink-0", hubAccentClass(hub.accent))}>
              <HubIcon hubId={hub.id} className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                Pressure axis
              </p>
              <p className="text-[12.5px] leading-snug mt-0.5">{hub.pressureAxis}</p>
            </div>
          </div>
        </HtcCard>

        <div className="grid grid-cols-3 gap-2.5">
          <MetricCard label="Stages" value={hub.spine.length} />
          <MetricCard label="Registries" value={hub.registries.length} tone="info" />
          <MetricCard label="Consoles" value={hub.consoles.length} tone="success" />
        </div>

        <section>
          <SectionHeader
            eyebrow="Projection of Event + Time + Relationship"
            title="Continuity spine"
            right={
              stageId ? (
                <button
                  onClick={() => setStageId(null)}
                  className="text-[10.5px] font-semibold text-primary"
                >
                  Clear filter
                </button>
              ) : undefined
            }
          />
          <SpineRail spine={hub.spine} activeId={stageId} onSelect={(id) => setStageId(id === stageId ? null : id)} />
          {stage && (
            <div className="mt-2.5">
              <SpineStageDetail stage={stage} />
            </div>
          )}
        </section>

        <section>
          <SectionHeader eyebrow="Human projections" title="Consoles" />
          <div className="space-y-2">
            {hub.consoles.map((c) => (
              <Link
                key={c.id}
                to="/more/hubs/$hubId/$consoleId"
                params={{ hubId: hub.id, consoleId: c.id }}
                className="block"
              >
                <HtcCard variant="glass" interactive className="p-3.5 flex items-start gap-3">
                  <span className="grid place-items-center h-9 w-9 rounded-xl bg-primary/10 text-primary shrink-0">
                    <Waypoints className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-semibold">{c.name}</p>
                    <p className="text-[11px] text-muted-foreground leading-snug">{c.purpose}</p>
                    <p className="num text-[9.5px] font-mono text-muted-foreground/70 mt-1">
                      {c.domainId} · {c.registryKinds.length} registries
                    </p>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-muted-foreground shrink-0" />
                </HtcCard>
              </Link>
            ))}
          </div>
        </section>

        <section>
          <SectionHeader
            eyebrow={stageId ? `Filtered by ${stage?.name}` : "Declared, not yet born"}
            title="Registries"
          />
          <div className="space-y-2">
            {registries.map((r) => (
              <HtcCard key={r.kind} variant="quiet" className="p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold leading-tight">{r.name}</p>
                    <p className="num text-[10px] font-mono text-muted-foreground">{r.eventPrefix}*</p>
                  </div>
                  <span className={cn("shrink-0 text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded border", STATUS_TONE[r.status])}>
                    {r.status}
                  </span>
                </div>
                <p className="text-[11.5px] text-muted-foreground mt-1.5 leading-snug">{r.description}</p>
                <div className="mt-2 rounded-xl border border-warning/25 bg-warning/5 p-2.5">
                  <p className="text-[9px] uppercase tracking-[0.16em] text-warning/90 flex items-center gap-1">
                    <ShieldAlert className="h-3 w-3" /> Substrate pressure
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-1 leading-snug">{r.pressure}</p>
                </div>
                {r.relatesTo.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {r.relatesTo.map((rel) => (
                      <span key={rel} className="num text-[9.5px] font-mono px-1.5 py-0.5 rounded-md bg-muted/50 border border-border/60 text-muted-foreground">
                        {rel}
                      </span>
                    ))}
                  </div>
                )}
              </HtcCard>
            ))}
          </div>
        </section>

        <section>
          <SectionHeader eyebrow="Same substrate, industry language" title="Lexicon" />
          <HtcCard variant="glass" className="p-4">
            <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground flex items-center gap-1 mb-2">
              <Languages className="h-3 w-3" /> Atlas term → industry term
            </p>
            <div className="divide-y divide-border/50">
              {Object.entries(hub.lexicon).map(([atlas, industry]) => (
                <div key={atlas} className="flex items-center justify-between py-1.5 text-[12px]">
                  <span className="text-muted-foreground">{atlas}</span>
                  <span className="font-medium">{industry}</span>
                </div>
              ))}
            </div>
          </HtcCard>
        </section>

        <section>
          <SectionHeader eyebrow="Must be expressible as Capability + Relationship + Provenance" title="Governance stressors" />
          <HtcCard variant="quiet" className="p-4 space-y-2">
            {hub.governanceStressors.map((g) => (
              <p key={g} className="text-[12px] leading-snug flex gap-2">
                <span className="text-primary">·</span>
                <span className="text-muted-foreground">{g}</span>
              </p>
            ))}
          </HtcCard>
        </section>
      </div>
    </div>
  );
}
