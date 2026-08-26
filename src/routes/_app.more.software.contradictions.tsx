// Software Hub — contradictions lens.
//
// Legacy edges that the separated ontology cannot classify, retained rather
// than silently rewritten, each linked back to the state history of the
// ownership-versus-stewardship question that governs it.
import { createFileRoute, Link } from "@tanstack/react-router";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Chip } from "@/components/software/primitives";
import { cn } from "@/lib/utils";
import { nodeLabel } from "@/modules/software/registry";
import {
  CONTRADICTION_LIMITS,
  contradictionSummary,
  governingQuestion,
  legacyContradictions,
  type ContradictionSeverity,
} from "@/modules/software/legacy-contradictions";

export const Route = createFileRoute("/_app/more/software/contradictions")({
  head: () => ({
    meta: [
      { title: "Ontology Contradictions — Atlas" },
      {
        name: "description",
        content:
          "Legacy relationship edges that cannot be reclassified without a re-ontology decision, and the question state history that governs them.",
      },
      { property: "og:title", content: "Ontology Contradictions — Atlas" },
      {
        property: "og:description",
        content:
          "Retained legacy edges, why each cannot be reclassified, and what would have to be decided first.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ContradictionsPage,
});

const SEVERITY_TONE: Record<ContradictionSeverity, string> = {
  blocking: "text-rose-400 border-rose-500/30 bg-rose-500/10",
  attention: "text-amber-400 border-amber-500/30 bg-amber-500/10",
  advisory: "text-sky-400 border-sky-500/30 bg-sky-500/10",
};

function ContradictionsPage() {
  const contradictions = legacyContradictions();
  const question = governingQuestion();
  const summary = contradictionSummary(contradictions, question);

  return (
    <div className="space-y-6 pb-6">
      <section>
        <SectionHeader eyebrow="Retained, not resolved" title="Ontology contradictions" />
        <HtcCard variant="glass" className="p-4 space-y-3">
          <p className="text-[11.5px] leading-relaxed text-muted-foreground">
            The separated ontology arrived after some relations had already been declared with a
            single <span className="font-mono">owned-by</span> kind. Those edges are retained
            deliberately: reclassifying one would assert a relationship type nobody has declared,
            which is the exact inference the ontology forbids.
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Metric label="Contradictions" value={String(summary.total)} />
            <Metric label="Needing attention" value={String(summary.bySeverity.attention)} />
            <Metric label="Legacy kinds" value={summary.kinds.join(", ") || "none"} />
            <Metric label="Question status" value={summary.questionStatus} />
          </div>
        </HtcCard>
      </section>

      <section>
        <SectionHeader eyebrow="Each edge, and why it stays" title="Flagged legacy edges" />
        <div className="space-y-2">
          {contradictions.length === 0 && (
            <HtcCard variant="quiet" className="p-3.5">
              <p className="text-[11.5px] text-muted-foreground">
                No legacy edges remain in the register. This is an observation, not a guarantee that
                none will return.
              </p>
            </HtcCard>
          )}
          {contradictions.map((c) => (
            <HtcCard key={c.id} variant="glass" className="p-3.5 space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[12px] font-semibold">{nodeLabel(c.relation.from)}</span>
                <Chip className="font-mono">{c.relation.kind}</Chip>
                <span className="text-[12px] font-semibold">{nodeLabel(c.relation.to)}</span>
                <Chip className={cn("ml-auto", SEVERITY_TONE[c.severity])}>{c.severity}</Chip>
              </div>

              <p className="text-[11.5px] leading-snug">{c.statement}</p>

              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Candidate kinds (none established)
                </p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {c.candidateKinds.length === 0 ? (
                    <span className="text-[11px] text-amber-400">
                      No candidate declared — intended meaning unknown.
                    </span>
                  ) : (
                    c.candidateKinds.map((k) => (
                      <Chip key={k} className="font-mono">
                        {k}
                      </Chip>
                    ))
                  )}
                </div>
              </div>

              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Cannot reclassify because
                </p>
                <p className="mt-1 text-[11.5px] leading-snug">{c.cannotReclassifyBecause}</p>
              </div>

              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Would need
                </p>
                <ul className="mt-1 space-y-0.5">
                  {c.wouldNeed.map((w) => (
                    <li key={w} className="text-[11.5px] leading-snug">· {w}</li>
                  ))}
                </ul>
              </div>

              <p className="text-[11px] italic text-amber-400/90">Risk if left: {c.riskIfLeft}</p>

              <Link
                to="/more/software/questions"
                className="inline-block rounded-lg border border-primary/40 bg-primary/10 px-2.5 py-1.5 text-[10.5px] font-semibold text-primary"
              >
                Governed by {c.questionId} →
              </Link>
            </HtcCard>
          ))}
        </div>
      </section>

      {question && (
        <section>
          <SectionHeader eyebrow="Append-only state history" title={question.question} />
          <HtcCard variant="glass" className="p-4 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Chip>{question.category}</Chip>
              <Chip>{question.status}</Chip>
              <span className="text-[10px] font-mono text-muted-foreground">{question.id}</span>
            </div>
            <p className="text-[11.5px] text-muted-foreground leading-snug">
              {question.whyItMatters}
            </p>
            <ol className="space-y-2">
              {(question.stateHistory ?? []).map((s, i) => (
                <li key={i} className="rounded-lg border border-border/60 p-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Chip>{s.status}</Chip>
                    <Chip>{s.relationToPrior}</Chip>
                    <span className="text-[11px] text-muted-foreground">
                      {s.at.replace("T", " ").slice(0, 16)} UTC
                    </span>
                  </div>
                  {s.statement && <p className="mt-1 text-[11.5px] leading-snug">{s.statement}</p>}
                  <p className="mt-1 text-[11px] text-muted-foreground">{s.source}</p>
                  <p className="mt-0.5 text-[10.5px] font-mono text-muted-foreground break-all">
                    {s.evidence}
                  </p>
                </li>
              ))}
            </ol>
            {question.answerCandidate && (
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-2.5">
                <p className="text-[10.5px] font-semibold uppercase tracking-wide text-primary">
                  Answer candidate — unresolved items
                </p>
                <ul className="mt-1 space-y-0.5">
                  {question.answerCandidate.unresolved.map((u) => (
                    <li key={u} className="text-[11.5px] leading-snug">· {u}</li>
                  ))}
                </ul>
              </div>
            )}
          </HtcCard>
        </section>
      )}

      <HtcCard variant="quiet" className="p-3.5">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Limits
        </p>
        <ul className="mt-1 space-y-0.5">
          {CONTRADICTION_LIMITS.map((l) => (
            <li key={l} className="text-[10.5px] text-muted-foreground leading-snug">· {l}</li>
          ))}
        </ul>
      </HtcCard>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border/60 p-2.5">
      <p className="text-[9.5px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-0.5 text-[12px] font-semibold">{value}</p>
    </div>
  );
}
