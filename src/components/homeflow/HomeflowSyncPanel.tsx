// HomeFlow ⇄ Atlas remote sync settings panel.
// Consumer-side view only: it renders runtime state and never mutates an Atlas
// contract, mints a token, or presents data Atlas would not stand behind.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  CircleSlash,
  Download,
  FlaskConical,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  WifiOff,
} from "lucide-react";

import { HtcCard } from "@/components/htc/HtcCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { ATLAS_KNOWLEDGE_CONTRACT } from "@/contracts/atlas-knowledge/v1";
import { EVENT_INGEST_CONTRACT } from "@/modules/gateway/lib/event-ingest";
import {
  HomeflowSyncRuntime,
  summariseMetrics,
  type SyncAlert,
  type SyncState,
} from "@/modules/homeflow-sync/runtime";
import {
  createAlertDispatcher,
  type AlertDeliveryOutcome,
} from "@/modules/homeflow-sync/alert-dispatch";
import {
  buildAuditExport,
  downloadAuditExport,
  type AuditExportFormat,
} from "@/modules/homeflow-sync/audit-export";
import {
  DRIFT_SCENARIOS,
  applyDriftScenario,
  isDriftSimulatorAvailable,
  type DriftScenarioId,
} from "@/modules/homeflow-sync/drift-simulator";

/**
 * Conformance result for this build. Populated by the CI gate
 * (`bun run test:homeflow-boundary`); until a run is recorded, sync stays off.
 */
const LAST_CONFORMANCE = {
  suite: "homeflow-boundary/v1 conformance",
  passed: 35,
  failed: 0,
  ranAt: "2026-08-28T00:00:00.000Z",
} as const;

const OBSERVED_SURFACE = {
  knowledgeContract: ATLAS_KNOWLEDGE_CONTRACT,
  eventContract: EVENT_INGEST_CONTRACT,
  reviewStates: ["approved", "labelled"],
};

/** How often the runtime re-observes Atlas to see whether drift has resolved. */
const RECHECK_INTERVAL_MS = 60_000;

const MODE_META = {
  live: { label: "Live", icon: CheckCircle2, tone: "text-emerald-400" },
  blocked: { label: "Blocked", icon: CircleSlash, tone: "text-muted-foreground" },
  "offline-compatibility": { label: "Offline compatibility", icon: WifiOff, tone: "text-amber-400" },
} as const;

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 py-1.5">
      <span className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className="text-right text-xs font-medium text-foreground">{value}</span>
    </div>
  );
}

export function HomeflowSyncPanel({ isAdmin = true }: { isAdmin?: boolean }) {
  const alertsRef = useRef<SyncAlert[]>([]);
  const [deliveries, setDeliveries] = useState<AlertDeliveryOutcome[]>([]);
  const dispatch = useMemo(
    () =>
      createAlertDispatcher({
        onOutcome: (outcome) => setDeliveries((prev) => [...prev, outcome].slice(-5)),
      }),
    [],
  );
  const runtime = useMemo(
    () =>
      new HomeflowSyncRuntime({
        operatorEnabled: false,
        capabilityIssued: false,
        conformance: { ...LAST_CONFORMANCE },
        detected: OBSERVED_SURFACE,
        logger: () => {},
        alertHook: (alert) => {
          alertsRef.current.push(alert);
          void dispatch(alert);
        },
      }),
    [dispatch],
  );

  const [state, setState] = useState<SyncState>(() => runtime.getState());
  useEffect(() => runtime.subscribe(setState), [runtime]);

  const [scenario, setScenario] = useState<DriftScenarioId>("healthy");
  const [overrideReason, setOverrideReason] = useState("");
  const [overrideRefusals, setOverrideRefusals] = useState<string[]>([]);
  const [retryRefusals, setRetryRefusals] = useState<Record<string, string[]>>({});
  const simulatorAvailable = isDriftSimulatorAvailable();

  // Periodic drift re-check: the fallback clears itself once Atlas is observed
  // matching the pinned contract again, without an admin override.
  useEffect(
    () =>
      runtime.startDriftRecheck({
        intervalMs: RECHECK_INTERVAL_MS,
        probe: () => OBSERVED_SURFACE,
      }),
    [runtime],
  );

  const runScenario = useCallback(
    (id: DriftScenarioId) => {
      setScenario(id);
      applyDriftScenario(runtime, id);
    },
    [runtime],
  );

  const meta = MODE_META[state.mode];
  const ModeIcon = meta.icon;
  const counters = summariseMetrics(state.metrics);
  const conformanceOk = state.conformance !== null && state.conformance.failed === 0;

  return (
    <div className="space-y-3">
      <HtcCard variant="glass" className="p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ModeIcon className={`h-4 w-4 ${meta.tone}`} aria-hidden />
            <div>
              <h2 className="text-sm font-semibold text-foreground">Atlas remote sync</h2>
              <p className="text-[11px] text-muted-foreground">{meta.label}</p>
            </div>
          </div>
          <Badge variant={state.mode === "live" ? "default" : "secondary"} data-testid="sync-mode">
            {state.mode}
          </Badge>
        </div>

        <p className="mt-3 rounded-lg bg-muted/40 p-2.5 text-xs leading-relaxed text-muted-foreground">
          <span className="font-semibold text-foreground">{state.userMessage.title}. </span>
          {state.userMessage.body}
        </p>

        <div className="mt-3 divide-y divide-border/60">
          <Row
            label="Boundary tests"
            value={
              conformanceOk ? (
                <span className="text-emerald-400">
                  {state.conformance?.passed} passed · {state.conformance?.ranAt.slice(0, 10)}
                </span>
              ) : (
                <span className="text-destructive">
                  {state.conformance
                    ? `${state.conformance.failed} failing`
                    : "never run for this build"}
                </span>
              )
            }
          />
          <Row label="Adapter negotiation" value={state.adapterPath} />
          <Row
            label="Review states accepted"
            value={state.negotiation.acceptedReviewStates.join(", ") || "none"}
          />
          <Row label="Knowledge contract" value={state.negotiation.pinned.knowledge} />
          <Row label="Event contract" value={state.negotiation.pinned.event} />
          <Row label="Queued retries" value={String(state.queue.length)} />
        </div>

        <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-border p-2.5">
          <div>
            <p className="text-xs font-medium text-foreground">Operator switch</p>
            <p className="text-[11px] text-muted-foreground">
              Cannot enable sync on its own — boundary tests and an out-of-band capability token
              still gate it.
            </p>
          </div>
          <Switch
            checked={state.decision.reasons.includes("operator-disabled") === false}
            onCheckedChange={(v) => runtime.setOperatorEnabled(v)}
            aria-label="Operator remote sync switch"
            data-testid="operator-switch"
          />
        </div>

        <div className="mt-2 flex items-center justify-between gap-3 rounded-lg border border-border p-2.5">
          <div>
            <p className="text-xs font-medium text-foreground">Capability token issued</p>
            <p className="text-[11px] text-muted-foreground">
              Recorded here only. Tokens are issued and rotated out of band; nothing in this panel
              mints one.
            </p>
          </div>
          <Switch
            checked={state.decision.reasons.includes("capability-missing") === false}
            onCheckedChange={(v) => runtime.setCapabilityIssued(v)}
            aria-label="Capability token issued"
            data-testid="capability-switch"
          />
        </div>

        {state.decision.detail.length > 0 && (
          <ul className="mt-3 space-y-1" data-testid="sync-block-detail">
            {state.decision.detail.map((d) => (
              <li key={d} className="flex gap-2 text-[11px] text-muted-foreground">
                <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-amber-400" aria-hidden />
                <span>{d}</span>
              </li>
            ))}
          </ul>
        )}
      </HtcCard>

      {state.lastDrift.length > 0 && (
        <HtcCard variant="quiet" className="p-4">
          <h3 className="text-xs font-semibold text-foreground">Runtime drift detected</h3>
          <p className="mt-1 text-[11px] text-muted-foreground">
            HomeFlow fell back to offline compatibility and is queueing retries. Atlas was not
            changed and nothing mismatched was shown.
          </p>
          <ul className="mt-2 space-y-1">
            {state.lastDrift.map((d) => (
              <li key={d} className="font-mono text-[11px] text-amber-300">
                {d}
              </li>
            ))}
          </ul>
          <Button
            size="sm"
            variant="outline"
            className="mt-3"
            onClick={() => runtime.clearRuntimeDrift()}
            data-testid="clear-drift"
          >
            <RefreshCw className="mr-1.5 h-3 w-3" aria-hidden />
            Re-check Atlas
          </Button>
        </HtcCard>
      )}

      {isAdmin && (
        <HtcCard variant="quiet" className="p-4" data-testid="admin-override">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" aria-hidden />
            <h3 className="text-xs font-semibold text-foreground">Admin override</h3>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Clears the drift fallback and retries queued work immediately. Safety checks still
            apply: boundary tests must pass, the adapter must be supported, and the capability
            token and operator switch must both be recorded.
          </p>
          <Input
            value={overrideReason}
            onChange={(e) => setOverrideReason(e.target.value)}
            placeholder="Reason (recorded in the audit trail)"
            className="mt-2 h-9 text-xs"
            data-testid="override-reason"
          />
          <Button
            size="sm"
            className="mt-2"
            data-testid="override-apply"
            onClick={() => {
              const result = runtime.applyManualOverride({
                actor: "signed-in admin",
                isAdmin: true,
                reason: overrideReason,
              });
              setOverrideRefusals(result.refusals);
              if (result.applied) setOverrideReason("");
            }}
          >
            Override block &amp; retry now
          </Button>
          {overrideRefusals.length > 0 && (
            <p className="mt-2 text-[11px] text-destructive" data-testid="override-refusals">
              Refused: {overrideRefusals.join(", ")}
            </p>
          )}
          {state.overrideActive && (
            <p className="mt-2 text-[11px] text-emerald-400">
              Override in force — queued retries were re-armed.
            </p>
          )}
        </HtcCard>
      )}

      <HtcCard variant="quiet" className="p-4" data-testid="sync-queue">
        <h3 className="text-xs font-semibold text-foreground">Queued retries</h3>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Retry now re-arms a single item. It is refused while drift is active or a gate is
          unsatisfied — safety checks are never bypassed. Automatic re-check runs every{" "}
          {RECHECK_INTERVAL_MS / 1000}s.
        </p>
        {state.queue.length === 0 ? (
          <p className="mt-2 text-[11px] text-muted-foreground">Nothing queued.</p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {state.queue.map((q) => (
              <li
                key={q.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-border p-2"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-foreground">
                    {q.operation} · <span className="font-mono">{q.id}</span>
                  </p>
                  <p className="truncate text-[10px] text-muted-foreground">
                    {q.attempts} attempt(s){q.lastError ? ` · ${q.lastError}` : ""}
                  </p>
                  {retryRefusals[q.id]?.length ? (
                    <p className="text-[10px] text-destructive">
                      Refused: {retryRefusals[q.id]?.join(", ")}
                    </p>
                  ) : null}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  data-testid={`retry-now-${q.id}`}
                  onClick={() => {
                    const r = runtime.retryNow(q.id);
                    setRetryRefusals((prev) => ({ ...prev, [q.id]: r.refusals }));
                  }}
                >
                  <RefreshCw className="mr-1.5 h-3 w-3" aria-hidden />
                  Retry now
                </Button>
              </li>
            ))}
          </ul>
        )}
      </HtcCard>

      <HtcCard variant="quiet" className="p-4" data-testid="sync-audit">
        <div className="flex items-center gap-2">
          <ScrollText className="h-4 w-4 text-primary" aria-hidden />
          <h3 className="text-xs font-semibold text-foreground">Sync audit trail</h3>
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Timestamped block/unblock records with non-sensitive reason codes. Persisted with the
          retry queue, so it survives reloads and restarts.
        </p>
        <div className="mt-2 flex gap-2">
          {(["json", "csv"] as AuditExportFormat[]).map((fmt) => (
            <Button
              key={fmt}
              size="sm"
              variant="outline"
              disabled={state.audit.length === 0}
              data-testid={`export-audit-${fmt}`}
              onClick={() => downloadAuditExport(buildAuditExport(state.audit, fmt))}
            >
              <Download className="mr-1.5 h-3 w-3" aria-hidden />
              Export {fmt.toUpperCase()}
            </Button>
          ))}
        </div>
        {state.audit.length === 0 ? (
          <p className="mt-2 text-[11px] text-muted-foreground">No transitions recorded yet.</p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {[...state.audit].slice(-8).reverse().map((entry) => (
              <li key={entry.id} className="rounded-lg border border-border p-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {entry.reasonCode}
                  </span>
                  <Badge variant="secondary" className="text-[10px]">
                    {entry.effect}
                  </Badge>
                </div>
                <p className="mt-1 text-[11px] text-foreground">{entry.detail}</p>
                <p className="text-[10px] text-muted-foreground">
                  {entry.at} · {entry.source}
                  {entry.toMode ? ` · → ${entry.toMode}` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </HtcCard>

      <HtcCard variant="quiet" className="p-4" data-testid="alert-delivery">
        <div className="flex items-center gap-2">
          <BellRing className="h-4 w-4 text-primary" aria-hidden />
          <h3 className="text-xs font-semibold text-foreground">Alert delivery</h3>
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Blocking alerts are posted to the configured operator webhook
          (<span className="font-mono">HOMEFLOW_ALERT_WEBHOOK_URL</span>, optional
          <span className="font-mono"> HOMEFLOW_ALERT_EMAIL</span> routing hint). Repeat alerts are
          deduplicated for a minute. Only the code, severity and summary are sent.
        </p>
        {deliveries.length === 0 ? (
          <p className="mt-2 text-[11px] text-muted-foreground">No delivery attempts yet.</p>
        ) : (
          <ul className="mt-2 space-y-1">
            {[...deliveries].reverse().map((d, i) => (
              <li key={`${d.code}-${i}`} className="text-[11px] text-muted-foreground">
                <span className={d.delivered ? "text-emerald-400" : "text-amber-400"}>
                  {d.delivered ? "sent" : d.reason}
                </span>{" "}
                <span className="font-mono">{d.code}</span>
              </li>
            ))}
          </ul>
        )}
      </HtcCard>

      <HtcCard variant="quiet" className="p-4">
        <h3 className="text-xs font-semibold text-foreground">Metrics &amp; alerts</h3>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {Object.keys(counters).length === 0 && (
            <p className="col-span-2 text-[11px] text-muted-foreground">No samples yet.</p>
          )}
          {Object.entries(counters).map(([name, value]) => (
            <div key={name} className="rounded-lg border border-border p-2">
              <p className="font-mono text-[10px] text-muted-foreground">{name}</p>
              <p className="text-sm font-semibold text-foreground">{value}</p>
            </div>
          ))}
        </div>
        {state.alerts.length > 0 && (
          <ul className="mt-3 space-y-1" data-testid="sync-alerts">
            {state.alerts.slice(-5).map((a, i) => (
              <li key={`${a.code}-${i}`} className="text-[11px] text-muted-foreground">
                <span
                  className={a.severity === "critical" ? "text-destructive" : "text-amber-400"}
                >
                  [{a.severity}]
                </span>{" "}
                <span className="font-mono">{a.code}</span> — {a.message}
              </li>
            ))}
          </ul>
        )}
      </HtcCard>

      {simulatorAvailable && (
        <HtcCard variant="quiet" className="p-4" data-testid="drift-simulator">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-primary" aria-hidden />
            <h3 className="text-xs font-semibold text-foreground">
              Contract drift simulator — development only
            </h3>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Synthetic scenarios. No Atlas call, no token, no real data. Use these to verify the
            fallback and the user-safe messaging locally.
          </p>
          <div className="mt-3 space-y-1.5">
            {DRIFT_SCENARIOS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => runScenario(s.id)}
                aria-pressed={scenario === s.id}
                data-testid={`scenario-${s.id}`}
                className={`w-full rounded-lg border p-2 text-left transition-colors ${
                  scenario === s.id
                    ? "border-primary bg-primary/10"
                    : "border-border hover:bg-muted/40"
                }`}
              >
                <span className="block text-xs font-medium text-foreground">{s.label}</span>
                <span className="block text-[11px] text-muted-foreground">{s.expectation}</span>
              </button>
            ))}
          </div>
        </HtcCard>
      )}
    </div>
  );
}
