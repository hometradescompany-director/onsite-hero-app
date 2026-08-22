// Software Hub — Events. Things that happened.
import { createFileRoute, Link } from "@tanstack/react-router";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Chip, FieldValue, KV } from "@/components/software/primitives";
import { EVENTS, OBSERVATIONS, THRESHOLDS, nodeLabel } from "@/modules/software/registry";

export const Route = createFileRoute("/_app/more/software/events")({
  head: () => ({
    meta: [
      { title: "Software Events — Atlas" },
      { name: "description", content: "Things that happened in the software domain, with subject, provenance and the threshold each one crossed." },
      { property: "og:title", content: "Software Events — Atlas" },
      { property: "og:description", content: "An event is what happened. What was learned from it is an observation, held separately." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: EventsPage,
});

function EventsPage() {
  const ordered = [...EVENTS].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <div className="space-y-6 pb-6">
      <HtcCard variant="glass" className="p-4">
        <p className="text-[12.5px] leading-relaxed text-muted-foreground">
          <span className="text-foreground/85">Event:</span> deployment completed.{" "}
          <span className="text-foreground/85">Observation:</span> error rate increased afterwards.
          These are not the same object and are never merged here.{" "}
          <Link to="/more/software/observations" className="text-primary font-semibold">
            Observations →
          </Link>
        </p>
      </HtcCard>

      <SectionHeader eyebrow="Timeline" title="Events" />
      <div className="relative space-y-2 pl-4">
        <span className="absolute left-1 top-2 bottom-2 w-px bg-border" />
        {ordered.map((e) => {
          const thr = THRESHOLDS.find((t) => t.id === e.thresholdId);
          const derived = OBSERVATIONS.filter((o) => o.fromEventIds.includes(e.id));
          return (
            <HtcCard key={e.id} variant="quiet" className="p-3.5 relative">
              <span className="absolute -left-[13px] top-5 h-2 w-2 rounded-full bg-primary" />
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-semibold">{e.verb}</p>
                  <p className="text-[10.5px] text-muted-foreground">
                    {new Date(e.at).toISOString().slice(0, 16).replace("T", " ")} UTC ·{" "}
                    {nodeLabel(e.subjectId)}
                  </p>
                </div>
                <Chip>{e.provenance.confidence}</Chip>
              </div>
              <p className="mt-1.5 text-[11.5px] text-muted-foreground leading-snug">{e.summary}</p>
              {thr && (
                <p className="mt-1.5 text-[11px] text-amber-400/90">
                  Crossed boundary: {thr.from} → {thr.to}
                </p>
              )}
              {derived.length > 0 && (
                <KV label="Provoked observations">
                  <ul className="space-y-0.5">
                    {derived.map((o) => (
                      <li key={o.id} className="text-[11.5px] text-muted-foreground">— {o.statement}</li>
                    ))}
                  </ul>
                </KV>
              )}
              <div className="mt-1.5">
                <FieldValue field={{ kind: "known", value: e.provenance.source, provenance: e.provenance }} />
              </div>
            </HtcCard>
          );
        })}
      </div>
    </div>
  );
}
