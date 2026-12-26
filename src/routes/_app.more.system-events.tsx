// System Events Viewer — virtualized timeline of the Steward `system_events` spine.
// Uses the reusable listRecentSystemEvents server function.

import { pageHead } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageHeader } from "@/components/PageHeader";
import { listRecentSystemEvents, type SystemEventRow } from "@/modules/steward";
import {
  MetricCard, StatusPill, StickyActionBar, SearchBar, FilterBar,
} from "@/components/htc-ui";
import { VirtualTimeline } from "@/components/virtual";
import { Activity, Radio, Bell } from "lucide-react";
import { MessageReceiptsPanel } from "@/components/htc/MessageReceiptsPanel";

export const Route = createFileRoute("/_app/more/system-events")({
  head: () => pageHead("System events", "The event spine: recorded events and message receipts."), component: EventsPage });

const PILLAR_TONE: Record<string, "info" | "success" | "warning" | "danger" | "default"> = {
  operations: "info",
  intelligence: "success",
  communications: "warning",
  strategy: "danger",
  steward: "default",
};

function EventsPage() {
  const fetchEvents = useServerFn(listRecentSystemEvents);
  const [q, setQ] = useState("");
  const [pillar, setPillar] = useState("__all");

  const { data, isLoading, error } = useQuery({
    queryKey: ["system-events", pillar],
    queryFn: () => fetchEvents({ data: { limit: 200, pillar: pillar === "__all" ? undefined : pillar } }),
    staleTime: 15_000,
    refetchInterval: 30_000,
  });
  const events = data?.events ?? [];

  const pillarOptions = useMemo(() => {
    const set = new Set<string>();
    for (const e of events) set.add(e.pillar);
    return [{ value: "__all", label: "All pillars", count: events.length }, ...Array.from(set).sort().map((p) => ({ value: p, label: p }))];
  }, [events]);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return events;
    return events.filter((e) => `${e.name} ${e.pillar} ${e.cell_kind ?? ""}`.toLowerCase().includes(t));
  }, [events, q]);

  return (
    <div className="pb-16">
      <PageHeader title="System Events" subtitle="Steward spine · live" back="/more" />
      <div className="px-4 pt-4 space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <MetricCard label="Recent events" value={events.length} icon={<Activity className="h-4 w-4" />} tone="info" />
          <MetricCard label="Pillars" value={pillarOptions.length - 1} icon={<Radio className="h-4 w-4" />} />
          <MetricCard label="Filtered" value={filtered.length} icon={<Bell className="h-4 w-4" />} />
        </div>

        <MessageReceiptsPanel />

        <StickyActionBar>
          <div className="space-y-2">
            <SearchBar value={q} onChange={setQ} placeholder="Search event name…" />
            <FilterBar options={pillarOptions} value={pillar} onChange={setPillar} />
          </div>
        </StickyActionBar>

        <VirtualTimeline<SystemEventRow>
          items={filtered}
          getKey={(e) => e.id}
          estimateSize={64}
          height="65vh"
          loading={isLoading}
          error={error}
          emptyTitle="Nothing recent"
          emptyDescription="System events will stream here as pillars emit them."
          renderItem={(e) => <EventRow e={e} />}
        />
      </div>
    </div>
  );
}

function EventRow({ e }: { e: SystemEventRow }) {
  const tone = PILLAR_TONE[e.pillar] ?? "default";
  return (
    <div className="surface rounded-xl border border-border px-3 py-2.5 flex items-start gap-3">
      <StatusPill tone={tone}>{e.pillar}</StatusPill>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm font-mono font-medium truncate">{e.name}</p>
          <p className="text-[10px] text-muted-foreground shrink-0 tabular-nums">{relTime(e.occurred_at)}</p>
        </div>
        <p className="text-[11px] text-muted-foreground truncate">
          {e.cell_kind ?? "—"}{e.cell_id ? ` · ${e.cell_id.slice(0, 8)}` : ""}
        </p>
      </div>
    </div>
  );
}

function relTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.round(diff / 60_000);
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.round(h / 24);
  return `${d}d`;
}
