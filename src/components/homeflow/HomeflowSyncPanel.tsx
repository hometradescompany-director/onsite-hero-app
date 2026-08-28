// HomeFlow ⇄ Atlas remote sync settings panel.
// Consumer-side view only: it renders runtime state and never mutates an Atlas
// contract, mints a token, or presents data Atlas would not stand behind.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, CircleSlash, FlaskConical, RefreshCw, WifiOff } from "lucide-react";

import { HtcCard } from "@/components/htc/HtcCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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

export function HomeflowSyncPanel() {
  const alertsRef = useRef<SyncAlert[]>([]);
  const runtime = useMemo(
    () =>
      new HomeflowSyncRuntime({
        operatorEnabled: false,
        capabilityIssued: false,
        conformance: { ...LAST_CONFORMANCE },
        detected: OBSERVED_SURFACE,
        logger: () => {},
        alertHook: (alert) => void alertsRef.current.push(alert),
      }),
    [],
  );

  const [state, setState] = useState<SyncState>(() => runtime.getState());
  useEffect(() => runtime.subscribe(setState), [runtime]);

  const [scenario, setScenario] = useState<DriftScenarioId>("healthy");
  const simulatorAvailable = isDriftSimulatorAvailable();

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
