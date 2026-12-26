// Atlas — sibling comparison report. The five questions the siblings exist
// to answer. Source of truth: src/atlas/comparison.ts + COMPARISON.md.
import { pageHead } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CheckCircle2, GitBranch, XCircle, Sparkles, Hourglass } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard, MetricCard, SectionHeader } from "@/components/htc";
import { COMPARISON_FINDINGS, FINDING_KIND_LABEL, getHub } from "@/atlas";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/more/hubs/comparison")({
  head: () => pageHead("Hub comparison", "Side-by-side comparison report of the hubs registered in Atlas."),
  component: ComparisonReport,
});

type Kind = keyof typeof FINDING_KIND_LABEL;

const KINDS: { kind: Kind; icon: React.ComponentType<{ className?: string }>; tone: string }[] = [
  { kind: "survived", icon: CheckCircle2, tone: "text-emerald-400 bg-emerald-500/10 border-emerald-500/25" },
  { kind: "forked", icon: GitBranch, tone: "text-fuchsia-400 bg-fuchsia-500/10 border-fuchsia-500/25" },
  { kind: "failed", icon: XCircle, tone: "text-red-400 bg-red-500/10 border-red-500/25" },
  { kind: "new-abstraction", icon: Sparkles, tone: "text-sky-400 bg-sky-500/10 border-sky-500/25" },
  { kind: "incubating", icon: Hourglass, tone: "text-amber-400 bg-amber-500/10 border-amber-500/25" },
];

function ComparisonReport() {
  const [active, setActive] = useState<Kind | "all">("all");
  const shown = active === "all" ? COMPARISON_FINDINGS : COMPARISON_FINDINGS.filter((f) => f.kind === active);
  const count = (k: Kind) => COMPARISON_FINDINGS.filter((f) => f.kind === k).length;

  return (
    <div className="pb-8">
      <PageHeader
        title="Comparison report"
        subtitle="Three industries · one substrate · what actually held"
        back="/more/hubs"
      />

      <div className="px-4 pt-4 space-y-6">
        <div className="grid grid-cols-3 gap-2.5">
          <MetricCard label="Survived" value={count("survived")} tone="success" />
          <MetricCard label="Failed" value={count("failed")} tone="warning" />
          <MetricCard label="New abstractions" value={count("new-abstraction")} tone="info" />
        </div>

        <HtcCard variant="glass" className="p-4">
          <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Standing conclusion
          </p>
          <p className="text-[13px] leading-snug mt-1.5">
            The substrate held. The <span className="font-semibold">naming</span> did not. Every
            failure below is a case where HTC named a role or a projection as if it were an
            identity. The eight ratified primitives were not contradicted; five things built on
            top of them were.
          </p>
        </HtcCard>

        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
          <button
            onClick={() => setActive("all")}
            className={cn(
              "shrink-0 text-[10.5px] font-semibold rounded-lg px-2.5 py-1.5 border transition",
              active === "all" ? "border-primary/40 bg-primary/10 text-primary" : "border-border/60 text-muted-foreground",
            )}
          >
            All {COMPARISON_FINDINGS.length}
          </button>
          {KINDS.map(({ kind }) => (
            <button
              key={kind}
              onClick={() => setActive(kind)}
              className={cn(
                "shrink-0 text-[10.5px] font-semibold rounded-lg px-2.5 py-1.5 border transition",
                active === kind ? "border-primary/40 bg-primary/10 text-primary" : "border-border/60 text-muted-foreground",
              )}
            >
              {FINDING_KIND_LABEL[kind]} {count(kind)}
            </button>
          ))}
        </div>

        {KINDS.filter((k) => active === "all" || k.kind === active).map(({ kind, icon: Icon, tone }) => {
          const rows = shown.filter((f) => f.kind === kind);
          if (rows.length === 0) return null;
          return (
            <section key={kind}>
              <SectionHeader eyebrow="Finding" title={FINDING_KIND_LABEL[kind]} />
              <div className="space-y-2">
                {rows.map((f) => (
                  <HtcCard key={f.subject} variant="quiet" className="p-3.5">
                    <div className="flex items-start gap-2.5">
                      <span className={cn("grid place-items-center h-8 w-8 rounded-xl border shrink-0", tone)}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold leading-tight">{f.subject}</p>
                        <p className="text-[11.5px] text-muted-foreground mt-1 leading-snug">{f.detail}</p>
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {f.evidence.map((e) => (
                            <span key={e} className="text-[9.5px] uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-muted/50 border border-border/60 text-muted-foreground">
                              {getHub(e)?.shortName ?? e}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </HtcCard>
                ))}
              </div>
            </section>
          );
        })}

        <HtcCard variant="glass" className="p-4">
          <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Next pressure</p>
          <p className="text-[12.5px] leading-snug mt-1.5">
            A fourth industry with no physical place at all — software operations or education —
            to test whether <span className="font-semibold">Place</span> is genuinely substrate or
            merely present in every industry examined so far.
          </p>
        </HtcCard>
      </div>
    </div>
  );
}
