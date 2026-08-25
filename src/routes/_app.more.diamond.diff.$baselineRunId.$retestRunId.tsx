// Diamond — run-to-run diff. What changed between a baseline run and the
// retest that claims to have fixed it. Absence of a retest is reported as
// unknown, never as fixed.
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard } from "@/components/htc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { loadDiamondRunDiff } from "@/modules/diamond";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/more/diamond/diff/$baselineRunId/$retestRunId")({
  component: RunDiffView,
  head: () => ({
    meta: [
      { title: "Diamond run diff · What changed between two runs · Atlas" },
      {
        name: "description",
        content:
          "Compare a remediation retest against the run that first observed the finding: fixed, regressed, still failing, and probes that were never repeated.",
      },
      { property: "og:title", content: "Diamond run diff" },
      { property: "og:description", content: "Probe-by-probe comparison between a baseline security run and its verification retest." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const changeTone = (c: string) =>
  c === "fixed"
    ? "bg-primary/15 text-primary border-primary/30"
    : c === "regressed" || c === "still_failing"
      ? "bg-destructive/15 text-destructive border-destructive/30"
      : c === "not_retested" || c === "refused_now" || c === "inconclusive_now"
        ? "bg-amber-500/15 text-amber-500 border-amber-500/30"
        : "bg-muted text-muted-foreground border-border/60";

const when = (v?: string | null) => (v ? new Date(v).toLocaleString() : "—");

function RunDiffView() {
  const { baselineRunId, retestRunId } = Route.useParams();
  const load = useServerFn(loadDiamondRunDiff);
  const diff = useQuery({
    queryKey: ["diamond_run_diff", baselineRunId, retestRunId],
    queryFn: () => load({ data: { baselineRunId, retestRunId } }) as Promise<any>,
  });

  if (diff.isPending) {
    return (
      <div className="px-4 py-8 text-center">
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-primary" />
        <p className="mt-3 text-sm text-muted-foreground">Comparing the two runs…</p>
      </div>
    );
  }
  if (diff.isError) {
    return (
      <div className="px-4 py-8">
        <HtcCard variant="glass" className="mx-auto max-w-md p-5 text-center">
          <AlertTriangle className="mx-auto h-5 w-5 text-destructive" />
          <p className="mt-3 text-sm font-semibold">The comparison could not be read</p>
          <p className="mt-1 text-[12px] text-muted-foreground">{(diff.error as Error).message}</p>
        </HtcCard>
      </div>
    );
  }

  const d = diff.data;
  const s = d.summary;
  const stats: { label: string; value: number; tone?: string }[] = [
    { label: "Fixed", value: s.fixed, tone: "text-primary" },
    { label: "Regressed", value: s.regressed, tone: "text-destructive" },
    { label: "Still failing", value: s.stillFailing, tone: "text-destructive" },
    { label: "Not retested", value: s.notRetested, tone: "text-amber-500" },
    { label: "Newly observed", value: s.newlyObserved },
    { label: "Unresolved findings", value: s.unresolvedAfter },
  ];

  return (
    <div className="space-y-4 px-4 pb-24 pt-4">
      <PageHeader title="Run diff" subtitle={d.verdict} back="/more/diamond" />

      {!d.sameTarget ? (
        <HtcCard variant="glass" className="border-amber-500/30 p-3">
          <p className="text-[12px] text-amber-500">
            These runs belong to different targets, so probe outcomes are not directly comparable. The comparison is shown, labelled.
          </p>
        </HtcCard>
      ) : null}

      <HtcCard variant="glass" className="p-4">
        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <Link to="/more/diamond/runs/$runId" params={{ runId: baselineRunId }} className="text-primary underline-offset-2 hover:underline">
            Baseline · {when(d.baseline.started_at)}
          </Link>
          <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
          <Link to="/more/diamond/runs/$runId" params={{ runId: retestRunId }} className="text-primary underline-offset-2 hover:underline">
            Retest · {when(d.retest.started_at)}
          </Link>
          {d.target ? <Badge variant="outline" className="text-[10px]">{d.target.label}</Badge> : null}
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {stats.map((st) => (
            <div key={st.label} className="rounded-lg border border-border/50 bg-card/40 p-2.5">
              <p className={cn("text-lg font-semibold leading-none", st.tone)}>{st.value}</p>
              <p className="mt-1 text-[10px] uppercase tracking-wide text-muted-foreground">{st.label}</p>
            </div>
          ))}
        </div>
      </HtcCard>

      <HtcCard variant="glass" className="p-4">
        <h3 className="text-sm font-semibold">Probe by probe</h3>
        <ul className="mt-2 space-y-2">
          {d.probes.map((p: any) => (
            <li key={p.probeId} className="rounded-lg border border-border/50 bg-card/40 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[12px] font-medium">{p.probeId}</span>
                <Badge variant="outline" className={cn("text-[10px]", changeTone(p.change))}>
                  {p.change.replace(/_/g, " ")}
                </Badge>
                <span className="text-[11px] text-muted-foreground">
                  {p.before ?? "—"} → {p.after ?? "—"}
                  {p.statusBefore || p.statusAfter ? ` · HTTP ${p.statusBefore ?? "—"} → ${p.statusAfter ?? "—"}` : ""}
                </span>
              </div>
              <p className="mt-1 text-[12px] leading-snug text-muted-foreground">{p.narrative}</p>
              {p.observationAfter && p.observationAfter !== p.observationBefore ? (
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground/80">Retest observed: {p.observationAfter}</p>
              ) : null}
            </li>
          ))}
        </ul>
      </HtcCard>

      {d.findings.length > 0 ? (
        <HtcCard variant="glass" className="p-4">
          <h3 className="text-sm font-semibold">Findings</h3>
          <ul className="mt-2 space-y-2">
            {d.findings.map((f: any) => (
              <li key={f.probeId} className="rounded-lg border border-border/50 bg-card/40 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[12px] font-medium">{f.title ?? f.probeId}</span>
                  <Badge variant="outline" className={cn("text-[10px]", f.resolved ? changeTone("fixed") : changeTone("still_failing"))}>
                    {f.resolved ? "resolved" : "open"}
                  </Badge>
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  standing {f.standingBefore ?? "—"} → {f.standingAfter ?? "not re-raised"} · severity {f.severityBefore ?? "—"} →{" "}
                  {f.severityAfter ?? "—"}
                </p>
              </li>
            ))}
          </ul>
        </HtcCard>
      ) : null}

      <Button asChild variant="outline" size="sm" className="rounded-lg">
        <Link to="/more/diamond">Back to the console</Link>
      </Button>
    </div>
  );
}
