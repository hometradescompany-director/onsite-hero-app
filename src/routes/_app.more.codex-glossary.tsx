import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard, SectionHeader } from "@/components/htc";
import { EPISTEMIC_STANDINGS, SPINE_REGISTRIES, HUB_TECH_CODEX_CONTRACT } from "@/contracts/hub-tech-codex/v1";

export const Route = createFileRoute("/_app/more/codex-glossary")({
  head: () => ({
    meta: [
      { title: "Codex Glossary — Atlas" },
      { name: "description", content: "Definitions of Hub Tech Codex spine references, the provenance envelope and the four epistemic standings." },
      { property: "og:title", content: "Codex Glossary — Atlas" },
      { property: "og:description", content: "The vocabulary of the hub-tech-codex/v1 contract, in plain words." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: GlossaryPage,
});

const SPINE: Record<(typeof SPINE_REGISTRIES)[number], string> = {
  identity: "Who or what a unit is about — an opaque handle, never a name, email or raw id.",
  event: "Something that happened, recorded on the event spine.",
  relationship: "A link between two spine entries.",
  evidence: "Material that supports or contradicts a claim.",
  stewardship: "Who looks after something and under what duty.",
};

const PROVENANCE: [string, string][] = [
  ["origin_system", "The system the unit was captured from. Never a person's name."],
  ["captured_at", "The ISO-8601 instant the unit was captured."],
  ["attributed_by", "Opaque spine reference to the human or system that attributed it."],
  ["channel", "How the unit reached Atlas (for example manual-submission)."],
];

const STANDING: Record<(typeof EPISTEMIC_STANDINGS)[number], string> = {
  declared_intent: "What something is meant to become. Records intent only; proves nothing.",
  demonstrated_capability: "Something has been shown to work at least once, with a record of how.",
  verified_evidence: "Independently checked evidence that a claim holds.",
  effective_authority: "Authority actually granted through the permission system. The Codex can describe it but never confer it.",
};

function GlossaryPage() {
  return (
    <div>
      <PageHeader title="Codex Glossary" subtitle={HUB_TECH_CODEX_CONTRACT} back="/more" />
      <div className="space-y-4 px-4 pb-8 pt-3 text-sm">
        <HtcCard>
          <SectionHeader eyebrow="Format: registry.handle" title="Spine references" />
          <p className="mb-2 text-xs text-muted-foreground">Lowercase dotted identifiers such as <code>identity.campaign.atlas</code>. The first part must name one of the five registries.</p>
          <dl className="space-y-1">{SPINE_REGISTRIES.map((r) => <div key={r}><dt className="font-mono">{r}</dt><dd className="text-muted-foreground">{SPINE[r]}</dd></div>)}</dl>
        </HtcCard>
        <HtcCard>
          <SectionHeader eyebrow="Required on every unit" title="Provenance envelope" />
          <dl className="space-y-1">{PROVENANCE.map(([k, v]) => <div key={k}><dt className="font-mono">{k}</dt><dd className="text-muted-foreground">{v}</dd></div>)}</dl>
        </HtcCard>
        <HtcCard>
          <SectionHeader eyebrow="Never interchangeable" title="The four epistemic standings" />
          <p className="mb-2 text-xs text-muted-foreground">Ordered weakest to strongest. A weaker standing can never satisfy a stronger requirement.</p>
          <dl className="space-y-1">{EPISTEMIC_STANDINGS.map((s) => <div key={s}><dt className="font-mono">{s}</dt><dd className="text-muted-foreground">{STANDING[s]}</dd></div>)}</dl>
        </HtcCard>
        <p className="text-xs"><Link to="/more/codex-corpus" className="text-primary underline">Browse the corpus</Link></p>
      </div>
    </div>
  );
}
