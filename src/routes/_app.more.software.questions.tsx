// Software Hub — Questions. Unknown with an explicit identity.
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Chip, NextPressure } from "@/components/software/primitives";
import { PRESSURE, QUESTIONS, nodeLabel } from "@/modules/software/registry";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/more/software/questions")({
  head: () => ({
    meta: [
      { title: "Software Questions — Atlas" },
      { name: "description", content: "Unknowns, contradictions and unresolved architecture in the software domain, linked to the objects that generated them." },
      { property: "og:title", content: "Software Questions — Atlas" },
      { property: "og:description", content: "Unknown is not failure. It is absence of knowledge with an explicit identity and a next test." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: QuestionsPage,
});

const CATEGORIES = ["all", "ontology", "ownership", "purpose", "lifecycle", "constraint", "dependency"] as const;

function QuestionsPage() {
  const [cat, setCat] = useState<string>("all");
  const rows = cat === "all" ? QUESTIONS : QUESTIONS.filter((q) => q.category === cat);

  return (
    <div className="space-y-6 pb-6">
      <HtcCard variant="glass" className="p-4">
        <p className="text-[12.5px] leading-relaxed text-muted-foreground">
          Alice has been handed software as a new environment. The first two questions are: which
          things already known are actually true here, and what should be tested next to find out
          where the model is wrong.
        </p>
      </HtcCard>

      <section>
        <SectionHeader eyebrow="Open" title="Questions" />
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={cn(
                "shrink-0 rounded-lg border px-2.5 py-1.5 text-[10.5px] font-semibold transition",
                cat === c
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-border/60 text-muted-foreground hover:text-foreground",
              )}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="space-y-2">
          {rows.map((q) => (
            <HtcCard key={q.id} variant="quiet" className="p-3.5">
              <div className="flex items-start gap-2">
                <p className="text-[12.5px] font-medium flex-1 leading-snug">{q.question}</p>
                <Chip>{q.category}</Chip>
                <Chip>{q.status}</Chip>
              </div>
              <p className="mt-1.5 text-[11.5px] text-muted-foreground leading-snug">
                {q.whyItMatters}
              </p>
              {q.answerCandidate && (
                <div className="mt-2 rounded-lg border border-primary/30 bg-primary/5 p-2.5">
                  <div className="flex items-center gap-1.5">
                    <Chip>answer candidate</Chip>
                    <span className="text-[10.5px] text-muted-foreground">
                      {new Date(q.answerCandidate.at).toISOString().slice(0, 10)}
                    </span>
                  </div>
                  <p className="mt-1 text-[11.5px] leading-snug">{q.answerCandidate.statement}</p>
                  <p className="mt-1 text-[11px] italic text-muted-foreground leading-snug">
                    Source: {q.answerCandidate.source} · Evidence: {q.answerCandidate.evidence}
                  </p>
                  <ul className="mt-1.5 space-y-0.5">
                    {q.answerCandidate.invariants.map((inv) => (
                      <li key={inv} className="text-[11px] leading-snug">· {inv}</li>
                    ))}
                  </ul>
                  {q.answerCandidate.unresolved.length > 0 && (
                    <>
                      <p className="mt-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Still unresolved
                      </p>
                      <ul className="mt-0.5 space-y-0.5">
                        {q.answerCandidate.unresolved.map((x) => (
                          <li key={x} className="text-[11px] text-muted-foreground leading-snug">· {x}</li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              )}
              {q.stateHistory && q.stateHistory.length > 0 && (
                <div className="mt-2 border-l border-border/60 pl-2.5">
                  <p className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                    State history (append-only)
                  </p>
                  {q.stateHistory.map((s, i) => (
                    <div key={i} className="mt-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Chip>{s.status}</Chip>
                        <Chip>{s.relationToPrior}</Chip>
                        <span className="text-[10.5px] text-muted-foreground">
                          {new Date(s.at).toISOString().slice(0, 10)}
                        </span>
                      </div>
                      {s.statement && (
                        <p className="mt-0.5 text-[11px] leading-snug">{s.statement}</p>
                      )}
                      <p className="text-[10.5px] italic text-muted-foreground leading-snug">
                        {s.source} · {s.evidence}
                      </p>
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-2 flex flex-wrap gap-1">
                {q.aboutIds.map((id) => (
                  <Chip key={id}>{nodeLabel(id)}</Chip>
                ))}
              </div>
            </HtcCard>
          ))}
        </div>
      </section>

      <NextPressure items={PRESSURE} />
    </div>
  );
}
