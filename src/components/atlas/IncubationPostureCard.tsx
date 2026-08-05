// Incubation posture — the protocol made visible.
//
// Read-only. It shows what the declared state already says: which posture
// Atlas is in, which triggers fired, what may happen now, what may not, and
// how far the exit criteria are from being met.

import { AlertTriangle, CheckCircle2, CircleDashed, Hourglass, Lock, Unlock } from "lucide-react";
import { HtcCard } from "@/components/htc";
import {
  INCUBATION_STATE,
  WORK_KIND_LABEL,
  blockedNow,
  effectivePosture,
  evaluateExitReadiness,
  permittedNow,
  triggerLabel,
} from "@/modules/incubation";
import { cn } from "@/lib/utils";

export function IncubationPostureCard({ className }: { className?: string }) {
  const state = INCUBATION_STATE;
  const posture = effectivePosture(state);
  const readiness = evaluateExitReadiness(state);
  const permitted = permittedNow(state);
  const blocked = blockedNow(state);
  const incubating = posture === "incubation";

  return (
    <HtcCard variant="elevated" className={cn("p-5 space-y-4", className)}>
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "grid place-items-center h-11 w-11 rounded-2xl border shrink-0",
            incubating
              ? "bg-amber-500/10 border-amber-500/30 text-amber-500"
              : "bg-primary/10 border-primary/30 text-primary",
          )}
        >
          {incubating ? <Hourglass className="h-5 w-5" /> : <Unlock className="h-5 w-5" />}
        </span>
        <div className="min-w-0">
          <p className="font-semibold text-[16px]">
            {incubating ? "Incubation" : "Operations"}
          </p>
          <p className="text-[12.5px] text-muted-foreground leading-relaxed mt-0.5">
            {incubating
              ? "Waiting is a valid action. Compression is permitted; expansion needs an explicit override."
              : "No trigger conditions are active. Building may proceed."}
          </p>
          <p className="text-[11px] text-muted-foreground/70 mt-1">
            Declared {state.declaredAt} · Incubation Protocol v1.0
          </p>
        </div>
      </div>

      {state.activeTriggers.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
            Active triggers
          </p>
          {state.activeTriggers.map((t) => (
            <div key={t.id} className="flex gap-2 rounded-xl border border-border/60 bg-muted/20 p-2.5">
              <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0 text-amber-500" />
              <div className="min-w-0">
                <p className="text-[12.5px] font-medium">{triggerLabel(t.id)}</p>
                <p className="text-[11.5px] text-muted-foreground leading-relaxed">{t.note}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">
            Permitted now
          </p>
          <div className="flex flex-wrap gap-1.5">
            {permitted.map((k) => (
              <span
                key={k}
                className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[11px] text-primary"
              >
                {WORK_KIND_LABEL[k]}
              </span>
            ))}
          </div>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">
            Blocked without override
          </p>
          {blocked.length === 0 ? (
            <p className="text-[11.5px] text-muted-foreground">Nothing is blocked.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {blocked.map((k) => (
                <span
                  key={k}
                  className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/40 px-2 py-0.5 text-[11px] text-muted-foreground"
                >
                  <Lock className="h-3 w-3" />
                  {WORK_KIND_LABEL[k]}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
            Exit criteria
          </p>
          <p className="text-[11.5px] text-muted-foreground">
            {readiness.satisfiedCount} of {readiness.total} met
            {readiness.ready ? " · ready" : ""}
          </p>
        </div>
        {state.exitCriteria.map((c) => (
          <div key={c.id} className="flex gap-2">
            {c.satisfied ? (
              <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 shrink-0 text-primary" />
            ) : (
              <CircleDashed className="h-3.5 w-3.5 mt-0.5 shrink-0 text-muted-foreground" />
            )}
            <div className="min-w-0">
              <p className={cn("text-[12.5px]", c.satisfied ? "" : "text-muted-foreground")}>
                {c.claim}
              </p>
              <p className="text-[11.5px] text-muted-foreground/80 leading-relaxed">{c.evidence}</p>
            </div>
          </div>
        ))}
      </div>
    </HtcCard>
  );
}
