// Epistemic Maturity Console — the Fruit Maturity Principle made visible.
//
// The middleware appears first on its own board: it is not exempt for being
// foundational. Everything below it is history, read exactly as it was scored.
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageHeader } from "@/components/PageHeader";
import { SectionHeader, HtcCard } from "@/components/htc";
import { MaturityPanel } from "@/components/epistemic/MaturityPanel";
import { Loader2, Sprout } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  MIDDLEWARE_SELF_ENTRY_FRAMEWORK,
  scoreDoctrineCandidate,
  type PropositionRecord,
} from "@/modules/epistemic-middleware";
import { listPropositionScoreHistory } from "@/lib/epistemic-middleware.functions";

export const Route = createFileRoute("/_app/more/epistemic-maturity")({
  component: EpistemicMaturityConsole,
  head: () => ({
    meta: [
      { title: "Epistemic Maturity — Atlas Hub" },
      {
        name: "description",
        content:
          "Fruit Maturity Principle status for Atlas propositions: band, predictions, failure modes, revisions, confidence and last review.",
      },
      { property: "og:title", content: "Epistemic Maturity — Atlas Hub" },
      {
        property: "og:description",
        content:
          "Structural completion is not experiential maturity. Track green, forming, ripening and seasoned bands across scored propositions.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

/** The middleware's own honest standing. Counts are not flattered. */
const SELF_RECORD: PropositionRecord = {
  id: MIDDLEWARE_SELF_ENTRY_FRAMEWORK,
  claim:
    "The epistemic middleware correctly governs how an observation becomes evidence, and evidence becomes doctrine.",
  completedStages: ["observation", "capture", "evidence_collection"],
  predictionsMade: 0,
  predictionsSucceeded: 0,
  predictionsFailed: 0,
  revisions: 0,
  failureModesDiscovered: 0,
};

function EpistemicMaturityConsole() {
  const fetchHistory = useServerFn(listPropositionScoreHistory);
  const [selected, setSelected] = useState<string | null>(null);

  const selfScore = useMemo(() => scoreDoctrineCandidate(SELF_RECORD), []);

  const { data, isLoading, error } = useQuery({
    queryKey: ["proposition-score-history", 25],
    queryFn: () => fetchHistory({ data: { limit: 25 } }),
  });

  const entries = data?.entries ?? [];
  const active = entries.find((e) => e.id === selected) ?? entries[0] ?? null;

  return (
    <div className="pb-24">
      <PageHeader
        title="Epistemic Maturity"
        subtitle="Architecture is the vessel. Evidence is the juice."
      />

      <div className="px-4 pt-4 space-y-6">
        <section>
          <SectionHeader
            eyebrow="Self-entry"
            title="The middleware on its own board"
            live
          />
          <MaturityPanel
            title="Epistemic middleware"
            subtitle={SELF_RECORD.claim}
            assessment={selfScore.maturity}
            predictionsMade={SELF_RECORD.predictionsMade ?? 0}
            confidence={selfScore.confidence}
            structurallyComplete={selfScore.pipeline.mayEnterDoctrine}
          />
        </section>

        <section>
          <SectionHeader
            eyebrow="Scored propositions"
            title="Recent scoring history"
            right={
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {entries.length} recorded
              </span>
            }
          />

          {isLoading ? (
            <HtcCard variant="quiet" className="p-6 flex items-center justify-center gap-2 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className="text-sm">Loading history…</span>
            </HtcCard>
          ) : error ? (
            <HtcCard variant="quiet" className="p-5">
              <p className="text-sm text-destructive">
                {error instanceof Error ? error.message : "Could not load scoring history."}
              </p>
            </HtcCard>
          ) : entries.length === 0 ? (
            <HtcCard variant="quiet" className="p-6 text-center">
              <Sprout className="h-5 w-5 mx-auto text-muted-foreground" />
              <p className="mt-2 text-sm font-medium">Nothing has been scored yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Every proposition starts green. The juice comes from seasons.
              </p>
            </HtcCard>
          ) : (
            <div className="space-y-3">
              <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
                {entries.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => setSelected(e.id)}
                    className={cn(
                      "shrink-0 rounded-xl border px-3 py-2 text-left transition-colors",
                      active?.id === e.id
                        ? "border-primary/40 bg-primary/10"
                        : "border-border bg-background/40 hover:bg-accent",
                    )}
                  >
                    <p className="text-[11px] font-semibold truncate max-w-[10rem]">
                      {e.propositionId}
                    </p>
                    <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                      {e.maturity.band} · {e.verdict.replace(/_/g, " ")}
                    </p>
                  </button>
                ))}
              </div>

              {active ? (
                <MaturityPanel
                  title={active.propositionId}
                  subtitle={active.claim}
                  assessment={active.score.maturity}
                  confidence={active.confidence}
                  structurallyComplete={active.mayEnterDoctrine}
                />
              ) : null}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
