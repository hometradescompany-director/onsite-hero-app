import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Suspense } from "react";
import { getCustomerPortalJobs } from "@/modules/customer-portal/lib/portal.functions";

export const Route = createFileRoute("/portal/c/$token/jobs")({
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  component: () => (
    <Suspense fallback={<div className="text-sm text-muted-foreground">Loading…</div>}>
      <JobsList />
    </Suspense>
  ),
});

const fmtDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—";

function JobsList() {
  const { token } = Route.useParams();
  const load = useServerFn(getCustomerPortalJobs);
  const jobs = useSuspenseQuery({
    queryKey: ["portal-jobs", token],
    queryFn: () => load({ data: { token } }),
    staleTime: 30_000,
  }).data ?? [];

  if (!jobs.length) {
    return <p className="text-sm text-muted-foreground">No jobs on record yet.</p>;
  }

  return (
    <ul className="space-y-3">
      {jobs.map((j) => (
        <li key={j.id} className="rounded-2xl border border-border bg-[var(--surface)] p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">{j.title}</p>
              {j.category && <p className="text-[11px] text-muted-foreground mt-0.5">{j.category}</p>}
              {j.description && <p className="text-xs mt-2">{j.description}</p>}
            </div>
            <span className="text-[11px] rounded-full px-2 py-0.5 bg-[var(--muted)] whitespace-nowrap">
              {j.portal_stage ?? j.status}
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground mt-3">
            Scheduled: {fmtDate(j.scheduled_at)}
            {j.completed_at && <> · Completed: {fmtDate(j.completed_at)}</>}
          </p>
        </li>
      ))}
    </ul>
  );
}
