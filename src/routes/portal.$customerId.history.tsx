import { createFileRoute } from "@tanstack/react-router";
import { useStore, fmtDate } from "@/lib/store";

export const Route = createFileRoute("/portal/$customerId/history")({ component: PortalHistory });

function PortalHistory() {
  const { customerId } = Route.useParams();
  const records = useStore((s) =>
    [...s.maintenance.filter((m) => m.customerId === customerId)].sort((a, b) => b.servicedAt - a.servicedAt),
  );

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Maintenance history</h2>
        <p className="text-xs text-muted-foreground">Everything we've serviced for your home.</p>
      </div>

      {records.length === 0 && <p className="text-sm text-muted-foreground">No service history yet.</p>}

      <ol className="relative pl-5 space-y-4 before:content-[''] before:absolute before:left-1.5 before:top-1 before:bottom-1 before:w-px before:bg-border">
        {records.map((r) => (
          <li key={r.id} className="relative">
            <span className="absolute -left-5 top-1.5 h-3 w-3 rounded-full gradient-primary ring-4 ring-[var(--background)]" />
            <div className="rounded-2xl bg-[var(--surface)] border border-border p-3 shadow-card">
              <div className="flex items-center justify-between">
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{r.category}</p>
                <p className="text-[11px] text-muted-foreground">{fmtDate(r.servicedAt)}</p>
              </div>
              <p className="text-sm font-semibold mt-0.5">{r.title}</p>
              {r.detail && <p className="text-xs text-muted-foreground mt-1">{r.detail}</p>}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
