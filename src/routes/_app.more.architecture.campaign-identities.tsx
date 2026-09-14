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

  return (
    <div>
      <PageHeader
        title="Campaign Identities"
        subtitle="Endless Technologies · a lens over existing records"
        back="/more"
      />
      <div className="space-y-5 px-4 pb-8 pt-3">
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
              title={identity.label}
              subtitle={`${identity.character} · ${identity.members.length} declared members`}
            />
            <p className="mb-2 text-xs text-muted-foreground">{identity.blurb}</p>
            <div>
              {identity.members.map((m) => (
                <MemberRow key={`${identity.id}:${m.label}`} member={m} />
              ))}
            </div>
          </HtcCard>
        ))}

        <HtcCard>
          <SectionHeader title="Invariants" subtitle="Enforced by tests" />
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
