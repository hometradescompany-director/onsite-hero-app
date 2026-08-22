// Software Hub — Observations. What was learned or detected.
import { createFileRoute } from "@tanstack/react-router";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Chip, FieldValue, KV } from "@/components/software/primitives";
import { EVENTS, OBSERVATIONS, nodeLabel } from "@/modules/software/registry";

export const Route = createFileRoute("/_app/more/software/observations")({
  head: () => ({
    meta: [
      { title: "Software Observations — Atlas" },
      { name: "description", content: "What was learned or detected in the software domain, held separately from the events that provoked it." },
      { property: "og:title", content: "Software Observations — Atlas" },
      { property: "og:description", content: "Observations may produce decisions; decisions authorise changes; changes preserve provenance." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ObservationsPage,
});

const STATUS_TONE: Record<string, string> = {
  open: "border-amber-500/30 bg-amber-500/10 text-amber-400",
  explained: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  contradicted: "border-rose-500/30 bg-rose-500/10 text-rose-400",
  unknown: "border-sky-500/30 bg-sky-500/10 text-sky-400",
};

function ObservationsPage() {
  const ordered = [...OBSERVATIONS].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <div className="space-y-6 pb-6">
      <SectionHeader eyebrow="Learned, not merely happened" title="Observations" />
      <div className="space-y-2.5">
        {ordered.map((o) => (
          <HtcCard key={o.id} variant="glass" className="p-4 space-y-2">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[10.5px] text-muted-foreground">
                  {o.at.slice(0, 10)} · about {nodeLabel(o.subjectId)}
                </p>
              </div>
              <Chip className={STATUS_TONE[o.status]}>{o.status}</Chip>
            </div>
            <p className="text-[12.5px] leading-snug">{o.statement}</p>
            <KV label="Provoked by">
              {o.fromEventIds.length ? (
                <ul className="space-y-0.5">
                  {o.fromEventIds.map((id) => (
                    <li key={id} className="text-[11.5px] text-muted-foreground">
                      — {EVENTS.find((e) => e.id === id)?.summary ?? id}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[11.5px] text-muted-foreground italic">No linked event.</p>
              )}
            </KV>
            <KV label="Evidence"><FieldValue field={o.evidence} /></KV>
          </HtcCard>
        ))}
      </div>
    </div>
  );
}
