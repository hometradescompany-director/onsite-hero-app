// Diamond — operator console.
// Approvals, consequence-tier transitions, and the kill switch that aborts
// every running probe immediately. Mutual constraint applies here too: the
// console cannot mint an approval the build refuses.
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Ban, Gem, Loader2, RefreshCw, ShieldCheck, Siren } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard } from "@/components/htc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DEFAULT_ENVELOPE,
  MAX_PERMITTED_TIER,
  REQUIRED_CONFIRMATION_PHRASE,
  TIER_ORDER,
  abortDiamond,
  approvalRequirement,
  approvalStanding,
  grantDiamondTierApproval,
  grantableTiers,
  listDiamondApprovals,
  listDiamondState,
  loadDiamondPermissionMatrix,
  revokeDiamondTierApproval,
  setDiamondEmergencyStop,
} from "@/modules/diamond";

export const Route = createFileRoute("/_app/more/diamond/operator")({
  component: OperatorConsole,
  head: () => ({
    meta: [
      { title: "Diamond operator console · Approvals and kill switch · Atlas" },
      {
        name: "description",
        content:
          "Record time-limited approvals for higher-consequence security tests, see which consequence tiers this build permits, and abort every running probe with one control.",
      },
      { property: "og:title", content: "Diamond operator console" },
      {
        property: "og:description",
        content: "Approvals, tier transitions and an emergency kill switch that aborts running probes immediately.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const when = (v?: string | null) => (v ? new Date(v).toLocaleString() : "—");

const standingTone = (s: string) =>
  s === "active"
    ? "bg-primary/15 text-primary border-primary/30"
    : s === "revoked"
      ? "bg-destructive/15 text-destructive border-destructive/30"
      : "bg-muted text-muted-foreground border-border/60";

function OperatorConsole() {
  const qc = useQueryClient();
  const loadState = useServerFn(listDiamondState);
  const loadApprovals = useServerFn(listDiamondApprovals);
  const grant = useServerFn(grantDiamondTierApproval);
  const revoke = useServerFn(revokeDiamondTierApproval);
  const stop = useServerFn(setDiamondEmergencyStop);
  const abort = useServerFn(abortDiamond);

  const state = useQuery({ queryKey: ["diamond_state"], queryFn: () => loadState() as Promise<any> });
  const approvals = useQuery({ queryKey: ["diamond_approvals"], queryFn: () => loadApprovals() as Promise<any[]> });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["diamond_state"] });
    void qc.invalidateQueries({ queryKey: ["diamond_approvals"] });
  };

  const loadMatrix = useServerFn(loadDiamondPermissionMatrix);
  const matrix = useQuery({ queryKey: ["diamond_matrix"], queryFn: () => loadMatrix() as Promise<any> });

  const [tier, setTier] = useState<string>(grantableTiers()[0] ?? "authenticated_probe");
  const [targetId, setTargetId] = useState<string>("");
  const [reason, setReason] = useState("");
  const [phrase, setPhrase] = useState("");
  const [hours, setHours] = useState("2");
  const [note, setNote] = useState("");

  const act = useMutation({
    mutationFn: async (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => refresh(),
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Diamond refused that action"),
  });

  const emergency = Boolean(state.data?.emergency_stop);
  const runningRuns: any[] = (state.data?.runs ?? []).filter((r: any) => r.status === "running");
  const targets: any[] = state.data?.targets ?? [];
  const rows = approvals.data ?? [];
  const needsPhrase = approvalRequirement(tier as never) === "human_approval_with_typed_confirmation";

  // Role matrix: what this operator may do, and why not when they may not.
  const may = (action: string) => {
    const row = (matrix.data?.actions ?? []).find((a: any) => a.action === action);
    return { allowed: Boolean(row?.allowed), reason: row?.rationale ?? "", requires: row?.requires ?? [] };
  };
  const tierRow = (matrix.data?.tiers ?? []).find((t: any) => t.tier === tier);
  const mayApproveTier = tierRow ? Boolean(tierRow.allowed) : may("diamond.approval.grant").allowed;

  return (
    <div className="pb-28">
      <PageHeader title="Operator console" subtitle="Approvals · tier transitions · kill switch" back="/more/diamond" />

      <div className="space-y-4 px-4 pt-4">
        {/* Kill switch ---------------------------------------------------- */}
        <HtcCard
          variant="glass"
          className={`p-4 ${emergency ? "border-destructive/40" : ""}`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-primary">
                <Gem className="h-4 w-4" />
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em]">Emergency control</p>
              </div>
              <h2 className="mt-1.5 text-lg font-semibold">
                {emergency ? "Emergency stop engaged" : runningRuns.length > 0 ? `${runningRuns.length} run(s) in flight` : "No run in flight"}
              </h2>
              <p className="mt-1 text-[12px] leading-snug text-muted-foreground">
                Abort engages the stop and marks every running run aborted immediately — probes check the stop before each
                request, so nothing further leaves Atlas. Any staff member may engage it; only an owner or admin may release
                it.
              </p>
            </div>
            <ShieldCheck className={`h-6 w-6 shrink-0 ${emergency ? "text-destructive" : "text-primary"}`} />
          </div>
          <Input
            className="mt-3"
            placeholder="Note for the record (optional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="mt-2 flex gap-1.5">
            <Button
              size="sm"
              variant="destructive"
              className="flex-1 rounded-lg"
              disabled={emergency || !may("diamond.abort").allowed}
              onClick={() =>
                act.mutate(async () => {
                  const out: any = await abort({ data: { note: note || "Operator kill control" } });
                  setNote("");
                  toast.success(`Stop engaged — ${out.aborted ?? 0} running run(s) aborted.`);
                })
              }
            >
              <Siren className="h-4 w-4" /> Abort all probes
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="flex-1 rounded-lg"
              disabled={!emergency || !may("diamond.emergency_stop.release").allowed}
              onClick={() =>
                act.mutate(async () => {
                  await stop({ data: { on: false, note: note || "Released by operator" } });
                  setNote("");
                  toast.success("Stop released.");
                })
              }
            >
              <ShieldCheck className="h-4 w-4" /> Release stop
            </Button>
          </div>
        </HtcCard>

        {state.isLoading && (
          <p className="px-1 text-[12px] text-muted-foreground">
            <Loader2 className="inline h-3.5 w-3.5 animate-spin" /> Reading Diamond state…
          </p>
        )}
        {state.error && <p className="px-1 text-[12px] text-destructive">{(state.error as Error).message}</p>}

        {/* Scope & envelope -------------------------------------------- */}
        <HtcCard variant="glass" className="space-y-2 p-4">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">Registered scope</h3>
          {targets.length === 0 ? (
            <p className="text-[12px] text-muted-foreground">No target is registered. Register a target before running any probe.</p>
          ) : (
            <div className="space-y-2">
              {targets.map((t: any) => (
                <div key={t.id} className={`rounded-lg border px-2.5 py-2 ${t.enabled ? "border-border/60 bg-card/40" : "border-destructive/30 bg-destructive/5"}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-medium">{t.label}</span>
                    <Badge variant="outline" className={t.enabled ? "bg-primary/10 text-primary border-primary/30" : "bg-destructive/10 text-destructive border-destructive/30"}>
                      {t.enabled ? "enabled" : "disabled"}
                    </Badge>
                  </div>
                  {t.attestation && (
                    <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                      Authority: {String(t.attestation?.basis ?? "—").replace(/_/g, " ")} · expires {when(t.attestation?.expires_at)}
                    </p>
                  )}
                  {!t.attestation && (
                    <p className="mt-0.5 text-[10.5px] text-amber-500">No attestation — this target cannot be assessed.</p>
                  )}
                  <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                    In scope: {(t.include_hosts ?? []).join(", ") || "—"}
                    {(t.exclude_hosts ?? []).length > 0 && <> · Excluded: {t.exclude_hosts.join(", ")}</>}
                  </p>
                </div>
              ))}
            </div>
          )}
          <p className="text-[11px] leading-snug text-muted-foreground">
            Scope is exact-registered origins only. Discovery never widens scope, and exclusions always beat inclusions.
          </p>
        </HtcCard>

        {/* Request envelope ----------------------------------------------- */}
        <HtcCard variant="glass" className="space-y-2 p-4">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">Request envelope (defaults)</h3>
          <div className="space-y-0.5">
            {[
              ["Max requests per run", DEFAULT_ENVELOPE.maxRequests],
              ["Max concurrency", DEFAULT_ENVELOPE.maxConcurrency],
              ["Min interval between requests", `${DEFAULT_ENVELOPE.minIntervalMs} ms`],
              ["Max run duration", `${DEFAULT_ENVELOPE.maxDurationMs / 1000} s`],
              ["Max response bytes read", DEFAULT_ENVELOPE.maxResponseBytes],
            ].map(([k, v]) => (
              <div key={String(k)} className="flex items-center justify-between gap-2 rounded border border-border/40 bg-card/40 px-2 py-1">
                <span className="text-[11.5px] text-muted-foreground">{k}</span>
                <span className="text-[11.5px] font-medium tabular-nums">{String(v)}</span>
              </div>
            ))}
          </div>
          <p className="text-[11px] leading-snug text-muted-foreground">
            Envelope limits are clamped down, never up. A caller cannot exceed the values above.
          </p>
        </HtcCard>

        {/* Tier ladder ---------------------------------------------------- */}
        <HtcCard variant="glass" className="space-y-2 p-4">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">Consequence ladder</h3>
          <div className="space-y-1">
            {TIER_ORDER.map((t) => {
              const level = approvalRequirement(t);
              const impossible = level === "impossible";
              return (
                <div
                  key={t}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 ${
                    impossible ? "border-destructive/30 bg-destructive/5" : "border-border/60 bg-card/40"
                  }`}
                >
                  <span className="text-[12px] font-medium">{t.replace(/_/g, " ")}</span>
                  <span className="flex items-center gap-1 text-[10.5px] text-muted-foreground">
                    {impossible && <Ban className="h-3 w-3 text-destructive" />}
                    {level.replace(/_/g, " ")}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="text-[11px] leading-snug text-muted-foreground">
            This build's ceiling is <span className="text-foreground font-medium">{MAX_PERMITTED_TIER}</span>. Active
            exploitation and destructive action are refused at every approval level — raising the ceiling is a
            constitutional change, not a setting.
          </p>
        </HtcCard>

        {/* Role matrix ---------------------------------------------------- */}
        <HtcCard variant="glass" className="space-y-2 p-4">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">Your authority</h3>
          <p className="text-[11px] leading-snug text-muted-foreground">
            Roles held: {(matrix.data?.roles ?? []).join(", ") || "none recorded"}. Reading is wide, writing narrower,
            governing narrowest — and engaging the stop is the widest write in Diamond.
          </p>
          <div className="space-y-1">
            {(matrix.data?.actions ?? []).map((a: any) => (
              <div
                key={a.action}
                className={`rounded-lg border px-2.5 py-1.5 ${
                  a.allowed ? "border-primary/30 bg-primary/5" : "border-border/60 bg-card/40"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-medium">{a.label}</span>
                  <Badge variant="outline" className={standingTone(a.allowed ? "active" : "expired")}>
                    {a.allowed ? "permitted" : "denied"}
                  </Badge>
                </div>
                <p className="mt-0.5 text-[10.5px] leading-snug text-muted-foreground">
                  {a.consequence} · requires {a.requires.join(", ")}
                </p>
              </div>
            ))}
          </div>
        </HtcCard>

        {/* Record an approval --------------------------------------------- */}
        <HtcCard variant="glass" className="space-y-2.5 p-4">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">Record a tier approval</h3>
          <div className="flex flex-wrap gap-1.5">
            {grantableTiers().map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTier(t)}
                className={`rounded-full border px-2.5 py-1 text-[11px] ${
                  tier === t ? "border-primary/40 bg-primary/15 text-primary" : "border-border/60 bg-card/40 text-muted-foreground"
                }`}
              >
                {t.replace(/_/g, " ")}
              </button>
            ))}
          </div>
          <select
            className="h-9 w-full rounded-md border border-border/60 bg-card/40 px-2 text-[12px]"
            value={targetId}
            onChange={(e) => setTargetId(e.target.value)}
          >
            <option value="">Any attested target</option>
            {targets.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
          <Input placeholder="Reason for this escalation" value={reason} onChange={(e) => setReason(e.target.value)} />
          {needsPhrase && (
            <Input
              placeholder={REQUIRED_CONFIRMATION_PHRASE}
              value={phrase}
              onChange={(e) => setPhrase(e.target.value)}
            />
          )}
          <Input
            placeholder="Valid for (hours, max 24)"
            inputMode="numeric"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
          />
          <Button
            size="sm"
            className="w-full rounded-lg"
            disabled={
              emergency ||
              !mayApproveTier ||
              reason.trim().length < 12 ||
              (needsPhrase && phrase.trim() !== REQUIRED_CONFIRMATION_PHRASE)
            }
            onClick={() =>
              act.mutate(async () => {
                await grant({
                  data: {
                    targetId: targetId || null,
                    tier,
                    reason,
                    confirmationPhrase: needsPhrase ? phrase : "",
                    hours: Number(hours) || 2,
                  },
                });
                setReason("");
                setPhrase("");
                toast.success("Approval recorded — single-use, time-limited, and bound to you.");
              })
            }
          >
            Record approval
          </Button>
          {!mayApproveTier && (
            <p className="text-[11px] leading-snug text-amber-500">
              Your roles do not permit approving this tier. {tierRow?.rationale ?? ""}
              {tierRow?.requires?.length ? ` Requires: ${tierRow.requires.join(" or ")}.` : ""}
            </p>
          )}
          <p className="text-[11px] leading-snug text-muted-foreground">
            An approval is evidence, not a mood: it names a tier, a target, a reason and a human, it expires, and the agent
            can never mint one for itself.
          </p>
        </HtcCard>

        {/* Approvals ledger ---------------------------------------------- */}
        <section className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Approvals ledger</h3>
            <Button size="sm" variant="ghost" className="h-7 rounded-lg text-[11px]" onClick={refresh}>
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </Button>
          </div>
          {approvals.isLoading && (
            <p className="px-1 text-[12px] text-muted-foreground">
              <Loader2 className="inline h-3.5 w-3.5 animate-spin" /> Reading approvals…
            </p>
          )}
          {rows.length === 0 && !approvals.isLoading && (
            <p className="px-1 text-[12px] text-muted-foreground">
              No approval has been recorded. Passive checks need none — only an attestation.
            </p>
          )}
          {rows.map((a: any) => {
            const standing = approvalStanding(a);
            return (
              <HtcCard key={a.id} variant="glass" className="space-y-1.5 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium">{String(a.tier).replace(/_/g, " ")}</p>
                    <p className="text-[11px] leading-snug text-muted-foreground">{a.reason}</p>
                  </div>
                  <Badge variant="outline" className={standingTone(standing)}>
                    {standing}
                  </Badge>
                </div>
                <p className="text-[10.5px] text-muted-foreground">
                  {targets.find((t) => t.id === a.target_id)?.label ?? "any attested target"} · expires {when(a.expires_at)}
                </p>
                {standing === "active" && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-lg text-[11px]"
                    onClick={() => act.mutate(() => revoke({ data: { approvalId: a.id } }) as Promise<unknown>)}
                  >
                    Withdraw approval
                  </Button>
                )}
              </HtcCard>
            );
          })}
        </section>

        {/* Runs in flight ------------------------------------------------- */}
        <section className="space-y-2">
          <h3 className="px-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Recent runs</h3>
          {(state.data?.runs ?? []).length === 0 && (
            <p className="px-1 text-[12px] text-muted-foreground">No run has been recorded.</p>
          )}
          {(state.data?.runs ?? []).slice(0, 10).map((r: any) => (
            <Link key={r.id} to="/more/diamond/runs/$runId" params={{ runId: r.id }} className="block">
              <HtcCard variant="glass" className="p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-medium">
                      {targets.find((t: any) => t.id === r.target_id)?.label ?? "target removed"}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">{r.reason}</p>
                  </div>
                  <Badge variant="outline" className={r.status === "running" ? "bg-amber-500/15 text-amber-500 border-amber-500/30" : r.status === "aborted" ? "bg-destructive/15 text-destructive border-destructive/30" : ""}>
                    {r.status}
                  </Badge>
                </div>
                <p className="mt-1 text-[10.5px] text-muted-foreground">
                  {when(r.started_at)} · {r.requests_issued ?? 0} requests · tier: {String(r.tier ?? "passive_observation").replace(/_/g, " ")}
                </p>
                {r.abort_reason && (
                  <p className="mt-0.5 rounded bg-destructive/8 px-2 py-0.5 text-[10.5px] text-destructive">
                    Abort: {r.abort_reason}
                  </p>
                )}
              </HtcCard>
            </Link>
          ))}
        </section>
      </div>
    </div>
  );
}
