// Software Hub — Repository registry. Unknown fields stay visible.
import { createFileRoute } from "@tanstack/react-router";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Chip, FieldValue, HealthGrid, KV } from "@/components/software/primitives";
import { REPOSITORIES, nodeLabel } from "@/modules/software/registry";

export const Route = createFileRoute("/_app/more/software/repositories")({
  head: () => ({
    meta: [
      { title: "Repository Registry — Atlas" },
      { name: "description", content: "Repository identity cards: provider, branches, tests, deployment, dependency health, responsible party and explicitly unknown fields." },
      { property: "og:title", content: "Repository Registry — Atlas" },
      { property: "og:description", content: "Every repository field is either known with provenance or explicitly unknown with a reason." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RepositoriesPage,
});

function RepositoriesPage() {
  return (
    <div className="space-y-6 pb-6">
      <SectionHeader eyebrow="Registry" title="Repositories" />
      {REPOSITORIES.map((r) => (
        <HtcCard key={r.id} variant="glass" className="p-4 space-y-3">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold break-words">{r.name}</p>
              <p className="text-[10px] font-mono text-muted-foreground">{r.id}</p>
            </div>
            <Chip>{r.lifecycle}</Chip>
          </div>

          <KV label="Purpose"><FieldValue field={r.purpose} /></KV>
          <KV label="Parent product">
            <p className="text-[12px]">{r.productId ? nodeLabel(r.productId) : "Unassigned"}</p>
          </KV>

          <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
            <KV label="Provider"><FieldValue field={r.provider} /></KV>
            <KV label="URL"><FieldValue field={r.url} /></KV>
            <KV label="Languages"><FieldValue field={r.languages} /></KV>
            <KV label="Frameworks"><FieldValue field={r.frameworks} /></KV>
            <KV label="Default branch"><FieldValue field={r.defaultBranch} /></KV>
            <KV label="Current branch"><FieldValue field={r.currentBranch} /></KV>
            <KV label="Latest commit"><FieldValue field={r.latestCommit} /></KV>
            <KV label="Open pull requests"><FieldValue field={r.openPullRequests} /></KV>
            <KV label="Open issues"><FieldValue field={r.openIssues} /></KV>
            <KV label="Deployment"><FieldValue field={r.deploymentStatus} /></KV>
            <KV label="Documentation"><FieldValue field={r.documentationStatus} /></KV>
            <KV label="Tests"><FieldValue field={r.testStatus} /></KV>
            <KV label="Dependency health"><FieldValue field={r.dependencyHealth} /></KV>
            <KV label="Responsible party"><FieldValue field={r.responsibleParty} /></KV>
            <KV label="Last meaningful change"><FieldValue field={r.lastMeaningfulChange} /></KV>
            <KV label="Connected agents">
              <p className="text-[12px]">
                {r.connectedAgentIds.length ? r.connectedAgentIds.map(nodeLabel).join(" · ") : "None declared"}
              </p>
            </KV>
          </div>

          <KV label="Health"><HealthGrid profile={r.health} /></KV>
        </HtcCard>
      ))}
    </div>
  );
}
