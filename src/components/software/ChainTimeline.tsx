// Compact chain timeline: Event → Observation → Hypothesis → Evidence →
// Attribution → Confidence, rendered per evidence bundle.
//
// The chain is a chain of *epistemic states*, not a chain of causes. Each rail
// is separated so that sequence is never read as influence: an earlier stage
// does not produce the next one, it is only what we had before we had the next.
import {
  ANOMALIES,
  ATTRIBUTIONS,
  CAUSAL_TONE,
  HYPOTHESES,
  PATTERNS,
  STANCE_TONE,
  evidenceById,
  hypothesisById,
  type EvidenceBundle,
} from "@/modules/software/causality";
import { cn } from "@/lib/utils";

const STAGES = [
  "Event",
  "Observation",
  "Hypothesis",
  "Evidence",
  "Attribution",
  "Confidence",
] as const;

const POSTURE_TONE: Record<string, string> = {
  prediction: "border-violet-500/30 bg-violet-500/10 text-violet-400",
  "retrospective-match": "border-amber-500/30 bg-amber-500/10 text-amber-400",
  contemporaneous: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  unknown: "border-border/60 bg-muted/40 text-muted-foreground",
};

function Rail({ stage, count, children }: { stage: string; count: number; children: React.ReactNode }) {
  return (
    <li className="relative pl-5">
      <span className="absolute left-0 top-[5px] h-2 w-2 rounded-full border border-primary/50 bg-primary/25" />
      <div className="flex items-baseline gap-1.5">
        <span className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-foreground/75">
          {stage}
        </span>
        <span className="text-[9.5px] font-mono text-muted-foreground/70">{count}</span>
      </div>
      <div className="mt-1 space-y-1">{children}</div>
    </li>
  );
}

function Empty({ note }: { note: string }) {
  return <p className="text-[11px] italic text-muted-foreground/70 leading-snug">{note}</p>;
}

export function ChainTimeline({ bundle }: { bundle: EvidenceBundle }) {
  const evidence = bundle.evidenceIds.map(evidenceById).filter(Boolean);

  const hypotheses = HYPOTHESES.filter(
    (h) =>
      h.supportingEvidenceIds.some((id) => bundle.evidenceIds.includes(id)) ||
      h.contradictingEvidenceIds.some((id) => bundle.evidenceIds.includes(id)) ||
      (bundle.strongestAlternativeHypothesisId.kind === "known" &&
        bundle.strongestAlternativeHypothesisId.value === h.id),
  );
  const hypothesisIds = hypotheses.map((h) => h.id);

  const observations = [
    ...PATTERNS.filter((p) => p.hypothesisIds.some((id) => hypothesisIds.includes(id))).map((p) => ({
      id: p.id,
      at: p.at,
      statement: p.statement,
      tag: "pattern",
    })),
    ...ANOMALIES.filter((a) => a.hypothesisIds.some((id) => hypothesisIds.includes(id))).map((a) => ({
      id: a.id,
      at: a.at,
      statement: a.statement,
      tag: "anomaly",
    })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  const attributions = ATTRIBUTIONS.filter((a) => hypothesisIds.includes(a.hypothesisId));

  return (
    <div className="rounded-xl border border-border/60 bg-background/30 p-3">
      <div className="mb-2 flex flex-wrap items-center gap-1">
        {STAGES.map((s, i) => (
          <span key={s} className="flex items-center gap-1">
            <span className="rounded border border-border/60 bg-muted/40 px-1 py-px text-[9px] uppercase tracking-wider text-muted-foreground">
              {s}
            </span>
            {i < STAGES.length - 1 && <span className="text-muted-foreground/40 text-[10px]">→</span>}
          </span>
        ))}
      </div>

      <ol className="space-y-2.5 border-l border-border/70 pl-1">
        <Rail stage="Event" count={bundle.timeline.length}>
          {bundle.timeline.length === 0 ? (
            <Empty note="No recorded events." />
          ) : (
            bundle.timeline.map((t, i) => (
              <p key={i} className="text-[11.5px] leading-snug text-muted-foreground">
                <span className="font-mono text-[10.5px] text-foreground/70">
                  {t.at.slice(0, 16).replace("T", " ")}
                </span>{" "}
                <span
                  className={cn(
                    "rounded border px-1 py-px text-[9px] uppercase tracking-wider",
                    POSTURE_TONE[t.posture],
                  )}
                >
                  {t.posture.replace(/-/g, " ")}
                </span>{" "}
                {t.what}
              </p>
            ))
          )}
        </Rail>

        <Rail stage="Observation" count={observations.length}>
          {observations.length === 0 ? (
            <Empty note="Nothing yet noticed across these events beyond the record itself." />
          ) : (
            observations.map((o) => (
              <p key={o.id} className="text-[11.5px] leading-snug text-muted-foreground">
                <span className="rounded border border-border/60 bg-muted/40 px-1 py-px text-[9px] uppercase tracking-wider">
                  {o.tag}
                </span>{" "}
                {o.statement}
              </p>
            ))
          )}
        </Rail>

        <Rail stage="Hypothesis" count={hypotheses.length}>
          {hypotheses.length === 0 ? (
            <Empty note="No explanation proposed. The observation stands unexplained." />
          ) : (
            hypotheses.map((h) => (
              <p key={h.id} className="text-[11.5px] leading-snug text-muted-foreground">
                <span
                  className={cn(
                    "rounded border px-1 py-px text-[9px] uppercase tracking-wider",
                    CAUSAL_TONE[h.strength],
                  )}
                >
                  {h.status}
                </span>{" "}
                {h.statement}
              </p>
            ))
          )}
        </Rail>

        <Rail stage="Evidence" count={evidence.length}>
          {evidence.length === 0 ? (
            <Empty note="No evidence gathered." />
          ) : (
            evidence.map((e) => (
              <p key={e!.id} className="text-[11.5px] leading-snug text-muted-foreground">
                <span
                  className={cn(
                    "rounded border px-1 py-px text-[9px] uppercase tracking-wider",
                    STANCE_TONE[e!.stance],
                  )}
                >
                  {e!.stance}
                </span>{" "}
                {e!.statement}{" "}
                <span className="text-[10px] text-muted-foreground/70">
                  ({e!.memoryState.replace(/-/g, " ")})
                </span>
              </p>
            ))
          )}
        </Rail>

        <Rail stage="Attribution" count={attributions.length}>
          {attributions.length === 0 ? (
            <Empty note="Attribution unresolved. No actor is named." />
          ) : (
            attributions.map((a) => (
              <div key={a.id} className="space-y-0.5">
                <p className="text-[11.5px] leading-snug text-muted-foreground">
                  <span
                    className={cn(
                      "rounded border px-1 py-px text-[9px] uppercase tracking-wider",
                      POSTURE_TONE[a.temporalPosture],
                    )}
                  >
                    {a.temporalPosture.replace(/-/g, " ")}
                  </span>{" "}
                  {a.actor.kind === "known" ? a.actor.value : "Actor unknown — " + a.actor.absence.replace(/-/g, " ")}
                </p>
                <p className="text-[10.5px] italic leading-snug text-muted-foreground/70">{a.precedenceNote}</p>
              </div>
            ))
          )}
        </Rail>

        <Rail stage="Confidence" count={1}>
          <p className="text-[11.5px] leading-snug text-muted-foreground">
            <span
              className={cn(
                "rounded border px-1 py-px text-[9px] uppercase tracking-wider",
                CAUSAL_TONE[bundle.currentConfidence],
              )}
            >
              {bundle.currentConfidence.replace(/-/g, " ")}
            </span>{" "}
            Strength of evidence only, never narrative intensity.
          </p>
        </Rail>
      </ol>

      <p className="mt-2 text-[10.5px] italic leading-snug text-muted-foreground/70">
        Stages are ordered as states of knowledge, not as a causal sequence. A preceding stage does not cause
        the next, and precedence within the event rail does not establish influence.
      </p>
    </div>
  );
}
