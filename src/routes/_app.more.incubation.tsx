// Incubation console — what may be worked on right now, and why.
// Reads the declared protocol state; changes nothing.
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Boundary, Chip, Panel, Verdict, consoleHead } from "@/components/module-console/ConsoleKit";
import {
  FORBIDDEN_DURING_INCUBATION,
  INCUBATION_STATE,
  PERMITTED_DURING_INCUBATION,
  WORK_KIND_LABEL,
  effectivePosture,
  evaluateExitReadiness,
  evaluateProposedWork,
  triggerLabel,
  type WorkKind,
} from "@/modules/incubation";

export const Route = createFileRoute("/_app/more/incubation")({
  component: IncubationConsole,
  head: () =>
    consoleHead(
      "Incubation",
      "See whether Atlas is incubating, which conditions hold it there, and whether a piece of work may proceed.",
    ),
});

const ALL_KINDS: WorkKind[] = [...PERMITTED_DURING_INCUBATION, ...FORBIDDEN_DURING_INCUBATION];

function IncubationConsole() {
  const state = INCUBATION_STATE;
  const posture = effectivePosture(state);
  const exit = evaluateExitReadiness(state);
  const [kind, setKind] = useState<WorkKind>("new_route");
  const [override, setOverride] = useState(false);
  const verdict = evaluateProposedWork({ kind, override }, state);

  return (
    <div>
      <PageHeader title="Incubation" subtitle="What may be worked on right now" back="/more" />
      <div className="mx-auto max-w-3xl space-y-4 p-4">
        <Boundary>
          This reads the declared protocol. It does not change the posture, record an override or
          unlock anything — the declaration is edited deliberately, by a person.
        </Boundary>

        <Panel title="Where Atlas stands" hint={`Declaration last reviewed ${state.declaredAt}.`}>
          <Verdict
            ok={posture === "operations"}
            testId="incubation-posture"
            title={posture === "operations" ? "Operations — building is open" : "Incubating — compress, don't expand"}
          >
            {state.activeTriggers.length} condition{state.activeTriggers.length === 1 ? "" : "s"} currently
            hold Atlas in incubation. {exit.satisfiedCount} of {exit.total} exit criteria are met.
          </Verdict>
          <ul className="space-y-2">
            {state.activeTriggers.map((t) => (
              <li key={t.id} className="rounded-xl border border-border/60 p-3">
                <p className="text-[12px] font-semibold">{triggerLabel(t.id)}</p>
                <p className="text-[11.5px] text-muted-foreground leading-snug mt-0.5">{t.note}</p>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="May this work proceed?" hint="Pick the kind of work you have in mind.">
          <div className="flex flex-wrap gap-1.5">
            {ALL_KINDS.map((k) => (
              <Chip key={k} on={k === kind} onClick={() => setKind(k)}>
                {WORK_KIND_LABEL[k]}
              </Chip>
            ))}
          </div>
          <Chip on={override} onClick={() => setOverride((v) => !v)}>
            A person has explicitly overridden the protocol for this
          </Chip>
          <Verdict
            ok={verdict.allowed}
            testId="incubation-verdict"
            title={verdict.allowed ? (verdict.requiresOverride ? "Allowed on override" : "Allowed") : "Blocked"}
          >
            {verdict.reason}
          </Verdict>
        </Panel>

        <Panel title="What it takes to leave" hint="Every criterion carries its evidence, met or not.">
          <ul className="space-y-2">
            {state.exitCriteria.map((c) => (
              <li key={c.id} className="rounded-xl border border-border/60 p-3" data-satisfied={c.satisfied}>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                  <p className="text-[12px] font-semibold">{c.claim}</p>
                  <span
                    className={
                      c.satisfied
                        ? "rounded border border-success/30 bg-success/10 px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-success"
                        : "rounded border border-warning/30 bg-warning/10 px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-warning"
                    }
                  >
                    {c.satisfied ? "met" : "open"}
                  </span>
                </div>
                <p className="text-[11.5px] text-muted-foreground leading-snug mt-1">{c.evidence}</p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
