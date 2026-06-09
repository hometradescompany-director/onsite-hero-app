// Intelligence — unified activity feed (latest 25 system events).
import type { SystemEventRow } from "@/modules/steward";

function formatRelative(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  return `${days}d ago`;
}

const PILLAR_DOT: Record<string, string> = {
  operations: "bg-primary",
  intelligence: "bg-info",
  communications: "bg-success",
  strategy: "bg-warning",
  steward: "bg-muted-foreground",
};

export function EventFeed({ events }: { events: SystemEventRow[] }) {
  if (events.length === 0) {
    return (
      <div className="surface rounded-2xl border border-border p-6 text-center text-sm text-muted-foreground">
        <p className="font-medium text-foreground">No system events yet.</p>
        <p className="text-xs mt-1">
          Once pillars start calling <code className="font-mono text-[11px]">emitSystemEvent()</code>,
          activity will stream here in real time.
        </p>
      </div>
    );
  }
  return (
    <ol className="surface rounded-2xl border border-border divide-y divide-border overflow-hidden">
      {events.map((e) => (
        <li key={e.id} className="p-3 flex items-start gap-3">
          <span
            className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${
              PILLAR_DOT[e.pillar] ?? "bg-muted-foreground"
            }`}
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-sm font-mono font-medium truncate">{e.name}</p>
              <p className="text-[10px] text-muted-foreground shrink-0">
                {formatRelative(e.occurred_at)}
              </p>
            </div>
            <p className="text-[11px] text-muted-foreground capitalize">
              {e.pillar}
              {e.cell_kind ? ` · ${e.cell_kind}` : ""}
              {e.cell_id ? ` ${e.cell_id.slice(0, 8)}` : ""}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
