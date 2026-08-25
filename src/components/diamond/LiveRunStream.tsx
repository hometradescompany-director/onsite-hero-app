// Diamond — live stream panel. Probe progress, status transitions and refusals
// as they arrive, with an honest indicator of whether the stream is connected.
import { Activity, Ban, CheckCircle2, CircleDot, XCircle } from "lucide-react";
import { HtcCard } from "@/components/htc";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { RunProgress, StreamedEvent } from "@/modules/diamond/hooks/useDiamondRunStream";

const toneClass = (tone: StreamedEvent["tone"]) =>
  tone === "pass"
    ? "text-primary"
    : tone === "fail"
      ? "text-destructive"
      : tone === "refused"
        ? "text-amber-500"
        : "text-muted-foreground";

function ToneIcon({ tone }: { tone: StreamedEvent["tone"] }) {
  const cls = cn("h-3.5 w-3.5 shrink-0", toneClass(tone));
  if (tone === "pass") return <CheckCircle2 className={cls} />;
  if (tone === "fail") return <XCircle className={cls} />;
  if (tone === "refused") return <Ban className={cls} />;
  return <CircleDot className={cls} />;
}

export function LiveRunStream({
  events,
  progress,
  percent,
  live,
  title = "Live stream",
  emptyHint = "Nothing has arrived yet. Start a run and probe outcomes appear here as they settle.",
}: {
  events: StreamedEvent[];
  progress: RunProgress | null;
  percent: number;
  live: boolean;
  title?: string;
  emptyHint?: string;
}) {
  const running = progress?.status === "running";
  return (
    <HtcCard variant="glass" className="p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className={cn("h-4 w-4", live ? "text-primary" : "text-muted-foreground")} />
          <h3 className="text-sm font-semibold">{title}</h3>
        </div>
        <Badge
          variant="outline"
          className={cn(
            "text-[10px]",
            live ? "border-primary/30 bg-primary/15 text-primary" : "border-border/60 bg-muted text-muted-foreground",
          )}
        >
          <span className={cn("mr-1 inline-block h-1.5 w-1.5 rounded-full", live ? "animate-pulse bg-primary" : "bg-muted-foreground")} />
          {live ? "connected" : "not connected"}
        </Badge>
      </div>

      {progress ? (
        <div className="mt-3">
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span>
              {progress.completed ?? 0}
              {progress.planned ? ` / ${progress.planned}` : ""} probes settled
              {progress.requests != null ? ` · ${progress.requests} requests` : ""}
            </span>
            <span className={running ? "text-primary" : ""}>{progress.status ?? "—"}</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className={cn("h-full rounded-full transition-all duration-500", running ? "bg-primary" : "bg-primary/60")}
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
      ) : null}

      <ul className="mt-3 max-h-72 space-y-1.5 overflow-y-auto">
        {events.length === 0 ? (
          <li className="text-[12px] leading-snug text-muted-foreground">{emptyHint}</li>
        ) : (
          events.map((e) => (
            <li key={`${e.id}-${e.at}`} className="flex items-start gap-2 rounded-lg border border-border/50 bg-card/40 px-2.5 py-2">
              <ToneIcon tone={e.tone} />
              <div className="min-w-0">
                <p className={cn("truncate text-[12px] font-medium", toneClass(e.tone))}>{e.label}</p>
                <p className="text-[11px] leading-snug text-muted-foreground">{e.detail}</p>
                <p className="mt-0.5 text-[10px] text-muted-foreground/70">{new Date(e.at).toLocaleTimeString()}</p>
              </div>
            </li>
          ))
        )}
      </ul>
    </HtcCard>
  );
}
