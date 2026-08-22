// Software Hub — Environments and deployments.
import { createFileRoute } from "@tanstack/react-router";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Chip, FieldValue, HealthGrid, KV } from "@/components/software/primitives";
import { DEPLOYMENTS, ENVIRONMENTS, nodeLabel } from "@/modules/software/registry";

export const Route = createFileRoute("/_app/more/software/deployments")({
  head: () => ({
    meta: [
      { title: "Environments & Deployments — Atlas" },
      { name: "description", content: "Declared environments with deployed version, health, responsible branch, incidents, configuration provenance and unknowns." },
      { property: "og:title", content: "Environments & Deployments — Atlas" },
      { property: "og:description", content: "Not every product uses every environment; undeclared environments stay undeclared." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DeploymentsPage,
});

function DeploymentsPage() {
  return (
    <div className="space-y-6 pb-6">
      <SectionHeader eyebrow="Declared only" title="Environments" />
      <div className="space-y-2.5">
        {ENVIRONMENTS.map((e) => (
          <HtcCard key={e.id} variant="glass" className="p-4 space-y-2.5">
            <div className="flex items-center gap-2">
              <p className="text-[13.5px] font-semibold flex-1">{e.name}</p>
              <Chip>{e.tier}</Chip>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
              <KV label="Deployed version"><FieldValue field={e.deployedVersion} /></KV>
              <KV label="Branch"><FieldValue field={e.branch} /></KV>
              <KV label="Active incidents"><FieldValue field={e.activeIncidents} /></KV>
              <KV label="Config provenance"><FieldValue field={e.configurationProvenance} /></KV>
              <KV label="Responsible repository">
                <p className="text-[12px]">
                  {e.responsibleRepositoryId ? nodeLabel(e.responsibleRepositoryId) : "Unknown"}
                </p>
              </KV>
              <KV label="Connected services">
                <p className="text-[12px]">
                  {e.connectedServiceIds.length ? e.connectedServiceIds.join(" · ") : "None declared"}
                </p>
              </KV>
            </div>
            <KV label="Health"><HealthGrid profile={e.health} /></KV>
          </HtcCard>
        ))}
      </div>

      <section>
        <SectionHeader eyebrow="Event or transition?" title="Deployments" />
        <p className="px-1 mb-2 text-[11px] text-muted-foreground italic">
          Open question: a deployment is recorded here as an object, emits an event, and moves an
          environment between states. Whether that makes it an Event, a Transition, or both is still
          under test.
        </p>
        <div className="space-y-2">
          {DEPLOYMENTS.map((d) => (
            <HtcCard key={d.id} variant="quiet" className="p-3.5">
              <div className="flex items-center gap-2">
                <p className="text-[12.5px] font-semibold flex-1">{nodeLabel(d.repositoryId)}</p>
                <Chip>{d.outcome}</Chip>
              </div>
              <div className="mt-1.5 grid grid-cols-2 gap-3">
                <KV label="Version"><FieldValue field={d.version} /></KV>
                <KV label="When"><FieldValue field={d.at} /></KV>
                <KV label="Environment">
                  <p className="text-[12px]">
                    {ENVIRONMENTS.find((e) => e.id === d.environmentId)?.name ?? d.environmentId}
                  </p>
                </KV>
                <KV label="Authorised by"><FieldValue field={d.authorisedBy} /></KV>
              </div>
            </HtcCard>
          ))}
        </div>
      </section>
    </div>
  );
}
