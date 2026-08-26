// Software Hub — Documentation provenance.
//
// Renders provenance-DOCUMENTATION supplements with their exact evidence IDs and
// commit SHAs, deliberately separated from runtime-capability history. The lane
// separation is the point: a message ID proves a document changed, never that a
// capability began.
import { createFileRoute } from "@tanstack/react-router";
import { FileText, GitCommit, Lock, ShieldAlert } from "lucide-react";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Chip } from "@/components/software/primitives";
import {
  CAPABILITY_BASELINE_SHA,
  DOC_SUPPLEMENTS,
  PROVENANCE_DOCS_COMMIT_SHA,
  capabilityBaselineEvidence,
  documentationTransitionEvidence,
  platformObservationEvidence,
  type EvidenceId,
} from "@/modules/provenance-docs/supplements";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/more/software/doc-provenance")({
  head: () => ({
    meta: [
      { title: "Documentation provenance — Atlas Software Hub" },
      {
        name: "description",
        content:
          "Provenance-documentation supplements with exact Lovable message/edit IDs and commit SHAs, held separate from runtime-capability history.",
      },
      { property: "og:title", content: "Documentation provenance — Atlas Software Hub" },
      {
        property: "og:description",
        content:
          "A message ID proves a document changed, not that a capability began. Atlas renders the two lanes separately.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DocProvenancePage,
});

const LANE_TONE = {
  doc: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  platform: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  baseline: "border-amber-500/30 bg-amber-500/10 text-amber-300",
} as const;

function EvidenceRow({ e, tone }: { e: EvidenceId; tone: keyof typeof LANE_TONE }) {
  return (
    <li className="rounded-lg border border-border/60 bg-card/40 px-2.5 py-2">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11.5px] font-medium text-foreground/90">{e.label}</p>
        <Chip className={cn("shrink-0", LANE_TONE[tone])}>{e.kind}</Chip>
      </div>
      <p className="mt-1 break-all font-mono text-[10.5px] text-primary/90">{e.value}</p>
      <p className="mt-1 text-[10.5px] leading-snug text-muted-foreground">
        <span className="text-foreground/60">Does not establish:</span> {e.doesNotEstablish}
      </p>
    </li>
  );
}

function DocProvenancePage() {
  return (
    <div className="space-y-6 pb-6">
      <HtcCard variant="glass" className="p-4">
        <div className="flex items-center gap-1.5 text-primary">
          <FileText className="h-4 w-4" />
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em]">Two lanes, never merged</h3>
        </div>
        <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
          Everything below is <span className="text-foreground/80">documentation provenance</span>: evidence that a
          provenance record changed. It is not runtime-capability history. Capability comparisons diff from the frozen
          source boundary only.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 px-2.5 py-2">
            <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-300">
              <Lock className="h-3 w-3" /> Capability baseline
            </p>
            <p className="mt-1 break-all font-mono text-[10.5px]">{CAPABILITY_BASELINE_SHA}</p>
            <p className="mt-1 text-[10.5px] text-muted-foreground">Frozen source boundary under test.</p>
          </div>
          <div className="rounded-xl border border-sky-500/30 bg-sky-500/5 px-2.5 py-2">
            <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-sky-300">
              <GitCommit className="h-3 w-3" /> Documentation commit
            </p>
            <p className="mt-1 break-all font-mono text-[10.5px]">{PROVENANCE_DOCS_COMMIT_SHA}</p>
            <p className="mt-1 text-[10.5px] text-muted-foreground">
              Documentation about the boundary. Excluded from the capabilities under test.
            </p>
          </div>
        </div>
      </HtcCard>

      <section>
        <SectionHeader eyebrow="Append-only" title="Documentation supplements" />
        <div className="space-y-3">
          {DOC_SUPPLEMENTS.map((s) => (
            <HtcCard key={s.id} variant="quiet" className="p-3.5">
              <p className="text-[12.5px] font-semibold">{s.title}</p>
              <p className="font-mono text-[10.5px] text-muted-foreground">{s.path}</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <Chip>{s.recordedOn}</Chip>
                <Chip className="border-sky-500/30 bg-sky-500/10 text-sky-300">docs-only</Chip>
              </div>
              <p className="mt-2 text-[11.5px] leading-snug text-muted-foreground">{s.supplementHeading}</p>

              <div className="mt-3 space-y-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-sky-300">
                    Documentation-transition evidence
                  </p>
                  <ul className="mt-1.5 space-y-1.5">
                    {documentationTransitionEvidence(s).map((e) => (
                      <EvidenceRow key={`${s.id}-${e.value}`} e={e} tone="doc" />
                    ))}
                  </ul>
                </div>

                {platformObservationEvidence(s).length > 0 && (
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-300">
                      Platform observation (connector boundary)
                    </p>
                    <ul className="mt-1.5 space-y-1.5">
                      {platformObservationEvidence(s).map((e) => (
                        <EvidenceRow key={`${s.id}-${e.value}`} e={e} tone="platform" />
                      ))}
                    </ul>
                  </div>
                )}

                {capabilityBaselineEvidence(s).length > 0 && (
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-300">
                      Frozen capability baseline (reference only)
                    </p>
                    <ul className="mt-1.5 space-y-1.5">
                      {capabilityBaselineEvidence(s).map((e) => (
                        <EvidenceRow key={`${s.id}-baseline-${e.value}`} e={e} tone="baseline" />
                      ))}
                    </ul>
                  </div>
                )}

                <div className="rounded-lg border border-border/60 bg-muted/20 px-2.5 py-2">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    Preserved uncertainty statements
                  </p>
                  <ul className="mt-1.5 space-y-1.5">
                    {s.preserved.map((p) => (
                      <li key={p.quote} className="text-[11px] leading-snug text-muted-foreground">
                        <span className="text-foreground/80">“{p.quote}”</span>
                        <br />
                        {p.preservedBecause}
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    Corrects implication only
                  </p>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-[11px] leading-snug text-muted-foreground">
                    {s.correctsImplicationOnly.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-2.5 py-2">
                  <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-destructive">
                    <ShieldAlert className="h-3 w-3" /> Explicit non-claims
                  </p>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-[11px] leading-snug text-muted-foreground">
                    {s.nonClaims.map((n) => (
                      <li key={n}>{n}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </HtcCard>
          ))}
        </div>
      </section>
    </div>
  );
}
