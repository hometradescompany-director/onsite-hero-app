// Software Hub — Provenance. Why does this exist, and what did it replace?
import { createFileRoute } from "@tanstack/react-router";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Chip, CONFIDENCE_TONE } from "@/components/software/primitives";
import {
  CHANGES,
  DECISIONS,
  DEPENDENCIES,
  EVENTS,
  OBSERVATIONS,
  REPOSITORIES,
  nodeLabel,
} from "@/modules/software/registry";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/more/software/provenance")({
  head: () => ({
    meta: [
      { title: "Software Provenance — Atlas" },
      { name: "description", content: "Origin, creator, source and consequence for software objects, with the identity → event → transformation → evidence → outcome chain preserved." },
      { property: "og:title", content: "Software Provenance — Atlas" },
      { property: "og:description", content: "Preserve enough of the path to explain the present state. Nothing is silently overwritten." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProvenancePage,
});

function ProvenancePage() {
  const sources = [
    ...REPOSITORIES.map((r) => ({ about: r.name, p: r.purpose.kind === "known" ? r.purpose.provenance : null })),
    ...DEPENDENCIES.map((d) => ({ about: d.name, p: d.provenance })),
    ...EVENTS.map((e) => ({ about: e.verb, p: e.provenance })),
  ].filter((x) => x.p);

  const chains = CHANGES.map((c) => {
    const dec = DECISIONS.find((d) => d.id === c.decisionId);
    const evs = EVENTS.filter((e) => c.eventIds.includes(e.id));
    const obs = OBSERVATIONS.filter((o) => c.observationIds.includes(o.id));
    return { c, dec, evs, obs };
  });

  return (
    <div className="space-y-6 pb-6">
      <HtcCard variant="glass" className="p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {["Identity", "Event", "Transformation", "Evidence", "Outcome"].map((s, i, a) => (
            <span key={s} className="flex items-center gap-1.5">
              <Chip>{s}</Chip>
              {i < a.length - 1 && <span className="text-muted-foreground/50">→</span>}
            </span>
          ))}
        </div>
        <p className="mt-2 text-[12px] text-muted-foreground leading-relaxed">
          Why does this exist? Who changed it? What did it replace? What followed? Where an answer is
          absent, the absence is typed rather than hidden.
        </p>
      </HtcCard>

      <section>
        <SectionHeader eyebrow="Backward traversal" title="Change chains" />
        <div className="space-y-2">
          {chains.map(({ c, dec, evs, obs }) => (
            <HtcCard key={c.id} variant="quiet" className="p-3.5">
              <p className="text-[12.5px] font-semibold">{c.title}</p>
              <p className="text-[10.5px] font-mono text-muted-foreground">
                {c.reference} · {nodeLabel(c.repositoryId)}
              </p>
              <ul className="mt-2 space-y-1 border-l border-border pl-3">
                <li className="text-[11.5px] text-muted-foreground">
                  <span className="text-foreground/70">Decision:</span>{" "}
                  {dec ? dec.question : "Unknown — no decision recorded for this change."}
                </li>
                <li className="text-[11.5px] text-muted-foreground">
                  <span className="text-foreground/70">Events:</span>{" "}
                  {evs.length ? evs.map((e) => e.verb).join(", ") : "None recorded."}
                </li>
                <li className="text-[11.5px] text-muted-foreground">
                  <span className="text-foreground/70">Outcome observed:</span>{" "}
                  {obs.length ? obs.map((o) => o.statement).join(" ") : "Not yet observed."}
                </li>
              </ul>
            </HtcCard>
          ))}
        </div>
      </section>

      <section>
        <SectionHeader eyebrow="Where claims come from" title="Source ledger" />
        <div className="space-y-1.5">
          {sources.map((s, i) => (
            <div
              key={i}
              className="flex items-center gap-2 rounded-xl border border-border/60 px-3 py-2"
            >
              <span className="text-[12px] flex-1 truncate">{s.about}</span>
              <span className="text-[10px] font-mono text-muted-foreground truncate max-w-[45%]">
                {s.p!.source}
              </span>
              <span
                className={cn(
                  "shrink-0 text-[9px] uppercase tracking-wider px-1 py-px rounded border",
                  CONFIDENCE_TONE[s.p!.confidence],
                )}
              >
                {s.p!.confidence}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
