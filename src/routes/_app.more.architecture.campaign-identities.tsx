// Campaign identities — read-only lens over already-declared records.
//
// Renders the Endless Technologies tree: the Atlas Kernel's internal sovereign
// systems and the three outward campaign identities. Every member either links
// to an existing record or states, in typed form, why no record exists.
//
// Nothing here mutates, promotes, connects or grants authority.
import { createFileRoute, Link } from "@tanstack/react-router";
import { HtcCard, SectionHeader } from "@/components/htc";
import { PageHeader } from "@/components/PageHeader";
import {
  CAMPAIGN_IDENTITIES,
  CAMPAIGN_IDENTITY_INVARIANTS,
  CAMPAIGN_ROOT,
  campaignLensViolations,
  type CampaignMember,
} from "@/modules/software/campaign-identity";
import { getFederationDeclaration } from "@/modules/software/federation";
import { getAtlasGenomeSummary } from "@/modules/software/genome.functions";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { listCodexDocuments, type CodexDocumentRow } from "@/lib/codex.functions";
import { campaignRef, groupCodexByCampaign } from "@/modules/software/codex-campaign";

function CodexEntries({ docs, empty }: { docs: CodexDocumentRow[]; empty: string }) {
  if (docs.length === 0) return <p className="mt-2 text-[11px] text-muted-foreground">{empty}</p>;
  return (
    <div className="mt-2 border-t border-border/60 pt-2">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Codex entries</p>
      {docs.map((d) => (
        <Link key={d.id} to="/more/codex-corpus/$id" params={{ id: d.id }} className="block py-1 text-xs hover:underline">
          <span className="font-mono">{d.unit_id ?? "(no unit id)"}</span>{" "}
          <span className="text-muted-foreground">· {d.superseded_by ? "superseded" : d.status} · from {d.origin_system ?? "origin unknown"} · {new Date(d.created_at).toLocaleDateString()}</span>
        </Link>
      ))}
    </div>
  );
}

export const Route = createFileRoute("/_app/more/architecture/campaign-identities")({
  head: () => ({
    meta: [
      { title: "Campaign Identities — Atlas" },
      {
        name: "description",
        content:
          "The Endless Technologies lens: Atlas Kernel internal sovereign systems and the ATLAS, ALICE and A1-A1 campaign identities, with typed absence for anything unbuilt.",
      },
      { property: "og:title", content: "Campaign Identities — Atlas" },
      {
        property: "og:description",
        content: "A declarative lens over existing records. No new truth store, no authority granted.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CampaignIdentitiesPage,
});

function MemberRow({ member }: { member: CampaignMember }) {
  const ref = member.ref;
  const declaration = ref.kind === "software" ? getFederationDeclaration(ref.softwareId) : undefined;

  return (
    <div className="border-t border-border/60 py-2.5 first:border-t-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-medium">{member.label}</p>
        {ref.kind === "software" && (
          <span className="rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
            {declaration ? declaration.embodimentState.replace(/_/g, " ") : "software"}
          </span>
        )}
        {ref.kind === "cosmos" && (
          <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
            map body
          </span>
        )}
        {ref.kind === "absent" && (
          <span className="rounded-full border border-warning/30 bg-warning/15 px-2 py-0.5 text-[10px] font-medium text-warning">
            {ref.absence.kind === "unknown" ? ref.absence.absence.replace(/-/g, " ") : "declared"}
          </span>
        )}
      </div>
      <p className="text-xs text-muted-foreground">{member.blurb}</p>
      {ref.kind === "software" && declaration && (
        <p className="mt-1 text-[11px] text-muted-foreground">
          Truth owner: {declaration.canonicalTruthOwner} · Atlas mount: {declaration.atlasMount.state}
        </p>
      )}
      {ref.kind === "cosmos" && (
        <p className="mt-1 text-[11px] text-muted-foreground">Map body · {ref.bodyId}</p>
      )}
      {ref.kind === "absent" && ref.absence.kind === "unknown" && ref.absence.question && (
        <p className="mt-1 text-[11px] text-muted-foreground">{ref.absence.question}</p>
      )}
    </div>
  );
}

function CampaignIdentitiesPage() {
  const violations = campaignLensViolations();
  // The genome is built on the server for signed-in staff; this screen shows its counts only.
  const genomeFn = useServerFn(getAtlasGenomeSummary);
  const genomeQuery = useQuery({ queryKey: ["atlas-genome-summary"], queryFn: () => genomeFn() });
  const genome = genomeQuery.data;
  const listFn = useServerFn(listCodexDocuments);
  const codex = useQuery({ queryKey: ["codex-documents"], queryFn: () => listFn() });
  const grouped = groupCodexByCampaign(codex.data?.documents ?? []);

  return (
    <div>
      <PageHeader
        title="Campaign Identities"
        subtitle="Endless Technologies · a lens over existing records"
        back="/more"
      />
      <div className="space-y-5 px-4 pb-8 pt-3">
        <HtcCard>
          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">{genome?.schema ?? "AtlasGenomeProjection"}</p>
          <h2 className="text-base font-semibold">Atlas Genome</h2>
          <p className="mt-1 text-sm text-muted-foreground">One derived DNA view over the product federation, campaign identities and professional Holons. Canonical registries remain sovereign.</p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              ["Products", genome?.summary.products ?? "—"],
              ["Campaign lenses", genome?.summary.campaigns ?? "—"],
              ["Holon templates", genome?.summary.holonTemplates ?? "—"],
              ["Typed absences", genome?.summary.typedAbsences ?? "—"],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg border border-border/60 p-3">
                <p className="text-xl font-semibold">{value}</p>
                <p className="text-[11px] text-muted-foreground">{label}</p>
              </div>
            ))}
          </div>
          {genomeQuery.isError ? (
            <p role="alert" className="mt-3 text-xs text-destructive">The genome summary could not be read.</p>
          ) : null}
          <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-muted-foreground">
            {(genome?.invariants ?? []).map((invariant) => <li key={invariant}>{invariant}</li>)}
          </ul>
          <div className="mt-3 flex gap-4 text-sm">
            <Link to="/more/software/federation" className="text-primary underline">Federation evidence</Link>
            <Link to="/atlas/holons" search={{}} className="text-primary underline">187 Holon templates</Link>
          </div>
        </HtcCard>

        <HtcCard>
          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
            {CAMPAIGN_ROOT.lens}
          </p>
          <h2 className="text-base font-semibold">{CAMPAIGN_ROOT.label}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{CAMPAIGN_ROOT.note}</p>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Source: {CAMPAIGN_ROOT.provenance.source} ({CAMPAIGN_ROOT.provenance.confidence}).
            This lens stores nothing and grants nothing.
          </p>
          <p className="mt-2 text-[11px] text-muted-foreground">
            See the same grouping spatially on the{" "}
            <Link to="/atlas/map" search={{}} className="text-primary underline">
              map
            </Link>{" "}
            via the campaign view.
          </p>
        </HtcCard>

        {CAMPAIGN_IDENTITIES.map((identity) => (
          <HtcCard key={identity.id}>
            <SectionHeader
              eyebrow={`${identity.character} · ${identity.members.length} declared members`}
              title={identity.label}
            />
            <p className="mb-2 text-xs text-muted-foreground">{identity.blurb}</p>
            <div>
              {identity.members.map((m) => (
                <MemberRow key={`${identity.id}:${m.label}`} member={m} />
              ))}
            </div>
            <CodexEntries docs={grouped.byCampaign.get(identity.id) ?? []} empty={`No Codex entries name ${campaignRef(identity.id)}.`} />
          </HtcCard>
        ))}

        <HtcCard>
          <SectionHeader eyebrow="Typed absence" title="Codex entries naming no campaign" />
          <p className="text-xs text-muted-foreground">A Codex document joins a campaign only when its subject_refs include identity.&lt;campaign id&gt;. Nothing is inferred.</p>
          <CodexEntries docs={grouped.unassigned} empty="None." />
        </HtcCard>

        <HtcCard>
          <SectionHeader eyebrow="Enforced by tests" title="Invariants" />
          <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
            {CAMPAIGN_IDENTITY_INVARIANTS.map((inv) => (
              <li key={inv}>{inv}</li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Unresolved references: {violations.length === 0 ? "none" : violations.length}
          </p>
        </HtcCard>
      </div>
    </div>
  );
}
