// Atlas — Hub Genesis console.
// The ecosystem observing its own growth: cores, projections, candidate hubs,
// nexuses and the unknown frontier. Everything here is derived at render time.
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Compass, GitMerge, Sparkles, HelpCircle, Gauge, Sprout, ArrowUpRight,
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard, MetricCard, SectionHeader, LivePulse } from "@/components/htc";
import { HubIcon, hubAccentClass } from "@/components/atlas/HubSwitcher";
import { ProjectionTreeView } from "@/components/atlas/ProjectionTreeView";
import { NexusCoreCard } from "@/components/atlas/NexusCoreCard";
import { IncubationWorkflowCard } from "@/components/atlas/IncubationWorkflowCard";
import { incubationQueue, incubationSummary, PHASE_ORDER, PHASE_LABEL } from "@/atlas/candidate-ladder";
import { detectNexusCores } from "@/atlas/nexus";
import { INDUSTRY_HUBS } from "@/atlas";
import {
  discoverCandidates, detectNexuses, hubVitality, projectAll,
  PROJECTION_QUESTIONS,
} from "@/atlas/genesis";
import { HUB_CORES, INCUBATION_STAGES, maturityProgress } from "@/atlas/core";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/more/hubs/genesis")({
  head: () => ({
    meta: [
      { title: "Hub Genesis — Atlas ecosystem discovery" },
      { name: "description", content: "Atlas projects outward from every hub core to discover candidate hubs, nexuses and unknown frontiers." },
      { property: "og:title", content: "Hub Genesis — Atlas ecosystem discovery" },
      { property: "og:description", content: "Discovery before implementation: candidate identities, nexus formation and stewardship scoring." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HubGenesisPage,
});

const RELATION_TONE: Record<string, string> = {
  child: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  adjacent: "bg-sky-500/15 text-sky-400 border-sky-500/30",
  dependent: "bg-indigo-500/15 text-indigo-400 border-indigo-500/30",
  supporting: "bg-teal-500/15 text-teal-400 border-teal-500/30",
  governing: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  specialist: "bg-fuchsia-500/15 text-fuchsia-400 border-fuchsia-500/30",
  frontier: "bg-muted text-muted-foreground border-border",
};

type Lens = "candidates" | "incubation" | "tree" | "nexus" | "cores" | "frontier";

function HubGenesisPage() {
  const [lens, setLens] = useState<Lens>("candidates");
  const [treeHubId, setTreeHubId] = useState<string>(INDUSTRY_HUBS[0].id);

  const candidates = useMemo(discoverCandidates, []);
  const nexuses = useMemo(detectNexuses, []);
  const nexusCores = useMemo(detectNexusCores, []);
  const queue = useMemo(incubationQueue, []);
  const summary = useMemo(() => incubationSummary(queue), [queue]);
  const vitality = useMemo(hubVitality, []);
  const projections = useMemo(projectAll, []);
  const frontiers = useMemo(
    () => HUB_CORES.flatMap((c) => c.frontiers.map((f) => ({ ...f, hubId: c.hubId }))),
    [],
  );

  const LENSES: { id: Lens; label: string; n: number }[] = [
    { id: "candidates", label: "Candidates", n: candidates.length },
    { id: "incubation", label: "Incubation", n: queue.length },
    { id: "tree", label: "Tree", n: INDUSTRY_HUBS.length },
    { id: "nexus", label: "Nexuses", n: nexuses.length },
    { id: "cores", label: "Cores", n: HUB_CORES.length },
    { id: "frontier", label: "Frontier", n: frontiers.length },
  ];

  return (
    <div className="pb-10">
      <PageHeader
        title="Hub Genesis"
        subtitle="What coherent identity deserves to exist next?"
        back="/more/hubs"
      />

      <div className="px-4 pt-4 space-y-6">
        <HtcCard variant="glass" className="p-4">
          <div className="flex items-center gap-2 mb-1.5">
            <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              Discovery before implementation
            </p>
            <LivePulse label="Projecting" tone="info" />
          </div>
          <p className="text-[12.5px] leading-snug text-muted-foreground">
            Atlas does not invent hubs. It projects outward from every Core and reports the
            identities reality keeps pointing at. Nothing here is created — each candidate
            enters at <span className="text-foreground/85 font-medium">observe</span> and must
            earn every rung above it.
          </p>
        </HtcCard>

        <div className="grid grid-cols-3 gap-2.5">
          <MetricCard label="Projections" value={projections.length} icon={Compass} hint="derived now" />
          <MetricCard label="Candidates" value={candidates.length} icon={Sprout} tone="success" hint="unstewarded" />
          <MetricCard label="Nexuses" value={nexuses.length} icon={GitMerge} tone="info" hint="convergence" />
        </div>

        <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4">
          {LENSES.map((l) => (
            <button
              key={l.id}
              onClick={() => setLens(l.id)}
              className={cn(
                "shrink-0 text-[11px] font-semibold rounded-lg px-3 py-1.5 border transition",
                lens === l.id
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-border/60 text-muted-foreground hover:text-foreground",
              )}
            >
              {l.label} {l.n}
            </button>
          ))}
        </div>

        {lens === "candidates" && (
          <section>
            <SectionHeader eyebrow="Discovered" title="Candidate hubs" />
            <div className="space-y-2.5">
              {candidates.map((c) => (
                <HtcCard key={c.id} variant="glass" className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold leading-tight capitalize">{c.label}</p>
                      <div className="flex items-center gap-1.5 mt-1">
                        {c.originHubIds.map((h) => (
                          <span key={h} className="grid place-items-center h-5 w-5 rounded-md border border-border/60 bg-muted/40">
                            <HubIcon hubId={h} className="h-3 w-3 text-muted-foreground" />
                          </span>
                        ))}
                        <span className={cn("text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded border", RELATION_TONE[c.relation])}>
                          {c.relation}
                        </span>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="num text-[17px] font-semibold tabular-nums">
                        {Math.round(c.stewardshipScore * 100)}
                      </p>
                      <p className="text-[8.5px] uppercase tracking-wider text-muted-foreground">steward score</p>
                    </div>
                  </div>

                  <div className="mt-3 space-y-1.5">
                    {(
                      [
                        ["Identity", c.constitutional.identity],
                        ["Continuity", c.constitutional.continuity],
                        ["Events", c.constitutional.events],
                        ["Stewardship", c.constitutional.stewardship],
                      ] as const
                    ).map(([k, v]) => (
                      <div key={k} className="flex gap-2">
                        <span className="shrink-0 w-[68px] text-[9px] uppercase tracking-[0.14em] text-muted-foreground pt-[3px]">
                          {k}
                        </span>
                        <span className="text-[11.5px] leading-snug text-foreground/85">{v}</span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-3 rounded-xl border border-border/50 bg-muted/25 p-2.5">
                    <p className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground mb-1">Evidence</p>
                    <ul className="space-y-1">
                      {c.evidence.slice(0, 3).map((e, i) => (
                        <li key={i} className="text-[11px] leading-snug text-muted-foreground">— {e}</li>
                      ))}
                    </ul>
                  </div>

                  <p className="mt-2.5 text-[10px] text-muted-foreground/80">
                    Enters at <span className="text-foreground/80">observe</span>. No registry, no
                    schema, no console until coherence is demonstrated.
                  </p>
                </HtcCard>
              ))}
              {!candidates.length && (
                <HtcCard variant="quiet" className="p-4 text-[12px] text-muted-foreground">
                  No identity currently converges strongly enough to justify a hub.
                </HtcCard>
              )}
            </div>
          </section>
        )}

        {lens === "incubation" && (
          <section className="space-y-4">
            <SectionHeader eyebrow="Workflow" title="Hub incubation" />
            <HtcCard variant="quiet" className="p-4">
              <p className="text-[11.5px] leading-snug text-muted-foreground">
                Five phases carry a discovered identity to stewardship:
                <span className="text-foreground/85"> observe → record → model → challenge → steward</span>.
                Each phase is left only when its exit test is answered by evidence. Demotion is a
                successful outcome.
              </p>
              <div className="mt-3 grid grid-cols-5 gap-1.5">
                {PHASE_ORDER.map((p) => (
                  <div key={p} className="rounded-lg border border-border/50 bg-muted/25 px-1.5 py-1.5 text-center">
                    <p className="num text-[14px] font-semibold tabular-nums">{summary.byPhase[p]}</p>
                    <p className="text-[8px] uppercase tracking-wider text-muted-foreground leading-tight">
                      {PHASE_LABEL[p]}
                    </p>
                  </div>
                ))}
              </div>
              <p className="mt-2.5 text-[10.5px] text-muted-foreground/80">
                {summary.advanceable} of {summary.total} can advance now · {summary.stalled} stalled at observe
              </p>
            </HtcCard>

            <div className="space-y-2.5">
              {queue.map((w) => (
                <IncubationWorkflowCard key={w.candidateId} workflow={w} />
              ))}
              {!queue.length && (
                <HtcCard variant="quiet" className="p-4 text-[12px] text-muted-foreground">
                  Nothing is incubating. Discovery has produced no candidate identities.
                </HtcCard>
              )}
            </div>
          </section>
        )}


        {lens === "nexus" && (
          <section className="space-y-6">
            <div>
              <SectionHeader eyebrow="Convergence" title="Nexus cores" />
              <div className="space-y-2.5">
                {nexusCores.map((n) => (
                  <NexusCoreCard key={n.id} core={n} />
                ))}
                {!nexusCores.length && (
                  <HtcCard variant="quiet" className="p-4 text-[12px] text-muted-foreground">
                    No convergence is strong enough to justify its own identity.
                  </HtcCard>
                )}
              </div>
            </div>

            <SectionHeader eyebrow="Pairwise" title="Detected convergences" />
            <div className="space-y-2.5">
              {nexuses.map((n) => (
                <HtcCard key={n.id} variant="glass" className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[14px] font-semibold">{n.label}</p>
                    <span className="num text-[11px] tabular-nums text-info">
                      {Math.round(n.intensity * 100)}% intensity
                    </span>
                  </div>
                  <p className="text-[11.5px] text-muted-foreground mt-1.5 leading-snug">{n.rationale}</p>
                  <div className="flex flex-wrap gap-1.5 mt-2.5">
                    {n.through.map((k) => (
                      <span key={k} className="num text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-muted/50 border border-border/60 text-muted-foreground">
                        {k}
                      </span>
                    ))}
                  </div>
                </HtcCard>
              ))}
              {!nexuses.length && (
                <HtcCard variant="quiet" className="p-4 text-[12px] text-muted-foreground">
                  No convergence has crossed the intensity threshold.
                </HtcCard>
              )}
            </div>
          </section>
        )}

        {lens === "cores" && (
          <section>
            <SectionHeader eyebrow="Immutable" title="Hub cores" />
            <div className="space-y-2.5">
              {vitality.map((v) => {
                const hub = INDUSTRY_HUBS.find((h) => h.id === v.hubId)!;
                const core = v.core;
                return (
                  <HtcCard key={v.hubId} variant="glass" className="p-4">
                    <div className="flex items-start gap-3">
                      <span className={cn("grid place-items-center h-10 w-10 rounded-xl border shrink-0", hubAccentClass(hub.accent))}>
                        <HubIcon hubId={v.hubId} className="h-4.5 w-4.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[14px] font-semibold">{hub.shortName}</p>
                        <p className="text-[11.5px] text-muted-foreground leading-snug">
                          {core?.identity ?? "No Core declared."}
                        </p>
                      </div>
                    </div>

                    {core && (
                      <>
                        <div className="mt-3 grid grid-cols-2 gap-2">
                          <Stat label="Coherence" value={`${Math.round(v.coherence * 100)}%`} />
                          <Stat label="Maturity" value={core.maturity} />
                          <Stat label="Projections" value={String(v.projections)} />
                          <Stat label="Born / declared" value={`${v.born}/${v.declared}`} />
                        </div>

                        <div className="mt-3">
                          <div className="flex gap-1">
                            {INCUBATION_STAGES.map((s) => {
                              const reached = maturityProgress(s) <= maturityProgress(core.maturity);
                              return (
                                <span
                                  key={s}
                                  title={s}
                                  className={cn(
                                    "h-1.5 flex-1 rounded-full transition",
                                    reached ? "bg-primary" : "bg-muted",
                                  )}
                                />
                              );
                            })}
                          </div>
                          <div className="flex justify-between mt-1">
                            <span className="text-[8.5px] uppercase tracking-wider text-muted-foreground">observe</span>
                            <span className="text-[8.5px] uppercase tracking-wider text-muted-foreground">expand</span>
                          </div>
                        </div>

                        <div className="mt-3 space-y-1.5">
                          {core.coherence.map((m) => (
                            <div key={m.id}>
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-medium">{m.name}</span>
                                <span className="num text-[10.5px] tabular-nums text-muted-foreground">
                                  {Math.round(m.score * 100)}%
                                </span>
                              </div>
                              <div className="h-1 rounded-full bg-muted overflow-hidden mt-0.5">
                                <div className="h-full rounded-full gradient-primary" style={{ width: `${m.score * 100}%` }} />
                              </div>
                              <p className="text-[10px] text-muted-foreground/85 mt-0.5 leading-snug">{m.test}</p>
                            </div>
                          ))}
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-2">
                          <Boundary title="Inside" items={core.boundaries.inside} tone="text-emerald-400" />
                          <Boundary title="Outside" items={core.boundaries.outside} tone="text-amber-400" />
                        </div>
                      </>
                    )}
                  </HtcCard>
                );
              })}
            </div>
          </section>
        )}

        {lens === "frontier" && (
          <section>
            <SectionHeader eyebrow="Not yet known" title="Unknown frontier" />
            <div className="space-y-2">
              {frontiers.map((f) => (
                <HtcCard key={`${f.hubId}:${f.id}`} variant="quiet" className="p-3.5">
                  <div className="flex items-start gap-2.5">
                    <HelpCircle className="h-4 w-4 text-info shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-semibold leading-snug">{f.question}</p>
                      <p className="text-[11px] text-muted-foreground mt-1 leading-snug">
                        <span className="text-foreground/75">Blocked by:</span> {f.obstruction}
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                        <span className="text-foreground/75">Resolves when:</span> {f.resolves}
                      </p>
                    </div>
                  </div>
                </HtcCard>
              ))}
            </div>
          </section>
        )}

        {lens === "tree" && (
          <section>
            <SectionHeader eyebrow="Recursive generation" title="Projection tree" />
            <div className="flex gap-1.5 mb-2.5">
              {INDUSTRY_HUBS.map((h) => (
                <button
                  key={h.id}
                  onClick={() => setTreeHubId(h.id)}
                  aria-label={h.shortName}
                  className={cn(
                    "grid place-items-center h-8 w-8 rounded-lg border transition",
                    treeHubId === h.id
                      ? hubAccentClass(h.accent)
                      : "border-border/60 text-muted-foreground hover:text-foreground",
                  )}
                >
                  <HubIcon hubId={h.id} className="h-4 w-4" />
                </button>
              ))}
            </div>
            <ProjectionTreeView hubId={treeHubId} />
          </section>
        )}



        <section>
          <SectionHeader eyebrow="Directional" title="Projection questions" />
          <HtcCard variant="quiet" className="p-4 space-y-2">
            {PROJECTION_QUESTIONS.map((q) => (
              <div key={q.id} className="flex items-start gap-2">
                <Sparkles className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
                <p className="text-[11.5px] leading-snug">
                  {q.question}{" "}
                  <span className="text-[9.5px] uppercase tracking-wider text-muted-foreground">→ {q.reveals}</span>
                </p>
              </div>
            ))}
          </HtcCard>
        </section>

        <Link to="/more/hubs/comparison" className="block">
          <HtcCard variant="elevated" interactive className="p-4 flex items-center gap-3">
            <span className="grid place-items-center h-11 w-11 rounded-xl gradient-primary text-primary-foreground shadow-glow shrink-0">
              <Gauge className="h-5 w-5" />
            </span>
            <div className="flex-1 min-w-0">
              <p className="font-semibold">Comparison report</p>
              <p className="text-[11.5px] text-muted-foreground">
                What survived, what forked, what became necessary
              </p>
            </div>
            <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
          </HtcCard>
        </Link>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border/50 bg-muted/25 px-2.5 py-2">
      <p className="text-[8.5px] uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <p className="num text-[13px] font-semibold capitalize tabular-nums">{value}</p>
    </div>
  );
}

function Boundary({ title, items, tone }: { title: string; items: string[]; tone: string }) {
  return (
    <div className="rounded-xl border border-border/50 bg-muted/20 p-2.5">
      <p className={cn("text-[8.5px] uppercase tracking-[0.16em]", tone)}>{title}</p>
      <ul className="mt-1 space-y-0.5">
        {items.map((i) => (
          <li key={i} className="text-[10.5px] text-muted-foreground leading-snug">{i}</li>
        ))}
      </ul>
    </div>
  );
}
