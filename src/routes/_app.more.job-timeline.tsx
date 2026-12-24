// Job Timeline — virtualized cross-job event timeline built on system_events.
// One row per event, semantic tone by name (accepted/completed/paid → success,
// warnings → warning, failures → danger). Useful as an ops dashboard and as
// a source for future AI summarisation.

import { pageHead } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageHeader } from "@/components/PageHeader";
import {
  listJobTimeline, type JobTimelineEntry,
} from "@/modules/jobs/lib/timeline.functions";
import {
  MetricCard, TimelineItem, StickyActionBar, SearchBar, FilterBar,
} from "@/components/htc-ui";
import { VirtualTimeline } from "@/components/virtual";
import { Activity, CheckCircle2, AlertTriangle, Zap } from "lucide-react";

export const Route = createFileRoute("/_app/more/job-timeline")({
  head: () => pageHead("Job timeline", "Timeline of job events across a chosen date range."), component: JobTimelinePage });

const RANGE_OPTIONS = [
  { value: "7", label: "7d" },
  { value: "30", label: "30d" },
  { value: "90", label: "90d" },
  { value: "180", label: "180d" },
] as const;

function fmtTime(iso: string): string {
  try { return new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }); }
  catch { return iso; }
}

function JobTimelinePage() {
  const fetchTimeline = useServerFn(listJobTimeline);
  const [q, setQ] = useState("");
  const [days, setDays] = useState<string>("30");

  const { data, isLoading, error } = useQuery({
    queryKey: ["job-timeline", days],
    queryFn: () => fetchTimeline({ data: { since_days: Number(days), limit: 500 } }),
    staleTime: 30_000,
  });

  const entries = data?.entries ?? [];
  const filtered = useMemo(() => {
    if (!q.trim()) return entries;
    const s = q.toLowerCase();
    return entries.filter((e) =>
      [e.label, e.name, e.job_title, e.pillar, e.cell_kind, e.detail]
        .filter(Boolean).some((v) => String(v).toLowerCase().includes(s)),
    );
  }, [entries, q]);

  const stats = useMemo(() => {
    const total = filtered.length;
    const success = filtered.filter((e) => e.tone === "success").length;
    const warnings = filtered.filter((e) => e.tone === "warning" || e.tone === "danger").length;
    const communications = filtered.filter((e) => e.cell_kind === "communication").length;
    return { total, success, warnings, communications };
  }, [filtered]);

  return (
    <div className="pb-16">
      <PageHeader title="Job Timeline" subtitle="Every event across jobs, quotes, invoices & comms" back="/more" />
      <div className="px-4 pt-4 space-y-4">
        <div className="grid grid-cols-4 gap-2">
          <MetricCard label="Events" value={stats.total} icon={<Activity className="h-4 w-4" />} tone="info" />
          <MetricCard label="Completed" value={stats.success} icon={<CheckCircle2 className="h-4 w-4" />} tone="success" />
          <MetricCard label="Warnings" value={stats.warnings} icon={<AlertTriangle className="h-4 w-4" />} tone={stats.warnings ? "warning" : "default"} />
          <MetricCard label="Comms" value={stats.communications} icon={<Zap className="h-4 w-4" />} tone="default" />
        </div>

        <StickyActionBar>
          <div className="space-y-2">
            <SearchBar value={q} onChange={setQ} placeholder="Search events, jobs, comms…" />
            <FilterBar
              options={RANGE_OPTIONS.map((r) => ({ value: r.value, label: r.label }))}
              value={days}
              onChange={setDays}
            />
          </div>
        </StickyActionBar>

        <VirtualTimeline<JobTimelineEntry>
          items={filtered}
          getKey={(e) => e.id}
          estimateSize={72}
          height="62vh"
          loading={isLoading}
          error={error}
          emptyTitle="No events in this window"
          emptyDescription="Try widening the range or clearing the search."
          renderItem={(e) => (
            <TimelineItem
              time={fmtTime(e.at)}
              title={e.label}
              subtitle={[e.job_title, e.cell_kind].filter(Boolean).join(" · ") || e.pillar}
              tone={e.tone}
            >
              {e.detail && <span className="text-xs text-muted-foreground">{e.detail}</span>}
            </TimelineItem>
          )}
        />
        {/* TODO(ai): CommandPalette actions — "Summarise this week", "Explain warning cluster". */}
      </div>
    </div>
  );
}
