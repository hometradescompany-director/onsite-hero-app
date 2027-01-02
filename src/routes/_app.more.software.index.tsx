// Software Constellation — Overview. Topology first, tables never.
import { createFileRoute, Link } from "@tanstack/react-router";
import { Boxes, GitBranch, HelpCircle, Layers, Orbit, Rocket, ShieldAlert } from "lucide-react";
import { HtcCard, MetricCard, SectionHeader } from "@/components/htc";
import { Chip, HealthGrid, NextPressure } from "@/components/software/primitives";
import { SoftwareMap } from "@/components/software/SoftwareMap";
import { SoftwareRegistrySearch } from "@/components/software/SoftwareRegistrySearch";
import {
  AGENTS,
  CONSTRAINTS,
  DEPENDENCIES,
  ENVIRONMENTS,
  MODULES,
  OBSERVATIONS,
  PRESSURE,
  PRODUCTS,
  QUESTIONS,
  REPOSITORIES,
} from "@/modules/software/registry";
import { EVIDENCE_GAPS } from "@/modules/software/evidence-intake";
import { coreConstellationSummary } from "@/modules/software/core-constellation";


export const Route = createFileRoute("/_app/more/software/")({
  head: () => ({
    meta: [
      { title: "Software Constellation — Atlas" },
      {
        name: "description",
        content:
          "Software as a living system: products, repositories, modules, decisions, constraints and unknowns held as identity, event, relationship and evidence.",
      },
      { property: "og:title", content: "Software Constellation — Atlas" },
      {
        property: "og:description",
        content: "A topology-first view of the software ecosystem, where unknown stays visibly unknown.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  pendingComponent: SoftwareOverviewLoading,
  errorComponent: (p) => <SoftwareOverviewError error={p.error as Error} />,
  component: SoftwareOverview,
});

function SoftwareOverviewLoading() {
  return (
    <div className="space-y-3 pb-6">
      <HtcCard variant="glass" className="p-4">
        <p className="text-sm font-semibold">Loading Software Constellation…</p>
        <p className="mt-1 text-[12px] text-muted-foreground">
          Preparing the registry explorer, topology and declared system views.
        </p>
      </HtcCard>
    </div>
  );
}

function SoftwareOverviewError({ error }: { error: Error }) {
  return (
    <HtcCard variant="glass" className="p-5 text-center">
      <p className="text-sm font-semibold">Software Constellation data could not be shown.</p>
      <p className="mt-1 text-[12px] text-muted-foreground">
        The route opened, but the registry projection failed while rendering: {error.message}
      </p>
    </HtcCard>
  );
}

const ENTITY_CLASSES = [
  { label: "Core constellation", n: coreConstellationSummary().total, to: "/more/software/core" },
  { label: "Products", n: PRODUCTS.length, to: "/more/software/products" },
  { label: "Repositories", n: REPOSITORIES.length, to: "/more/software/repositories" },
  { label: "Modules", n: MODULES.length, to: "/more/software/modules" },
  { label: "Environments", n: ENVIRONMENTS.length, to: "/more/software/deployments" },
  { label: "Dependencies", n: DEPENDENCIES.length, to: "/more/software/dependencies" },
  { label: "Agents", n: AGENTS.length, to: "/more/software/agents" },
  { label: "Constraints", n: CONSTRAINTS.length, to: "/more/software/constraints" },
  { label: "Questions", n: QUESTIONS.length, to: "/more/software/questions" },
  { label: "Evidence intake", n: EVIDENCE_GAPS.length, to: "/more/software/evidence" },
];


function SoftwareOverview() {
  const unknownHeavy = REPOSITORIES.filter((r) =>
    Object.values(r.health).some((h) => h === "unknown"),
  ).length;
  const openObs = OBSERVATIONS.filter((o) => o.status === "open").length;

  return (
    <div className="space-y-7 pb-6">
      <HtcCard variant="glass" className="p-4">
        <p className="text-[9.5px] uppercase tracking-[0.22em] text-muted-foreground/70">
          A new environment
        </p>
        <p className="mt-2 text-[13.5px] leading-relaxed text-muted-foreground">
          Software development, held with the same spine as everything else: Purpose → Domain →
          Repository → Product → Module → Dependency → State → Event → Observation → Decision →
          Change → Provenance. Which of those are real primitives and which are only software
          implementations is not assumed here — it is under test.
        </p>
      </HtcCard>

      <div className="grid grid-cols-2 gap-3">
        <MetricCard label="Declared products" value={PRODUCTS.length} icon={Boxes} hint="Graph-shaped, not a tree" />
        <MetricCard label="Repositories" value={REPOSITORIES.length} icon={GitBranch} tone="info" hint={`${unknownHeavy} with unknown dimensions`} />
        <MetricCard label="Open observations" value={openObs} icon={ShieldAlert} tone="warning" hint="Learned, not merely happened" />
        <MetricCard label="Open questions" value={QUESTIONS.length} icon={HelpCircle} tone="muted" hint="Unknown with an identity" />
      </div>

      <Link to="/more/software/core">
        <HtcCard variant="glass" interactive className="p-4 flex items-center gap-3 border-primary/30">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl gradient-primary text-primary-foreground shadow-glow">
            <Orbit className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-semibold">Look up from the core</p>
            <p className="text-[11.5px] text-muted-foreground">
              Every declared identity and observed repository · reconciled gaps stay visible
            </p>
          </div>
        </HtcCard>
      </Link>

      <SoftwareRegistrySearch />

      <section>
        <SectionHeader eyebrow="Topology first" title="Software ecosystem" action={{ to: "/more/software/map", label: "Full map" }} />
        <SoftwareMap />
      </section>

      <section>
        <SectionHeader eyebrow="Entity classes" title="What is declared" />
        <div className="grid grid-cols-2 gap-2">
          {ENTITY_CLASSES.map((c) => (
            <Link key={c.label} to={c.to}>
              <HtcCard variant="quiet" interactive className="p-3 flex items-center gap-2.5">
                <Layers className="h-4 w-4 text-muted-foreground shrink-0" />
                <span className="text-[12.5px] font-medium flex-1 truncate">{c.label}</span>
                <span className="num text-[13px] font-semibold">{c.n}</span>
              </HtcCard>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <SectionHeader eyebrow="Multi-dimensional" title="Ecosystem health" />
        <div className="space-y-2">
          {[...PRODUCTS, ...REPOSITORIES].map((n) => (
            <HtcCard key={n.id} variant="quiet" className="p-3.5">
              <div className="flex items-center gap-2 mb-2">
                <p className="text-[13px] font-semibold truncate flex-1">{n.name}</p>
                <Chip>{n.kind}</Chip>
                <Chip>{n.lifecycle}</Chip>
              </div>
              <HealthGrid profile={n.health} />
            </HtcCard>
          ))}
        </div>
      </section>

      <section>
        <SectionHeader eyebrow="Usable state-space" title="Capacity versus practical freedom" right={<Rocket className="h-3.5 w-3.5 text-muted-foreground" />} />
        <div className="space-y-2">
          {[...PRODUCTS, ...REPOSITORIES]
            .filter((n) => n.usableStateSpace)
            .map((n) => {
              const s = n.usableStateSpace!;
              return (
                <HtcCard key={n.id} variant="glass" className="p-4">
                  <div className="flex items-center gap-2">
                    <p className="text-[13px] font-semibold flex-1 truncate">{n.name}</p>
                    <Chip>{s.practicalFreedom} freedom</Chip>
                  </div>
                  <p className="mt-1.5 text-[11.5px] text-muted-foreground">{s.capacity}</p>
                  <p className="mt-2 text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground/70">
                    Consumed by
                  </p>
                  <ul className="mt-1 space-y-0.5">
                    {s.consumedBy.map((c) => (
                      <li key={c} className="text-[11.5px] text-muted-foreground">— {c}</li>
                    ))}
                  </ul>
                  <p className="mt-2 text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground/70">
                    Evidence
                  </p>
                  <ul className="mt-1 space-y-0.5">
                    {s.evidence.map((e) => (
                      <li key={e} className="text-[11.5px] text-muted-foreground">— {e}</li>
                    ))}
                  </ul>
                  <p className="mt-2 text-[10.5px] italic text-muted-foreground/80">
                    No numeric score yet. Quantification waits for evidence.
                  </p>
                </HtcCard>
              );
            })}
        </div>
      </section>

      <NextPressure items={PRESSURE} />
    </div>
  );
}
