// Software Hub — Causality. Hypotheses, patterns, anomalies, attributions.
// Precedence is shown, never promoted into causation.
import { createFileRoute, Link } from "@tanstack/react-router";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Chip, FieldValue, KV } from "@/components/software/primitives";
import {
  ANOMALIES,
  ATTRIBUTIONS,
  CAUSAL_LADDER,
  CAUSAL_TONE,
  HYPOTHESES,
  PATTERNS,
  STANCE_TONE,
  evidenceById,
  hypothesisById,
} from "@/modules/software/causality";
import { OBSERVATIONS, nodeLabel } from "@/modules/software/registry";
import {
  assessPattern,
  gateAttribution,
  gateHypothesis,
  type TransmissionAssessment,
} from "@/modules/software/transmission";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/more/software/causality")({
  head: () => ({
    meta: [
      { title: "Causality — Atlas Software Hub" },
      {
        name: "description",
        content:
          "Hypotheses, pattern observations, anomalies and attributions held apart, so that precedence, resemblance and memory are never mistaken for cause.",
      },
      { property: "og:title", content: "Causality — Atlas Software Hub" },
      {
        property: "og:description",
        content: "Event → Observation → Hypothesis → Evidence → Attribution → Confidence. Each state stays distinct.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CausalityPage,
});

const HYP_TONE: Record<string, string> = {
  favoured: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  open: "border-sky-500/30 bg-sky-500/10 text-sky-400",
  disfavoured: "border-amber-500/30 bg-amber-500/10 text-amber-400",
  refuted: "border-rose-500/30 bg-rose-500/10 text-rose-400",
  unresolved: "border-border/60 bg-muted/40 text-muted-foreground",
};

function Ladder({ current }: { current: string }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {CAUSAL_LADDER.map((s, i) => (
        <span key={s} className="flex items-center gap-1">
          <span
            className={cn(
              "text-[9px] uppercase tracking-wider px-1.5 py-px rounded border",
              s === current ? CAUSAL_TONE[s] : "border-border/40 text-muted-foreground/50",
            )}
          >
            {s.replace(/-/g, " ")}
          </span>
          {i < CAUSAL_LADDER.length - 1 && <span className="text-muted-foreground/30 text-[9px]">›</span>}
        </span>
      ))}
    </div>
  );
}

const VERDICT_TONE: Record<string, string> = {
  "path-demonstrated": "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  "path-undemonstrated": "border-amber-500/30 bg-amber-500/10 text-amber-400",
  "withheld-no-path": "border-rose-500/30 bg-rose-500/10 text-rose-400",
  "not-an-influence-claim": "border-border/60 bg-muted/40 text-muted-foreground",
};

/** Automatic transmission-path linking, shown with its verdict and routes. */
function TransmissionGate({ assessment }: { assessment: TransmissionAssessment }) {
  return (
    <KV label="Transmission path (linked automatically)">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <Chip className={VERDICT_TONE[assessment.verdict]}>
            {assessment.verdict.replace(/-/g, " ")}
          </Chip>
          {assessment.claim && (
            <span className="text-[10.5px] text-muted-foreground">
              {nodeLabel(assessment.claim.actorId)} → {nodeLabel(assessment.claim.artifactId)}
            </span>
          )}
          <Chip>ceiling {assessment.admissibleCeiling.replace(/-/g, " ")}</Chip>
        </div>
        <p className="text-[11.5px] text-muted-foreground leading-snug">{assessment.note}</p>
        {assessment.derivedPaths.length > 0 ? (
          <ul className="space-y-1">
            {assessment.derivedPaths.map((path, i) => (
              <li key={i} className="text-[11.5px] text-muted-foreground leading-snug">
                <Chip className="mr-1.5">{path.kind.replace(/-/g, " ")}</Chip>
                {path.description}
                <span className="ml-1 text-[10px] text-muted-foreground/70">
                  {path.demonstrated.kind === "known" ? "(demonstrated)" : "(route unconfirmed)"}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[11px] italic text-muted-foreground/80">
            No documented communication, access, document, API interaction or dependency was found in the
            substrate, so no path was linked.
          </p>
        )}
        {assessment.question && (
          <p className="text-[11px] italic text-muted-foreground/80">{assessment.question}</p>
        )}
      </div>
    </KV>
  );
}

function EvidenceLine({ id }: { id: string }) {
  const e = evidenceById(id);
  if (!e) return <li className="text-[11.5px] text-muted-foreground">— {id}</li>;
  return (
    <li className="flex items-start gap-1.5">
      <span className={cn("mt-0.5 shrink-0 text-[9px] uppercase tracking-wider px-1 py-px rounded border", STANCE_TONE[e.stance])}>
        {e.stance}
      </span>
      <span className="text-[11.5px] text-muted-foreground leading-snug">
        {e.statement}{" "}
        <span className="text-[10px] text-muted-foreground/70">({e.memoryState.replace(/-/g, " ")})</span>
      </span>
    </li>
  );
}

function CausalityPage() {
  return (
    <div className="space-y-7 pb-6">
      <HtcCard variant="glass" className="p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {["Event", "Observation", "Hypothesis", "Evidence", "Attribution", "Confidence"].map((s, i, a) => (
            <span key={s} className="flex items-center gap-1.5">
              <Chip>{s}</Chip>
              {i < a.length - 1 && <span className="text-muted-foreground/50">→</span>}
            </span>
          ))}
        </div>
        <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
          Each state is kept distinct. <span className="text-foreground/85">A preceded B</span> is never rewritten
          as <span className="text-foreground/85">A caused B</span>. Competing explanations are preserved rather
          than pruned, and confidence reflects evidence — never how compelling the story sounds.{" "}
          <Link to="/more/software/bundles" className="text-primary font-semibold">
            Evidence bundles →
          </Link>
        </p>
      </HtcCard>

      <section>
        <SectionHeader eyebrow="Possible explanations" title="Hypotheses" />
        <div className="space-y-2.5">
          {HYPOTHESES.map((h) => {
            const obs = OBSERVATIONS.filter((o) => h.aboutObservationIds.includes(o.id));
            const gated = gateHypothesis(h);
            return (
              <HtcCard key={h.id} variant="glass" className="p-4 space-y-2">
                <div className="flex items-start gap-2">
                  <p className="text-[12.5px] font-semibold leading-snug flex-1">{h.statement}</p>
                  <Chip className={HYP_TONE[h.status]}>{h.status}</Chip>
                </div>
                <Ladder current={gated.gatedStrength} />
                {gated.reduction && (
                  <p className="text-[11px] text-amber-400/90 leading-snug">
                    Declared {gated.reduction.declared.replace(/-/g, " ")}, held at{" "}
                    {gated.gatedStrength.replace(/-/g, " ")} — no transmission path supports more.
                  </p>
                )}
                {obs.length > 0 && (
                  <KV label="Explains observation">
                    <ul className="space-y-0.5">
                      {obs.map((o) => (
                        <li key={o.id} className="text-[11.5px] text-muted-foreground leading-snug">— {o.statement}</li>
                      ))}
                    </ul>
                  </KV>
                )}
                <TransmissionGate assessment={gated.assessment} />
                {h.transmissionPaths.length > 0 && (
                  <KV label="Transmission path (declared on the record)">
                    <ul className="space-y-1">
                      {h.transmissionPaths.map((p, i) => (
                        <li key={i} className="text-[11.5px] text-muted-foreground leading-snug">
                          <Chip className="mr-1.5">{p.kind.replace(/-/g, " ")}</Chip>
                          {p.description}
                        </li>
                      ))}
                    </ul>
                  </KV>
                )}
                {(h.supportingEvidenceIds.length > 0 || h.contradictingEvidenceIds.length > 0) && (
                  <KV label="Evidence">
                    <ul className="space-y-1">
                      {[...h.supportingEvidenceIds, ...h.contradictingEvidenceIds].map((id) => (
                        <EvidenceLine key={id} id={id} />
                      ))}
                    </ul>
                  </KV>
                )}
                <KV label="If this is false, we should see">
                  <p className="text-[11.5px] text-muted-foreground leading-snug">{h.counterfactual}</p>
                </KV>
                <KV label="Cheapest discriminating test">
                  <FieldValue field={h.discriminatingTest} />
                </KV>
              </HtcCard>
            );
          })}
        </div>
      </section>

      <section>
        <SectionHeader eyebrow="Similarity is not attribution" title="Pattern observations" />
        <div className="space-y-2.5">
          {PATTERNS.map((p) => (
            <HtcCard key={p.id} variant="quiet" className="p-4 space-y-2">
              <div className="flex items-start gap-2">
                <p className="text-[12.5px] leading-snug flex-1">{p.statement}</p>
                <Chip>{p.status}</Chip>
              </div>
              <KV label="Axes compared">
                <ul className="space-y-0.5">
                  {p.comparedAxes.map((a) => (
                    <li key={a.axis} className="text-[11.5px] text-muted-foreground leading-snug">
                      <span className="text-foreground/70">{a.axis.replace(/-/g, " ")}:</span> {a.note}
                    </li>
                  ))}
                </ul>
              </KV>
              <KV label="Explanations still on the table">
                <div className="flex flex-wrap gap-1">
                  {p.candidateExplanations.map((c) => (
                    <Chip key={c}>{c}</Chip>
                  ))}
                </div>
              </KV>
              <TransmissionGate assessment={assessPattern(p)} />
              <p className="text-[11px] italic text-muted-foreground/80">
                No attribution recorded. Influence is only inferred where a documented transmission path exists.
              </p>
            </HtcCard>
          ))}
        </div>
      </section>

      <section>
        <SectionHeader eyebrow="Not yet explained by the model" title="Anomalies" />
        <div className="space-y-2">
          {ANOMALIES.map((a) => (
            <HtcCard key={a.id} variant="quiet" className="p-3.5 space-y-1.5">
              <div className="flex items-start gap-2">
                <p className="text-[12.5px] leading-snug flex-1">{a.statement}</p>
                <Chip
                  className={
                    a.status === "unresolved"
                      ? "border-amber-500/30 bg-amber-500/10 text-amber-400"
                      : undefined
                  }
                >
                  {a.status}
                </Chip>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Seen {a.recurrenceCount}× · priority {a.investigativePriority} · recurrence raises investigative
                priority only, never causal strength.
              </p>
              <ul className="space-y-0.5">
                {a.hypothesisIds.map((id) => (
                  <li key={id} className="text-[11.5px] text-muted-foreground leading-snug">
                    — {hypothesisById(id)?.statement ?? id}
                  </li>
                ))}
              </ul>
            </HtcCard>
          ))}
        </div>
      </section>

      <section>
        <SectionHeader eyebrow="Only when justified" title="Attributions" />
        <div className="space-y-2">
          {ATTRIBUTIONS.map((a) => {
            const gated = gateAttribution(a, hypothesisById(a.hypothesisId));
            return (
            <HtcCard key={a.id} variant="quiet" className="p-3.5 space-y-2">
              <p className="text-[12.5px] font-semibold leading-snug">{a.claim}</p>
              <KV label="Actor"><FieldValue field={a.actor} /></KV>
              <Ladder current={gated.gatedStrength} />
              {gated.reduction && (
                <p className="text-[11px] text-amber-400/90 leading-snug">
                  Declared {gated.reduction.declared.replace(/-/g, " ")}, held at{" "}
                  {gated.gatedStrength.replace(/-/g, " ")} until a transmission path is documented.
                </p>
              )}
              <TransmissionGate assessment={gated.assessment} />
              <p className="text-[11.5px] text-muted-foreground leading-snug">
                <span className="text-foreground/70">Temporal posture:</span> {a.temporalPosture.replace(/-/g, " ")}
              </p>
              <p className="text-[11.5px] text-muted-foreground leading-snug">
                <span className="text-foreground/70">Precedence:</span> {a.precedenceNote}
              </p>
              <KV label="Resolved at"><FieldValue field={a.resolvedAt} /></KV>
            </HtcCard>
            );
          })}
        </div>
      </section>
    </div>
  );
}
