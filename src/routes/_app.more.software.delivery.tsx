// Software Hub — production delivery queue. Read-only projection of an observed
// copy of the canonical GitHub checkpoint; it schedules nothing and completes nothing.
import { useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle } from "lucide-react";
import { HtcCard, SectionHeader } from "@/components/htc";
import { Chip, KV } from "@/components/software/primitives";
import { loadDeliveryView } from "@/modules/software/delivery-observation";
import type { DeliveryStanding } from "@/modules/software/delivery-checkpoint";
import { cn } from "@/lib/utils";
import { EngineeringWorkdesk } from "@/components/software/EngineeringWorkdesk";

export const Route = createFileRoute("/_app/more/software/delivery")({
  head: () => ({
    meta: [
      { title: "Delivery queue — Atlas Software Hub" },
      {
        name: "description",
        content:
          "Observed production delivery queue: active task, source branch, last tested commit, blockers and next action, with task state never promoted by a ticked box alone.",
      },
    ],
  }),
  component: DeliveryPage,
});

const TONE: Record<DeliveryStanding, string> = {
  delivered: "text-emerald-300 border-emerald-400/40 bg-emerald-400/10",
  connected: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
  implemented: "text-sky-400 border-sky-500/30 bg-sky-500/10",
  in_progress: "text-amber-300 border-amber-400/40 bg-amber-400/10",
  queued: "text-muted-foreground border-border/60 bg-muted/40",
  blocked: "text-destructive border-destructive/40 bg-destructive/10",
};

function DeliveryPage() {
  const view = useMemo(() => loadDeliveryView(new Date().toISOString()), []);
  if (!view.ok) {
    return (
      <div className="space-y-4"><EngineeringWorkdesk />
      <HtcCard variant="glass" className="p-4 text-sm" role="alert">
        <AlertTriangle className="mb-2 h-4 w-4 text-destructive" />
        Delivery checkpoint unavailable (fail closed): {view.reason}
      </HtcCard></div>
    );
  }
  const p = view.projection;
  return (
    <div className="space-y-6 pb-6">
      <EngineeringWorkdesk />
      <SectionHeader eyebrow="Delivery" title="Production queue" />
      <HtcCard variant="glass" className="space-y-2 p-4">
        <p className="text-[12px] text-muted-foreground">
          Observed {p.observation.observedAt} · {p.observation.witness} ·{" "}
          <a
            className="text-primary underline"
            href={p.observation.source}
            target="_blank"
            rel="noopener noreferrer"
          >
            canonical source
          </a>
        </p>
        <KV label="Active task">
          <span data-testid="delivery-current">{p.currentTask.title}</span>{" "}
          <code className="text-[11px]">{p.currentTask.id}</code> <Chip>{p.currentTask.state}</Chip>
        </KV>
        <KV label="Source">
          <span className="font-mono text-[11px]">
            {p.source.branch}
            {p.source.pullRequest ? ` · PR #${p.source.pullRequest}` : ""} · tested{" "}
            {p.source.lastTestedCommit.slice(0, 8)}
            {p.source.mergedCommit ? ` · merged ${p.source.mergedCommit.slice(0, 8)}` : ""}
          </span>
          <div className="text-[11px] text-muted-foreground">{p.source.runStatus}</div>
        </KV>
        <KV label="Next action">
          <span className="text-[12px]">{p.currentTask.nextAction}</span>
        </KV>
        {p.blockers.length > 0 && (
          <KV label="Blockers">
            <ul className="list-disc pl-4 text-[12px]">
              {p.blockers.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </KV>
        )}
      </HtcCard>

      <p className="font-mono text-[11px] text-muted-foreground" data-testid="delivery-counts">
        {p.counts.delivered}/{p.counts.total} delivered · {p.counts.connected} connected ·{" "}
        {p.counts.implemented} implemented · {p.counts.in_progress} in progress · {p.counts.queued}{" "}
        queued · {p.counts.blocked} blocked ·{" "}
        {p.productDeliverable ? "product deliverable" : "product not deliverable"}
      </p>

      {p.findings.length > 0 && (
        <HtcCard variant="glass" className="space-y-1 p-4" role="alert">
          <p className="text-sm font-semibold">Findings</p>
          <ul className="space-y-1 text-[12px]">
            {p.findings.map((f) => (
              <li key={`${f.code}:${f.taskId}`}>
                <code>{f.code}</code> {f.taskId ? `(${f.taskId})` : ""} — {f.detail}
              </li>
            ))}
          </ul>
        </HtcCard>
      )}

      <ul className="space-y-1.5">
        {p.tasks.map((t) => (
          <li
            key={t.id}
            className="flex min-w-0 items-start gap-2 rounded-lg border border-border/60 p-2"
          >
            <Chip className={cn(TONE[t.standing])}>{t.standing.replace("_", " ")}</Chip>
            <div className="min-w-0 text-[12px]">
              <div className={cn(t.isCurrent && "font-semibold")}>{t.title ?? t.id}</div>
              <code className="text-[10.5px] text-muted-foreground">{t.id}</code>
            </div>
          </li>
        ))}
      </ul>

      <ul className="space-y-0.5 text-[11px] italic text-muted-foreground">
        {p.noClaims.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
    </div>
  );
}
