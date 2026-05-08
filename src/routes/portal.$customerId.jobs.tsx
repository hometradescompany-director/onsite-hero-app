import { createFileRoute } from "@tanstack/react-router";
import { useStore, fmtDate, PORTAL_STAGES, type PortalStage } from "@/lib/store";

export const Route = createFileRoute("/portal/$customerId/jobs")({ component: PortalJobs });

function deriveStage(status: string, fallback?: PortalStage): PortalStage {
  if (fallback) return fallback;
  if (status === "Completed" || status === "Invoiced") return "Completed";
  if (status === "In progress") return "Work in progress";
  if (status === "On hold") return "Awaiting weather";
  return "Inspection scheduled";
}

function PortalJobs() {
  const { customerId } = Route.useParams();
  const jobs = useStore((s) => s.jobs.filter((j) => j.customerId === customerId));

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Job tracking</h2>
        <p className="text-xs text-muted-foreground">Real-time progress on every job we're doing for you.</p>
      </div>

      {jobs.length === 0 && <p className="text-sm text-muted-foreground">No jobs scheduled yet.</p>}

      {jobs.map((j) => {
        const stage = deriveStage(j.status, j.portalStage);
        const idx = PORTAL_STAGES.indexOf(stage);
        return (
          <div key={j.id} className="rounded-2xl bg-[var(--surface)] border border-border shadow-card p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{j.category}</p>
                <h3 className="text-sm font-semibold mt-0.5">{j.title}</h3>
                <p className="text-[11px] text-muted-foreground mt-0.5">{fmtDate(j.scheduledFor)}</p>
              </div>
              <span className="text-[11px] font-medium px-2 py-1 rounded-full bg-[var(--accent)] text-[var(--accent-foreground)] whitespace-nowrap">{stage}</span>
            </div>

            <ol className="mt-4 space-y-1">
              {PORTAL_STAGES.map((s, i) => (
                <li key={s} className="flex items-center gap-2.5 text-xs">
                  <span className={`h-2 w-2 rounded-full ${i < idx ? "bg-[var(--success)]" : i === idx ? "bg-[var(--primary)] ring-4 ring-[var(--primary)]/20" : "bg-[var(--muted-foreground)]/30"}`} />
                  <span className={i <= idx ? "text-foreground font-medium" : "text-muted-foreground"}>{s}</span>
                </li>
              ))}
            </ol>
          </div>
        );
      })}
    </div>
  );
}
