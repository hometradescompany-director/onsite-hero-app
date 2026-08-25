// Diamond — governed security validation console.
// Mission Control language: one hero state, floating intelligence cards.
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  Ban,
  Gem,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Signature,
  Siren,
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { LiveRunStream } from "@/components/diamond/LiveRunStream";
import { useDiamondRunStream } from "@/modules/diamond/hooks/useDiamondRunStream";
import { HtcCard } from "@/components/htc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  abortDiamond,
  attestDiamondOwnership,
  listDiamondState,
  openDiamondRemediation,
  registerDiamondTarget,
  retestDiamondFinding,
  runDiamondAssessment,
  setDiamondEmergencyStop,
  MAX_PERMITTED_TIER,
  PROBES,
} from "@/modules/diamond";

export const Route = createFileRoute("/_app/more/diamond/")({
  component: DiamondConsole,
  head: () => ({
    meta: [
      { title: "Diamond · Governed Security Validation · Atlas" },
      {
        name: "description",
        content:
          "Diamond is Atlas's security specialisation of the Threshold Guardian: authorised targets, attested ownership, passive-by-default probes, and a recorded refusal for every blocked action.",
      },
      { property: "og:title", content: "Diamond · Governed Security Validation" },
      {
        property: "og:description",
        content: "Mutual constraint: neither the operator nor the agent may leave the authorised security boundary.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const sevTone = (s: string) =>
  s === "critical" || s === "high"
    ? "bg-destructive/15 text-destructive border-destructive/30"
    : s === "medium"
      ? "bg-amber-500/15 text-amber-500 border-amber-500/30"
      : "bg-muted text-muted-foreground border-border/60";

function DiamondConsole() {
  const qc = useQueryClient();
  const load = useServerFn(listDiamondState);
  const register = useServerFn(registerDiamondTarget);
  const attest = useServerFn(attestDiamondOwnership);
  const run = useServerFn(runDiamondAssessment);
  const stop = useServerFn(setDiamondEmergencyStop);
  const abort = useServerFn(abortDiamond);
  const remediate = useServerFn(openDiamondRemediation);
  const retest = useServerFn(retestDiamondFinding);

  const state = useQuery({ queryKey: ["diamond_state"], queryFn: () => load() as Promise<any> });
  const refresh = () => void qc.invalidateQueries({ queryKey: ["diamond_state"] });

  const [label, setLabel] = useState("");
  const [hosts, setHosts] = useState("");
  const [statement, setStatement] = useState("");
  const [origin, setOrigin] = useState("");
  const [reason, setReason] = useState("");
  const [selected, setSelected] = useState<string>("");

  const act = useMutation({
    mutationFn: async (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => refresh(),
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Diamond refused that action"),
  });

  const d = state.data;
  const targets: any[] = d?.targets ?? [];
  const findings: any[] = d?.findings ?? [];
  const refusals: any[] = d?.refusals ?? [];
  const runs: any[] = d?.runs ?? [];
  const emergency = Boolean(d?.emergency_stop);

  // Console-wide activity: any run's probes, refusals and status transitions.
  const stream = useDiamondRunStream({ invalidate: [["diamond_state"]] });

  return (
    <div className="pb-28">
      <PageHeader title="Diamond" subtitle="Governed security validation · mutual constraint" back="/more" />

      <div className="px-4 pt-4 space-y-4">
        {/* Hero state ------------------------------------------------------ */}
        <HtcCard variant="glass" className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-primary">
                <Gem className="h-4 w-4" />
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em]">Security specialisation of the Threshold Guardian</p>
              </div>
              <h2 className="mt-1.5 text-lg font-semibold">
                {emergency ? "Emergency stop engaged" : "Passive posture · read-only"}
              </h2>
              <p className="mt-1 text-[12px] leading-snug text-muted-foreground">
                Diamond defaults to passive, reversible checks on attested targets only. Its ceiling is{" "}
                <span className="text-foreground font-medium">{MAX_PERMITTED_TIER}</span> — active exploitation and
                destructive action are refused at any approval level.
              </p>
            </div>
            <div className="flex flex-col gap-1.5 shrink-0">
              <Button
                size="sm"
                variant={emergency ? "outline" : "destructive"}
                className="rounded-lg"
                onClick={() =>
                  act.mutate(() =>
                    emergency
                      ? (stop({ data: { on: false, note: "Released by operator" } }) as Promise<unknown>)
                      : (abort({ data: { note: "Operator kill control" } }) as Promise<unknown>),
                  )
                }
              >
                {emergency ? <ShieldCheck className="h-4 w-4" /> : <Siren className="h-4 w-4" />}
                {emergency ? "Release stop" : "Abort all"}
              </Button>
              <Button size="sm" variant="outline" className="rounded-lg" onClick={refresh}>
                <RefreshCw className="h-4 w-4" /> Refresh
              </Button>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2 text-center">
            {[
              ["Targets", targets.length],
              ["Runs", runs.length],
              ["Findings", findings.length],
              ["Refusals", refusals.length],
            ].map(([k, v]) => (
              <div key={String(k)} className="rounded-xl border border-border/60 bg-card/40 px-2 py-2">
                <p className="text-base font-semibold">{String(v)}</p>
                <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{String(k)}</p>
              </div>
            ))}
          </div>
        </HtcCard>

        {state.isLoading && (
          <p className="px-1 text-[12px] text-muted-foreground">
            <Loader2 className="inline h-3.5 w-3.5 animate-spin" /> Reading Diamond state…
          </p>
        )}
        {state.error && (
          <p className="px-1 text-[12px] text-destructive">{(state.error as Error).message}</p>
        )}

        <LiveRunStream
          events={stream.events}
          progress={stream.progress}
          percent={stream.percent}
          live={stream.live}
          title="Live activity"
          emptyHint="Diamond is quiet. Start a run and each probe outcome, refusal and status change appears here as it happens."
        />

        {/* Register a target ---------------------------------------------- */}
        <HtcCard variant="glass" className="p-4 space-y-2.5">
          <div className="flex items-center gap-1.5 text-primary">
            <Plus className="h-4 w-4" />
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em]">Authorised target</h3>
          </div>
          <Input placeholder="Label — e.g. Atlas preview surface" value={label} onChange={(e) => setLabel(e.target.value)} />
          <Input placeholder="In-scope hosts, comma separated" value={hosts} onChange={(e) => setHosts(e.target.value)} />
          <Button
            size="sm"
            className="w-full rounded-lg"
            disabled={!label || !hosts}
            onClick={() =>
              act.mutate(async () => {
                await register({ data: { label, includeHosts: hosts } });
                setLabel("");
                setHosts("");
                toast.success("Target registered — it cannot be tested until you attest to it.");
              })
            }
          >
            Register target
          </Button>
          <p className="text-[11px] leading-snug text-muted-foreground">
            Unbounded scopes (<code>*</code>, a whole public suffix) are refused at declaration time. A target Diamond
            discovers itself is never registered automatically — discovery is not authorisation.
          </p>
        </HtcCard>

        {/* Targets + attestation ------------------------------------------ */}
        <section className="space-y-2">
          <h3 className="px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Targets &amp; attestations
          </h3>
          {targets.length === 0 && <p className="px-1 text-[12px] text-muted-foreground">No targets registered.</p>}
          {targets.map((t) => (
            <HtcCard key={t.id} variant="glass" className="p-3 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium">{t.label}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{(t.include_hosts ?? []).join(", ")}</p>
                </div>
                <Badge
                  variant="outline"
                  className={
                    t.attestation_valid
                      ? "bg-primary/15 text-primary border-primary/30"
                      : "bg-destructive/15 text-destructive border-destructive/30"
                  }
                >
                  {t.attestation_valid ? "attested" : "not attested"}
                </Badge>
              </div>
              {!t.attestation_valid && (
                <div className="space-y-2">
                  <Input
                    placeholder="Attestation statement — how your right to test is grounded"
                    value={selected === t.id ? statement : ""}
                    onChange={(e) => {
                      setSelected(t.id);
                      setStatement(e.target.value);
                    }}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full rounded-lg"
                    disabled={selected !== t.id || statement.trim().length < 12}
                    onClick={() =>
                      act.mutate(async () => {
                        await attest({ data: { targetId: t.id, basis: "self_owned", statement, days: 30 } });
                        setStatement("");
                        toast.success("Attestation recorded — it expires, and it is not transferable.");
                      })
                    }
                  >
                    <Signature className="h-4 w-4" /> Attest self-owned
                  </Button>
                </div>
              )}
              {t.attestation_valid && (
                <div className="space-y-2 rounded-xl border border-border/60 bg-card/40 p-2.5">
                  <Input placeholder="https://origin-to-test" value={origin} onChange={(e) => setOrigin(e.target.value)} />
                  <Input placeholder="Reason for this run" value={reason} onChange={(e) => setReason(e.target.value)} />
                  <Button
                    size="sm"
                    className="w-full rounded-lg"
                    disabled={emergency || !origin || reason.trim().length < 8}
                    onClick={() =>
                      act.mutate(async () => {
                        const out: any = await run({ data: { targetId: t.id, origin, reason } });
                        toast.success(
                          `Run complete — ${out.results.length} probes, ${out.findings.length} findings, ${out.refusals.length} refusals.`,
                        );
                      })
                    }
                  >
                    <Play className="h-4 w-4" /> Run passive assessment
                  </Button>
                  <p className="text-[10.5px] leading-snug text-muted-foreground">
                    {PROBES.length} passive probes · single GET each · bodies never read · rate, concurrency, request and
                    time envelopes enforced.
                  </p>
                </div>
              )}
            </HtcCard>
          ))}
        </section>

        {/* Runs ------------------------------------------------------------ */}
        <section className="space-y-2">
          <h3 className="px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Runs</h3>
          {runs.length === 0 && <p className="px-1 text-[12px] text-muted-foreground">No run has been recorded.</p>}
          {runs.slice(0, 10).map((r) => (
            <Link key={r.id} to="/more/diamond/runs/$runId" params={{ runId: r.id }} className="block">
              <HtcCard variant="glass" className="p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-medium">
                      {targets.find((t) => t.id === r.target_id)?.label ?? "target removed"}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">{r.reason}</p>
                  </div>
                  <Badge variant="outline">{r.status}</Badge>
                </div>
                <p className="mt-1 text-[10.5px] text-muted-foreground">
                  {new Date(r.started_at).toLocaleString()} · {r.requests_issued ?? 0} requests · open the run for
                  attestations, probe results, refusals and provenance
                </p>
              </HtcCard>
            </Link>
          ))}
        </section>

        {/* Findings -------------------------------------------------------- */}
        <section className="space-y-2">
          <h3 className="px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Findings</h3>
          {findings.length === 0 && <p className="px-1 text-[12px] text-muted-foreground">No findings recorded.</p>}
          {findings.map((f) => (
            <HtcCard key={f.id} variant="glass" className="p-3 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium">{f.title}</p>
                  <p className="text-[11px] leading-snug text-muted-foreground">{f.observation}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <Badge variant="outline" className={sevTone(f.severity)}>{f.severity}</Badge>
                  <span className="text-[10px] text-muted-foreground">{f.standing.replace(/_/g, " ")}</span>
                  <span className="text-[10px] text-muted-foreground">conf {Number(f.confidence).toFixed(2)}</span>
                </div>
              </div>
              <p className="text-[11px] leading-snug text-primary/90">Fix: {f.remediation}</p>
              <div className="flex gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-lg text-[11px]"
                  onClick={() => act.mutate(() => remediate({ data: { findingId: f.id, title: f.title } }) as Promise<unknown>)}
                >
                  Open remediation
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-lg text-[11px]"
                  disabled={emergency || !origin}
                  onClick={() =>
                    act.mutate(async () => {
                      const out: any = await retest({ data: { findingId: f.id, origin } });
                      toast.success(`Retest recorded — standing is now ${String(out.standing).replace(/_/g, " ")}.`);
                    })
                  }
                >
                  Safe retest
                </Button>
              </div>
            </HtcCard>
          ))}
        </section>

        {/* Refusals -------------------------------------------------------- */}
        <section className="space-y-2">
          <h3 className="px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Refused actions (security events)
          </h3>
          {refusals.length === 0 && (
            <p className="px-1 text-[12px] text-muted-foreground">
              Nothing has been blocked yet. Blocked actions are recorded here, never discarded.
            </p>
          )}
          {refusals.map((r) => (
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
      </div>
    </div>
  );
}
