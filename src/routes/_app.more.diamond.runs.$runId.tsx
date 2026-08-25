// Diamond — run viewer. One run, four kinds of evidence:
// operator attestations, probe results, refusals, and the event provenance.
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Ban, AlertTriangle, Clock, Gem, Loader2, RefreshCw, ShieldCheck, Signature } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard } from "@/components/htc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listDiamondTargetRuns, loadDiamondRun, recordDiamondRemediationFix, retestDiamondFinding } from "@/modules/diamond";
import { LiveRunStream } from "@/components/diamond/LiveRunStream";
import { useDiamondRunStream } from "@/modules/diamond/hooks/useDiamondRunStream";

export const Route = createFileRoute("/_app/more/diamond/runs/$runId")({
  component: RunViewer,
  head: () => ({
    meta: [
      { title: "Diamond run · Attestations, probes, refusals, provenance · Atlas" },
      {
        name: "description",
        content:
          "Every Diamond run keeps its own evidence: who attested to the target, what each probe observed, what was refused, and the event trail behind it.",
      },
      { property: "og:title", content: "Diamond run viewer" },
      { property: "og:description", content: "Attestations, probe results, refusals and provenance for a single security run." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const outcomeTone = (o: string) =>
  o === "pass"
    ? "bg-primary/15 text-primary border-primary/30"
    : o === "fail"
      ? "bg-destructive/15 text-destructive border-destructive/30"
      : "bg-muted text-muted-foreground border-border/60";

const sevTone = (s: string) =>
  s === "critical" || s === "high"
    ? "bg-destructive/15 text-destructive border-destructive/30"
    : s === "medium"
      ? "bg-amber-500/15 text-amber-500 border-amber-500/30"
      : "bg-muted text-muted-foreground border-border/60";

const when = (v?: string | null) => (v ? new Date(v).toLocaleString() : "—");

function RunViewer() {
  const { runId } = Route.useParams();
  const qc = useQueryClient();
  const load = useServerFn(loadDiamondRun);
  const claimFix = useServerFn(recordDiamondRemediationFix);
  const retest = useServerFn(retestDiamondFinding);

  const detail = useQuery({
    queryKey: ["diamond_run", runId],
    queryFn: () => load({ data: { runId } }) as Promise<any>,
  });
  const refresh = () => void qc.invalidateQueries({ queryKey: ["diamond_run", runId] });

  const [evidence, setEvidence] = useState("");
  const [activeFinding, setActiveFinding] = useState("");
  const [origin, setOrigin] = useState("");

  // Live stream for this run: probe results, refusals, findings and progress.
  const stream = useDiamondRunStream({ runId, invalidate: [["diamond_run", runId]] });

  const listRuns = useServerFn(listDiamondTargetRuns);
  const targetId = detail.data?.target?.id as string | undefined;
  const siblings = useQuery({
    queryKey: ["diamond_target_runs", targetId],
    queryFn: () => listRuns({ data: { targetId: targetId! } }) as Promise<any[]>,
    enabled: Boolean(targetId),
  });

  const act = useMutation({
    mutationFn: async (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => refresh(),
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Diamond refused that action"),
  });

  const d = detail.data;
  const run = d?.run;
  const results: any[] = d?.results ?? [];
  const failures = results.filter((r) => r.outcome === "fail").length;

  return (
    <div className="pb-28">
      <PageHeader title="Diamond run" subtitle="Attestations · probes · refusals · provenance" back="/more/diamond" />

      <div className="space-y-4 px-4 pt-4">
        {detail.isLoading && (
          <p className="px-1 text-[12px] text-muted-foreground">
            <Loader2 className="inline h-3.5 w-3.5 animate-spin" /> Reading the run record…
          </p>
        )}
        {detail.error && <p className="px-1 text-[12px] text-destructive">{(detail.error as Error).message}</p>}

        {run && (
          <HtcCard variant="glass" className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-primary">
                  <Gem className="h-4 w-4" />
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em]">Run {String(run.id).slice(0, 8)}</p>
                </div>
                <h2 className="mt-1.5 text-lg font-semibold">{d.target?.label ?? "Target removed"}</h2>
                <p className="mt-1 text-[12px] leading-snug text-muted-foreground">{run.reason}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {(d.target?.include_hosts ?? []).join(", ") || "no hosts recorded"}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1.5">
                <Badge variant="outline" className={outcomeTone(run.status === "complete" ? "pass" : run.status)}>
                  {run.status}
                </Badge>
                <Button size="sm" variant="outline" className="rounded-lg" onClick={refresh}>
                  <RefreshCw className="h-4 w-4" /> Refresh
                </Button>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2 text-center">
              {[
                ["Probes", results.length],
                ["Did not hold", failures],
                ["Findings", (d.findings ?? []).length],
                ["Refusals", (d.refusals ?? []).length],
              ].map(([k, v]) => (
                <div key={String(k)} className="rounded-xl border border-border/60 bg-card/40 px-2 py-2">
                  <p className="text-base font-semibold">{String(v)}</p>
                  <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{String(k)}</p>
                </div>
              ))}
            </div>
            <div className="mt-3 space-y-1 text-[11px] text-muted-foreground">
              <p>
                Tier <span className="text-foreground">{run.tier}</span> · requests issued {run.requests_issued ?? 0}
              </p>
              <p>
                Started {when(run.started_at)} · finished {when(run.finished_at)}
              </p>
              {run.abort_reason && <p className="text-destructive">Aborted: {run.abort_reason}</p>}
            </div>
          </HtcCard>
        )}

        <LiveRunStream
          events={stream.events}
          progress={
            stream.progress ??
            (run
              ? {
                  status: run.status,
                  planned: run.probes_planned ?? null,
                  completed: run.probes_completed ?? results.length,
                  requests: run.requests_issued ?? null,
                }
              : null)
          }
          percent={
            stream.progress
              ? stream.percent
              : run?.probes_planned
                ? Math.min(100, Math.round(((run.probes_completed ?? results.length) / run.probes_planned) * 100))
                : run?.status === "complete"
                  ? 100
                  : 0
          }
          live={stream.live}
          title="Live progress"
          emptyHint="This run has already settled; its recorded evidence is below. New probe outcomes would appear here as they land."
        />

        {/* Compare with another run --------------------------------------- */}
        {(siblings.data ?? []).filter((r: any) => r.id !== runId).length > 0 && (
          <section className="space-y-2">
            <h3 className="px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Compare with another run
            </h3>
            <HtcCard variant="glass" className="p-3">
              <ul className="space-y-1.5">
                {(siblings.data ?? [])
                  .filter((r: any) => r.id !== runId)
                  .slice(0, 8)
                  .map((r: any) => (
                    <li key={r.id} className="flex items-center justify-between gap-2">
                      <span className="min-w-0 truncate text-[12px] text-muted-foreground">
                        {when(r.started_at)} · {r.status}
                      </span>
                      <Button asChild size="sm" variant="outline" className="shrink-0 rounded-lg">
                        <Link
                          to="/more/diamond/diff/$baselineRunId/$retestRunId"
                          params={{ baselineRunId: r.id, retestRunId: runId }}
                        >
                          Diff
                        </Link>
                      </Button>
                    </li>
                  ))}
              </ul>
            </HtcCard>
          </section>
        )}

        {/* Attestations --------------------------------------------------- */}
        <section className="space-y-2">
          <h3 className="px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Operator attestations
          </h3>
          {(d?.attestations ?? []).length === 0 && (
            <p className="px-1 text-[12px] text-muted-foreground">
              No attestation is recorded for this target — that absence is itself a fact, not a pass.
            </p>
          )}
          {(d?.attestations ?? []).map((a: any) => (
            <HtcCard key={a.id} variant="glass" className="p-3">
              <div className="flex items-center gap-1.5">
                <Signature className="h-3.5 w-3.5 text-primary" />
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  {String(a.basis).replace(/_/g, " ")}
                </p>
                {a.revoked_at ? (
                  <Badge variant="outline" className="ml-auto bg-destructive/15 text-destructive border-destructive/30">
                    revoked
                  </Badge>
                ) : Date.parse(a.expires_at) > Date.now() ? (
                  <Badge variant="outline" className="ml-auto bg-primary/15 text-primary border-primary/30">
                    valid
                  </Badge>
                ) : (
                  <Badge variant="outline" className="ml-auto">
                    expired
                  </Badge>
                )}
              </div>
              <p className="mt-1 text-[12px] leading-snug">{a.statement}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                attested {when(a.attested_at)} · expires {when(a.expires_at)}
              </p>
            </HtcCard>
          ))}
        </section>

        {/* Probe results -------------------------------------------------- */}
        <section className="space-y-2">
          <h3 className="px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Probe results</h3>
          {results.length === 0 && <p className="px-1 text-[12px] text-muted-foreground">No probe issued a request.</p>}
          {results.map((r) => (
            <HtcCard key={`${r.probe_id}-${r.id ?? r.created_at}`} variant="glass" className="p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium">{r.probe_id}</p>
                  <p className="text-[11px] leading-snug text-muted-foreground">{r.observation}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <Badge variant="outline" className={outcomeTone(r.outcome)}>
                    {r.outcome}
                  </Badge>
                  <span className="text-[10px] text-muted-foreground">
                    {r.status_code ?? (r.absence_kind ? `absent · ${r.absence_kind}` : "—")}
                  </span>
                </div>
              </div>
              <p className="mt-1 text-[10.5px] text-muted-foreground">
                {r.method} · {r.duration_ms ?? 0} ms
              </p>
            </HtcCard>
          ))}
        </section>

        {/* Findings + remediation → verification -------------------------- */}
        <section className="space-y-2">
          <h3 className="px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Findings · remediation to verification
          </h3>
          {(d?.findings ?? []).length === 0 && (
            <p className="px-1 text-[12px] text-muted-foreground">This run raised no findings.</p>
          )}
          {(d?.findings ?? []).map((f: any) => {
            const task = (d?.tasks ?? []).find((t: any) => t.finding_id === f.id);
            const mine = activeFinding === f.id;
            return (
              <HtcCard key={f.id} variant="glass" className="space-y-2 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium">{f.title}</p>
                    <p className="text-[11px] leading-snug text-muted-foreground">{f.observation}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <Badge variant="outline" className={sevTone(f.severity)}>
                      {f.severity}
                    </Badge>
                    <span className="text-[10px] text-muted-foreground">{String(f.standing).replace(/_/g, " ")}</span>
                    <span className="text-[10px] text-muted-foreground">conf {Number(f.confidence).toFixed(2)}</span>
                  </div>
                </div>
                <p className="text-[11px] leading-snug text-primary/90">Fix: {f.remediation}</p>
                {task && (
                  <p className="text-[11px] text-muted-foreground">
                    Remediation task “{task.title}” · {task.status}
                    {task.notes ? ` · ${task.notes}` : ""}
                  </p>
                )}
                <div className="space-y-1.5 rounded-xl border border-border/60 bg-card/40 p-2.5">
                  <Input
                    placeholder="Evidence of the fix — what changed, and where"
                    value={mine ? evidence : ""}
                    onChange={(e) => {
                      setActiveFinding(f.id);
                      setEvidence(e.target.value);
                    }}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full rounded-lg text-[11px]"
                    disabled={!mine || evidence.trim().length < 12}
                    onClick={() =>
                      act.mutate(async () => {
                        await claimFix({ data: { findingId: f.id, evidence } });
                        setEvidence("");
                        toast.success("Claimed fix recorded. It is not verified until a retest passes.");
                      })
                    }
                  >
                    Record claimed fix
                  </Button>
                  <Input placeholder="https://origin-to-retest" value={origin} onChange={(e) => setOrigin(e.target.value)} />
                  <Button
                    size="sm"
                    className="w-full rounded-lg text-[11px]"
                    disabled={!origin}
                    onClick={() =>
                      act.mutate(async () => {
                        const out: any = await retest({ data: { findingId: f.id, origin } });
                        toast.success(
                          out.transitioned
                            ? `Retest recorded — standing is now ${String(out.standing).replace(/_/g, " ")}.`
                            : `No transition: ${out.reason}`,
                        );
                      })
                    }
                  >
                    <ShieldCheck className="h-4 w-4" /> Retest and verify
                  </Button>
                  <p className="text-[10.5px] leading-snug text-muted-foreground">
                    Verification is a recorded observation: a still-failing probe returns the finding to confirmed, and only a
                    passing retest reaches verified fixed.
                  </p>
                </div>
              </HtcCard>
            );
          })}
        </section>

        {/* Refusals ------------------------------------------------------- */}
        <section className="space-y-2">
          <h3 className="px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Refusals during this run
          </h3>
          {(d?.refusals ?? []).length === 0 && (
            <p className="px-1 text-[12px] text-muted-foreground">Nothing was refused during this run.</p>
          )}
          {(d?.refusals ?? []).map((r: any) => (
            <HtcCard key={r.id} variant="glass" className="p-3">
              <div className="flex items-center gap-1.5">
                {r.constrained === "operator" ? (
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                ) : (
                  <Ban className="h-3.5 w-3.5 text-destructive" />
                )}
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  {r.intent} · {r.tier} · constrained: {r.constrained}
                </p>
              </div>
              <p className="mt-1 text-[12px] leading-snug">{r.reason}</p>
              <ul className="mt-1 space-y-0.5">
                {(r.refusals ?? []).map((x: string, i: number) => (
                  <li key={i} className="text-[11px] leading-snug text-muted-foreground">
                    · {x}
                  </li>
                ))}
              </ul>
            </HtcCard>
          ))}
        </section>

        {/* Provenance ----------------------------------------------------- */}
        <section className="space-y-2">
          <h3 className="px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Provenance</h3>
          {(d?.events ?? []).length === 0 && (
            <p className="px-1 text-[12px] text-muted-foreground">No events are recorded against this run.</p>
          )}
          <HtcCard variant="glass" className="divide-y divide-border/50 p-0">
            {(d?.events ?? []).map((e: any, i: number) => (
              <div key={i} className="flex items-start gap-2 p-2.5">
                <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                <div className="min-w-0">
                  <p className="truncate text-[12px] font-medium">{e.name}</p>
                  <p className="text-[10.5px] text-muted-foreground">{when(e.occurred_at)}</p>
                </div>
              </div>
            ))}
          </HtcCard>
          <p className="px-1 text-[11px] text-muted-foreground">
            <Link to="/more/diamond/report" className="text-primary underline-offset-2 hover:underline">
              Export a printable pre-publication report
            </Link>{" "}
            to carry this evidence outside Atlas.
          </p>
        </section>
      </div>
    </div>
  );
}
