// Device Events Console — recent liveness transitions, per device.
//
// The Devices Console shows *what each device is now*. This surface shows
// *how it got there*: every device.stale / device.silent emission the sweep
// wrote to the spine, grouped under the device that decayed, selectable by
// the from→to edge it travelled.
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageHeader } from "@/components/PageHeader";
import { HtcCard, MetricCard, SectionHeader, LivePulse } from "@/components/htc";
import { Activity, ArrowRight, Bell, Cpu, Radio, History } from "lucide-react";
import {
  listDeviceDecayAudit,
  formatAge,
  filterTransitions,
  groupTransitionsByDevice,
  summariseEdges,
  serverRungFor,
  LIVENESS_LABELS,
  TRANSITION_FROM_STATES,
  TRANSITION_TO_STATES,
  type DecayAuditEntry,
  type TransitionFilter,
  type TransitionFrom,
  type TransitionTo,
} from "@/modules/devices";

export const Route = createFileRoute("/_app/more/device-events")({
  component: DeviceEventsConsole,
  head: () => ({
    meta: [
      { title: "Device Events Console — Atlas Hub" },
      {
        name: "description",
        content:
          "Recent device liveness transitions on the Atlas event spine, grouped per device and filterable by from and to freshness state.",
      },
      { property: "og:title", content: "Device Events Console — Atlas Hub" },
      {
        property: "og:description",
        content: "Every device.stale and device.silent transition, per device, filterable by freshness edge.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const RUNG_TONE: Record<string, string> = {
  idle: "bg-sky-500/15 text-sky-400 border-sky-500/30",
  stale: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  silent: "bg-red-500/15 text-red-400 border-red-500/30",
  unknown: "bg-muted text-muted-foreground border-border",
};

function tone(rung: string | null) {
  return RUNG_TONE[rung ?? "unknown"] ?? RUNG_TONE['unknown'];
}

function label(rung: string | null) {
  return LIVENESS_LABELS[(rung ?? "unknown") as keyof typeof LIVENESS_LABELS] ?? rung ?? "Unknown";
}

function stamp(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function FilterRow({
  title,
  options,
  active,
  onSelect,
}: {
  title: string;
  options: readonly string[];
  active: string;
  onSelect: (value: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-[11px] uppercase tracking-wide text-muted-foreground">{title}</span>
      {["all", ...options].map((option) => (
        <button
          key={option}
          onClick={() => onSelect(option)}
          className={`rounded-full border px-3 py-1 text-xs transition ${
            active === option
              ? "border-primary/40 bg-primary/15 text-primary"
              : "border-border bg-background/40 text-muted-foreground hover:text-foreground"
          }`}
        >
          {option === "all" ? "Any" : label(option)}
        </button>
      ))}
    </div>
  );
}

function DeviceEventsConsole() {
  const fetchAudit = useServerFn(listDeviceDecayAudit);
  const [filter, setFilter] = useState<TransitionFilter>({ from: "all", to: "all" });

  // The `to` rung narrows the read at the spine; `from` is a pure selection
  // over what came back, so switching it never costs a round trip.
  const rung = serverRungFor(filter);
  const audit = useQuery({
    queryKey: ["devices.transition-log", rung],
    queryFn: () => fetchAudit({ data: { rung, limit: 200 } }),
    refetchInterval: 60_000,
    staleTime: 30_000,
  });

  const entries = useMemo(
    () => (audit.data?.entries ?? []) as DecayAuditEntry[],
    [audit.data],
  );
  const selected = useMemo(() => filterTransitions(entries, filter), [entries, filter]);
  const groups = useMemo(() => groupTransitionsByDevice(selected), [selected]);
  const edges = useMemo(() => summariseEdges(selected), [selected]);

  const staleCount = selected.filter((e) => e.rung === "stale").length;
  const silentCount = selected.filter((e) => e.rung === "silent").length;

  return (
    <div className="pb-16">
      <PageHeader
        title="Device Events"
        subtitle="Liveness transitions per device · device.stale · device.silent"
        back="/more"
        right={<LivePulse />}
      />

      <div className="grid grid-cols-2 gap-3 px-4 lg:grid-cols-4">
        <MetricCard label="Transitions" value={String(selected.length)} icon={Activity} />
        <MetricCard label="Devices affected" value={String(groups.length)} icon={Cpu} />
        <MetricCard label="Into stale" value={String(staleCount)} icon={Radio} />
        <MetricCard label="Into silent" value={String(silentCount)} icon={Bell} />
      </div>

      <div className="px-4 pt-6">
        <SectionHeader
          eyebrow="Read from the event spine — the sweep owns the record"
          title="Filter by freshness edge"
        />
      </div>

      <div className="space-y-2 px-4 pb-4">
        <FilterRow
          title="From"
          options={TRANSITION_FROM_STATES}
          active={filter.from}
          onSelect={(value) => setFilter((prev) => ({ ...prev, from: value as TransitionFrom | "all" }))}
        />
        <FilterRow
          title="To"
          options={TRANSITION_TO_STATES}
          active={filter.to}
          onSelect={(value) => setFilter((prev) => ({ ...prev, to: value as TransitionTo | "all" }))}
        />
        {edges.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {edges.map((e) => (
              <span
                key={e.edge}
                className="rounded-full border border-border bg-background/40 px-2 py-0.5 text-[11px] text-muted-foreground"
              >
                {e.edge} · {e.count}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-3 px-4">
        {audit.isLoading && (
          <HtcCard>
            <p className="p-4 text-sm text-muted-foreground">Reading the transition record…</p>
          </HtcCard>
        )}

        {!audit.isLoading && groups.length === 0 && (
          <HtcCard>
            <div className="p-6 text-center">
              <History className="mx-auto mb-3 h-6 w-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                No transitions match this edge. The sweep writes here the moment a device crosses into stale or silent.
              </p>
              <Link
                to="/more/devices"
                className="mt-3 inline-block text-xs text-primary underline-offset-4 hover:underline"
              >
                Open the Devices Console
              </Link>
            </div>
          </HtcCard>
        )}

        {groups.map((group) => (
          <HtcCard key={group.key}>
            <div className="flex flex-col gap-3 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {group.deviceName ?? group.deviceKey ?? "Unattributed device"}
                  </p>
                  <p className="truncate font-mono text-xs text-muted-foreground">
                    {group.deviceKey ?? group.deviceCellId ?? "no device id on event"}
                    {group.deviceKind ? ` · ${group.deviceKind}` : ""}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[11px] text-muted-foreground">
                    {group.counts.total} transition{group.counts.total === 1 ? "" : "s"}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {group.counts.stale} stale · {group.counts.silent} silent
                  </p>
                </div>
              </div>

              <ul className="space-y-2 border-t border-border/60 pt-3">
                {group.transitions.map((entry) => (
                  <li key={entry.eventId} className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full border px-2 py-0.5 text-[11px] ${tone(entry.from)}`}>
                        {label(entry.from)}
                      </span>
                      <ArrowRight className="h-3 w-3 text-muted-foreground" />
                      <span className={`rounded-full border px-2 py-0.5 text-[11px] ${tone(entry.rung)}`}>
                        {label(entry.rung)}
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground">{entry.name}</span>
                      <span className="ml-auto text-[11px] text-muted-foreground">{stamp(entry.occurredAt)}</span>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                      <span>Quiet for {formatAge(entry.ageSeconds)}</span>
                      {entry.overdueFactor !== null && <span>{entry.overdueFactor}× overdue</span>}
                      {entry.lastSeenAt && <span>Last seen {stamp(entry.lastSeenAt)}</span>}
                      <span>
                        {entry.subscribers.length} subscriber{entry.subscribers.length === 1 ? "" : "s"} notified
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </HtcCard>
        ))}
      </div>
    </div>
  );
}
