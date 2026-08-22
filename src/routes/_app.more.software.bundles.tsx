// Software Hub — Evidence bundles. One claim, fully exposed.
import { createFileRoute } from "@tanstack/react-router";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Chip, FieldValue, KV } from "@/components/software/primitives";
import { ChainTimeline } from "@/components/software/ChainTimeline";
import {
  BUNDLES,
  CAUSAL_TONE,
  STANCE_TONE,
  evidenceById,
  hypothesisById,
} from "@/modules/software/causality";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/more/software/bundles")({
  head: () => ({
    meta: [
      { title: "Evidence Bundles — Atlas Software Hub" },
      {
        name: "description",
        content:
          "Each consequential claim shown with its earliest provenance, timeline, strongest supporting and contradictory evidence, missing evidence and next verification step.",
      },
      { property: "og:title", content: "Evidence Bundles — Atlas Software Hub" },
      {
        property: "og:description",
        content: "What existed first, what happened later, the competing explanations, and what remains unknown.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BundlesPage,
});

const POSTURE_TONE: Record<string, string> = {
  prediction: "border-violet-500/30 bg-violet-500/10 text-violet-400",
  "retrospective-match": "border-amber-500/30 bg-amber-500/10 text-amber-400",
  contemporaneous: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  unknown: "border-border/60 bg-muted/40 text-muted-foreground",
};

function BundlesPage() {
  return (
    <div className="space-y-6 pb-6">
      <HtcCard variant="glass" className="p-4">
        <p className="text-[12.5px] leading-relaxed text-muted-foreground">
          A bundle answers one claim in full: here is what existed first, here is when it existed, here is what
          happened later, here are the competing explanations, here is what the evidence supports, and here is
          what remains unknown. If something extraordinary is happening, refusing to overstate it is what makes
          it credible.
        </p>
      </HtcCard>

      <SectionHeader eyebrow="Preserve → separate → compare → challenge → verify" title="Evidence bundles" />

      <div className="space-y-3">
        {BUNDLES.map((b) => {
          const strongestAlt =
            b.strongestAlternativeHypothesisId.kind === "known"
              ? hypothesisById(b.strongestAlternativeHypothesisId.value)
              : null;
          return (
            <HtcCard key={b.id} variant="glass" className="p-4 space-y-3">
              <div className="flex items-start gap-2">
                <p className="text-[13px] font-semibold leading-snug flex-1">{b.claim}</p>
                <span
                  className={cn(
                    "shrink-0 text-[9px] uppercase tracking-wider px-1.5 py-px rounded border",
                    CAUSAL_TONE[b.currentConfidence],
                  )}
                >
                  {b.currentConfidence.replace(/-/g, " ")}
                </span>
              </div>

              <KV label="Earliest provenance"><FieldValue field={b.earliestProvenance} /></KV>

              <KV label="Chain"><ChainTimeline bundle={b} /></KV>

              <KV label="Timeline">
                <ul className="relative space-y-1.5 border-l border-border pl-3">
                  {b.timeline.map((t, i) => (
                    <li key={i} className="text-[11.5px] text-muted-foreground leading-snug">
                      <span className="font-mono text-[10.5px] text-foreground/70">
                        {t.at.slice(0, 16).replace("T", " ")}
                      </span>{" "}
                      <span
                        className={cn(
                          "text-[9px] uppercase tracking-wider px-1 py-px rounded border",
                          POSTURE_TONE[t.posture],
                        )}
                      >
                        {t.posture.replace(/-/g, " ")}
                      </span>
                      <br />
                      {t.what}
                    </li>
                  ))}
                </ul>
                <p className="mt-1 text-[10.5px] italic text-muted-foreground/80">
                  Order is recorded. Order alone does not establish influence.
                </p>
              </KV>

              <KV label="Evidence">
                <ul className="space-y-1">
                  {b.evidenceIds.map((id) => {
                    const e = evidenceById(id);
                    if (!e) return null;
                    return (
                      <li key={id} className="flex items-start gap-1.5">
                        <span
                          className={cn(
                            "mt-0.5 shrink-0 text-[9px] uppercase tracking-wider px-1 py-px rounded border",
                            STANCE_TONE[e.stance],
                          )}
                        >
                          {e.stance}
                        </span>
                        <span className="text-[11.5px] text-muted-foreground leading-snug">
                          {e.statement}{" "}
                          <span className="text-[10px] text-muted-foreground/70">
                            ({e.memoryState.replace(/-/g, " ")})
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </KV>

              <KV label="Strongest alternative explanation">
                {strongestAlt ? (
                  <p className="text-[11.5px] text-muted-foreground leading-snug">{strongestAlt.statement}</p>
                ) : (
                  <FieldValue field={b.strongestAlternativeHypothesisId} />
                )}
              </KV>

              <div className="grid gap-2 sm:grid-cols-2">
                <KV label="Strongest support">
                  <p className="text-[11.5px] text-muted-foreground leading-snug">
                    {b.strongestSupportingEvidenceId.kind === "known"
                      ? evidenceById(b.strongestSupportingEvidenceId.value)?.statement ??
                        b.strongestSupportingEvidenceId.value
                      : null}
                  </p>
                  {b.strongestSupportingEvidenceId.kind === "unknown" && (
                    <FieldValue field={b.strongestSupportingEvidenceId} />
                  )}
                </KV>
                <KV label="Strongest contradiction">
                  <p className="text-[11.5px] text-muted-foreground leading-snug">
                    {b.strongestContradictoryEvidenceId.kind === "known"
                      ? evidenceById(b.strongestContradictoryEvidenceId.value)?.statement ??
                        b.strongestContradictoryEvidenceId.value
                      : null}
                  </p>
                  {b.strongestContradictoryEvidenceId.kind === "unknown" && (
                    <FieldValue field={b.strongestContradictoryEvidenceId} />
                  )}
                </KV>
              </div>

              <KV label="Missing evidence">
                <div className="flex flex-wrap gap-1">
                  {b.missingEvidence.map((m) => (
                    <Chip key={m} className="border-amber-500/30 bg-amber-500/10 text-amber-400">
                      {m}
                    </Chip>
                  ))}
                </div>
              </KV>

              <KV label="Best next verification step">
                <p className="text-[11.5px] text-muted-foreground leading-snug">{b.nextVerificationStep}</p>
              </KV>
            </HtcCard>
          );
        })}
      </div>
    </div>
  );
}
