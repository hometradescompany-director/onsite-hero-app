// Software Hub — Decision registry. Rejected options are provenance, not clutter.
import { createFileRoute } from "@tanstack/react-router";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Chip, FieldValue, KV } from "@/components/software/primitives";
import { CONSTRAINTS, DECISIONS, EVENTS, OBSERVATIONS } from "@/modules/software/registry";

export const Route = createFileRoute("/_app/more/software/decisions")({
  head: () => ({
    meta: [
      { title: "Software Decisions — Atlas" },
      { name: "description", content: "Architectural and developmental decisions as durable objects: question, options, evidence, consequence, reversibility and later reassessment." },
      { property: "og:title", content: "Software Decisions — Atlas" },
      { property: "og:description", content: "Rejected options are preserved. A decision without its discarded alternatives cannot explain itself." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DecisionsPage,
});

function DecisionsPage() {
  return (
    <div className="space-y-6 pb-6">
      <SectionHeader eyebrow="Durable objects" title="Decisions" />
      {DECISIONS.map((d) => (
        <HtcCard key={d.id} variant="glass" className="p-4 space-y-2.5">
          <div className="flex items-start gap-2">
            <p className="text-[13.5px] font-semibold flex-1 leading-snug">{d.question}</p>
            <Chip>{d.lifecycle}</Chip>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <KV label="When"><FieldValue field={d.at} /></KV>
            <KV label="Responsible"><FieldValue field={d.responsibleParty} /></KV>
          </div>
          <KV label="Context">
            <p className="text-[11.5px] text-muted-foreground leading-snug">{d.context}</p>
          </KV>
          <KV label="Chosen"><FieldValue field={d.chosen} /></KV>
          <KV label="Rejected — kept as provenance">
            <ul className="space-y-0.5">
              {d.rejected.map((r) => (
                <li key={r} className="text-[11.5px] text-muted-foreground line-through decoration-muted-foreground/40">
                  {r}
                </li>
              ))}
            </ul>
          </KV>
          <KV label="Evidence">
            <ul className="space-y-0.5">
              {d.evidence.map((e) => (
                <li key={e} className="text-[11.5px] text-muted-foreground">— {e}</li>
              ))}
            </ul>
          </KV>
          <KV label="Constraints in force">
            <div className="flex flex-wrap gap-1">
              {d.constraintIds.map((c) => (
                <Chip key={c}>{CONSTRAINTS.find((x) => x.id === c)?.name ?? c}</Chip>
              ))}
            </div>
          </KV>
          <KV label="Consequence"><FieldValue field={d.consequence} /></KV>
          <div className="flex flex-wrap gap-1.5">
            <Chip>{d.reversibility}</Chip>
            {d.linkedEventIds.map((e) => (
              <Chip key={e}>event · {EVENTS.find((x) => x.id === e)?.verb ?? e}</Chip>
            ))}
            {d.linkedObservationIds.map((o) => (
              <Chip key={o}>observation · {OBSERVATIONS.find((x) => x.id === o)?.status ?? o}</Chip>
            ))}
          </div>
          <KV label="Later reassessment"><FieldValue field={d.reassessment} /></KV>
        </HtcCard>
      ))}
    </div>
  );
}
