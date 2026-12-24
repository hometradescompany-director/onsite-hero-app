import { pageHead } from "@/lib/site";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useStore, customerById, fmtDate, fmtTime, fmtMoney, JOB_STATUSES, store, type JobStatus } from "@/lib/store";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge, toneForJob } from "@/components/StatusBadge";
import { FloatingAddButton } from "@/components/FloatingAddButton";
import { Calendar, Hammer } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/jobs/")({
  head: () => pageHead("Jobs", "Browse and filter jobs by status, customer and schedule in Atlas."), component: JobsPage });

function JobsPage() {
  const jobs = useStore((s) => s.jobs);
  const [filter, setFilter] = useState<JobStatus | "All">("All");
  const list = filter === "All" ? jobs : jobs.filter((j) => j.status === filter);
  const sorted = [...list].sort((a, b) => a.scheduledFor - b.scheduledFor);

  return (
    <div>
      <PageHeader title="Jobs" subtitle={`${jobs.length} total`} />
      <div className="px-4 pt-3">
        <div className="flex gap-2 overflow-x-auto -mx-4 px-4 pb-3 no-scrollbar">
          {(["All", ...JOB_STATUSES] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f as any)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition ${
                filter === f ? "gradient-primary text-primary-foreground border-transparent shadow-glow" : "bg-secondary text-secondary-foreground border-border"
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <div className="space-y-2">
          {sorted.map((job) => {
            const c = customerById(job.customerId);
            const cycle = (e: React.MouseEvent) => {
              e.preventDefault();
              const idx = JOB_STATUSES.indexOf(job.status);
              const next = JOB_STATUSES[(idx + 1) % JOB_STATUSES.length] as JobStatus;
              const from = job.status;
              store.set((s) => ({ ...s, jobs: s.jobs.map((j) => j.id === job.id ? { ...j, status: next } : j) }));
              import("@/modules/steward").then(({ recordEvent }) => {
                const name = next === "Scheduled" ? "job.scheduled" : next === "In progress" ? "job.started" : next === "Completed" ? "job.completed" : "job.status_changed";
                recordEvent({ name, pillar: "operations", cellKind: "job", cellId: job.id, payload: { from, to: next } });
              });
            };
            const depositOutstanding = Math.max(0, job.depositRequired - job.depositReceived);
            return (
              <Link to="/jobs/$id" params={{ id: job.id }} key={job.id} className="block surface rounded-2xl p-3.5 border border-border shadow-card">
                <div className="flex items-start gap-3">
                  <div className="grid place-items-center h-11 w-11 rounded-xl bg-accent shrink-0"><Hammer className="h-5 w-5" /></div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-[15px] truncate">{job.title}</p>
                      <button onClick={cycle}><StatusBadge tone={toneForJob(job.status)}>{job.status}</StatusBadge></button>
                    </div>
                    <p className="text-xs text-muted-foreground truncate">{c?.name} · {c?.address}</p>
                    <div className="flex items-center gap-3 mt-1.5 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1"><Calendar className="h-3 w-3" />{fmtDate(job.scheduledFor)} · {fmtTime(job.scheduledFor)}</span>
                      <span>·</span>
                      <span>{job.category}</span>
                    </div>
                    {depositOutstanding > 0 && (
                      <p className="text-[11px] text-warning mt-1">Deposit outstanding: {fmtMoney(depositOutstanding)}</p>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
      <FloatingAddButton label="Add job" onClick={() => toast.info("Manual job entry: open from a customer record or convert a won quote.")} />
    </div>
  );
}
