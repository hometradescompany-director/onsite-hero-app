// Atlas — Incubation workflow card. Renders the five-phase path a discovered
// identity must walk before it is allowed to become a hub.
import { useState } from "react";
import { Check, CircleDashed, Lock, Eye, Database, Boxes, Swords, ShieldCheck } from "lucide-react";
import { HtcCard } from "@/components/htc";
import { HubIcon } from "@/components/atlas/HubSwitcher";
import { PHASE_LABEL, type IncubationPhase, type IncubationWorkflow } from "@/atlas/candidate-ladder";
import { cn } from "@/lib/utils";

const PHASE_ICON: Record<IncubationPhase, typeof Eye> = {
  observation: Eye,
  recording: Database,
  modelling: Boxes,
  challenge: Swords,
  stewardship: ShieldCheck,
};

const STATUS_TONE: Record<string, string> = {
  complete: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  active: "border-primary/40 bg-primary/10 text-primary",
  blocked: "border-amber-500/30 bg-amber-500/10 text-amber-400",
  pending: "border-border/60 bg-muted/30 text-muted-foreground",
};

export function IncubationWorkflowCard({ workflow }: { workflow: IncubationWorkflow }) {
  const [open, setOpen] = useState<IncubationPhase | null>(workflow.phase);

  return (
    <HtcCard variant="glass" className="p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[14px] font-semibold leading-tight capitalize">{workflow.label}</p>
          <div className="flex items-center gap-1.5 mt-1">
            {workflow.originHubIds.map((h) => (
              <span key={h} className="grid place-items-center h-5 w-5 rounded-md border border-border/60 bg-muted/40">
                <HubIcon hubId={h} className="h-3 w-3 text-muted-foreground" />
              </span>
            ))}
            <span className="text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded border border-border/60 text-muted-foreground">
              rung: {workflow.stage}
            </span>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <p className="num text-[17px] font-semibold tabular-nums">
            {Math.round(workflow.progress * 100)}%
          </p>
          <p className="text-[8.5px] uppercase tracking-wider text-muted-foreground">ladder</p>
        </div>
      </div>

      <div className="mt-3 h-1 rounded-full bg-muted/40 overflow-hidden">
        <div
          className={cn("h-full rounded-full", workflow.canAdvance ? "bg-emerald-500/70" : "bg-primary/70")}
          style={{ width: `${Math.max(6, workflow.progress * 100)}%` }}
        />
      </div>

      <div className="mt-3 space-y-1.5">
        {workflow.steps.map((step) => {
          const Icon = PHASE_ICON[step.phase];
          const isOpen = open === step.phase;
          return (
            <div key={step.phase} className="rounded-xl border border-border/50 bg-muted/20 overflow-hidden">
              <button
                onClick={() => setOpen(isOpen ? null : step.phase)}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 text-left"
              >
                <span className={cn("grid place-items-center h-6 w-6 rounded-lg border", STATUS_TONE[step.status])}>
                  {step.status === "complete" ? (
                    <Check className="h-3 w-3" />
                  ) : step.status === "pending" ? (
                    <Lock className="h-3 w-3" />
                  ) : (
                    <Icon className="h-3 w-3" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[12px] font-medium leading-tight">
                    {PHASE_LABEL[step.phase]}
                  </span>
                  <span className="block text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">
                    {step.stages.join(" → ")}
                  </span>
                </span>
                <span className="shrink-0 num text-[11px] tabular-nums text-muted-foreground">
                  {step.checks.filter((c) => c.satisfied).length}/{step.checks.length}
                </span>
              </button>

              {isOpen && (
                <div className="px-2.5 pb-2.5 space-y-2.5">
                  <p className="text-[11.5px] leading-snug text-foreground/85">{step.purpose}</p>

                  <div className="space-y-1">
                    {step.checks.map((c) => (
                      <div key={c.id} className="flex gap-2">
                        <span className="shrink-0 pt-[3px]">
                          {c.satisfied ? (
                            <Check className="h-3 w-3 text-emerald-400" />
                          ) : (
                            <CircleDashed className="h-3 w-3 text-amber-400" />
                          )}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[11px] leading-snug text-foreground/80">{c.question}</span>
                          {!c.satisfied && c.gap && (
                            <span className="block text-[10.5px] leading-snug text-amber-400/80 mt-0.5">{c.gap}</span>
                          )}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="grid gap-1.5">
                    {(
                      [
                        ["Does", step.activities.join(" · ")],
                        ["Leaves", step.artefacts.join(" · ")],
                        ["Entry", step.entry],
                        ["Exit test", step.exitTest],
                        ["Guards against", step.guards],
                      ] as const
                    ).map(([k, v]) => (
                      <div key={k} className="flex gap-2">
                        <span className="shrink-0 w-[74px] text-[9px] uppercase tracking-[0.14em] text-muted-foreground pt-[3px]">
                          {k}
                        </span>
                        <span className="text-[11px] leading-snug text-muted-foreground">{v}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div
        className={cn(
          "mt-3 rounded-xl border p-2.5",
          workflow.canAdvance
            ? "border-emerald-500/30 bg-emerald-500/10"
            : "border-border/50 bg-muted/25",
        )}
      >
        <p className="text-[9px] uppercase tracking-[0.16em] text-muted-foreground mb-1">Next action</p>
        <p className="text-[11.5px] leading-snug text-foreground/85">{workflow.nextAction}</p>
      </div>
    </HtcCard>
  );
}
