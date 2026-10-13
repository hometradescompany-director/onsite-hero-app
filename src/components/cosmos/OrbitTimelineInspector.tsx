import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Orbit, X } from "lucide-react";
import { getOrbitTimeline } from "@/lib/cosmos-orbit-events.functions";
import type { CosmosOrbit } from "@/modules/cosmos";

const RANGES: Array<{ label: string; hours: number }> = [
  { label: "24h", hours: 24 },
  { label: "7d", hours: 168 },
  { label: "30d", hours: 720 },
  { label: "90d", hours: 2160 },
];

const chip = (active: boolean) =>
  `shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
    active
      ? "gradient-primary border-transparent text-primary-foreground"
      : "border-border text-muted-foreground hover:text-foreground"
  }`;

function ago(iso: string) {
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (mins < 60) return `${mins}m ago`;
  if (mins < 1440) return `${Math.round(mins / 60)}h ago`;
  return `${Math.round(mins / 1440)}d ago`;
}

interface Props {
  orbit: CosmosOrbit;
  onClose: () => void;
}

export function OrbitTimelineInspector({ orbit, onClose }: Props) {
  const [hours, setHours] = useState(168);
  const [typeFilter, setTypeFilter] = useState<string | null>(null);
  const [domainFilter, setDomainFilter] = useState<string | null>(null);

  const fetchTimeline = useServerFn(getOrbitTimeline);
  const { data, isFetching, isError } = useQuery({
    queryKey: ["cosmos", "orbit", orbit.id, hours, domainFilter],
    queryFn: () =>
      fetchTimeline({
        data: {
          prefixes: orbit.eventPrefixes,
          domainIds: domainFilter ? [domainFilter] : [],
          sinceHours: hours,
          limit: 200,
        },
      }),
    staleTime: 30_000,
  });

  const events = useMemo(
    () => (data?.events ?? []).filter((e) => !typeFilter || e.name === typeFilter),
    [data, typeFilter],
  );

  const peak = Math.max(1, ...(data?.buckets ?? []).map((b) => b.count));

  return (
    <div className="surface rounded-2xl border border-border p-4 space-y-3">
      <div className="flex items-start gap-2">
        <Orbit className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            {orbit.kind === "constellation"
              ? "Constellation · cross-domain subscription"
              : "Orbit · event timeline"}
          </p>
          <h2 className="truncate text-base font-semibold">{orbit.label}</h2>
          <p className="text-[11px] text-muted-foreground">{orbit.description}</p>
        </div>
        <button
          onClick={onClose}
          aria-label="Close orbit inspector"
          className="rounded-lg p-1 text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* time range */}
      <div className="flex gap-1.5 overflow-x-auto pb-0.5">
        {RANGES.map((r) => (
          <button
            key={r.hours}
            onClick={() => setHours(r.hours)}
            aria-pressed={hours === r.hours}
            className={chip(hours === r.hours)}
          >
            {r.label}
          </button>
        ))}
      </div>

      {/* subscribed domain */}
      {orbit.domainIds.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          <button onClick={() => setDomainFilter(null)} className={chip(!domainFilter)}>
            All domains
          </button>
          {orbit.domainIds.map((d) => (
            <button
              key={d}
              onClick={() => setDomainFilter(domainFilter === d ? null : d)}
              className={chip(domainFilter === d)}
            >
              {d}
            </button>
          ))}
        </div>
      )}

      {/* event type */}
      {(data?.eventTypes.length ?? 0) > 0 && (
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          <button onClick={() => setTypeFilter(null)} className={chip(!typeFilter)}>
            All types
          </button>
          {data!.eventTypes.slice(0, 12).map((t) => (
            <button
              key={t.name}
              onClick={() => setTypeFilter(typeFilter === t.name ? null : t.name)}
              className={chip(typeFilter === t.name)}
            >
              <span className="font-mono">{t.name}</span> · {t.count}
            </button>
          ))}
        </div>
      )}

      {/* per-day traffic */}
      {(data?.buckets.length ?? 0) > 0 && (
        <div className="flex h-12 items-end gap-0.5">
          {data!.buckets.map((b) => (
            <div
              key={b.day}
              title={`${b.day} · ${b.count}`}
              className="flex-1 rounded-t bg-primary/60"
              style={{ height: `${Math.max(6, (b.count / peak) * 100)}%` }}
            />
          ))}
        </div>
      )}

      {data?.matter && (
        <div className="rounded-xl border border-border bg-background/40 px-3 py-2">
          <p className="text-[10px] uppercase tracking-widest text-primary">Event matter · read projection</p>
          <p className="text-xs text-muted-foreground">{data.matter.atoms.length} atoms · {data.matter.subjectGroups.length} subject groups</p>
          <p className="text-[10px] text-muted-foreground">Subject membership is not causation. Recording times and causal links are not selected by this source.</p>
        </div>
      )}

      {/* the timeline */}
      <div className="max-h-72 overflow-y-auto">
        {isError ? (
          <p className="py-6 text-center text-xs text-muted-foreground">
            The event spine is unreachable right now.
          </p>
        ) : isFetching && !data ? (
          <p className="py-6 text-center text-xs text-muted-foreground">
            Reading the spine…
          </p>
        ) : events.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted-foreground">
            Nothing has travelled this orbit in the selected window.
            {orbit.eventPrefixes.length === 0 &&
              " This orbit declares no event prefixes yet."}
          </p>
        ) : (
          <ol className="relative space-y-2 border-l border-border pl-3">
            {events.map((e) => (
              <li key={e.id} data-event-atom={e.id} className="relative">
                <span className="absolute -left-[17px] top-2 h-1.5 w-1.5 rounded-full bg-primary" />
                <div className="rounded-xl border border-border bg-background/40 px-3 py-2">
                  <p className="flex items-baseline justify-between gap-2">
                    <span className="truncate font-mono text-[11px] font-semibold">
                      {e.name}
                    </span>
                    <span className="shrink-0 text-[10px] text-muted-foreground">
                      {ago(e.occurred_at)}
                    </span>
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    {e.pillar}
                    {e.cell_kind ? ` · ${e.cell_kind}` : ""}
                    {e.cell_id ? ` · ${e.cell_id.slice(0, 8)}` : ""}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>

      <p className="text-[10px] text-muted-foreground">
        {orbit.eventPrefixes.length > 0
          ? `Traffic: ${orbit.eventPrefixes.join(", ")}`
          : "No declared traffic"}
        {data?.truncated && " · showing the most recent 200"}
      </p>
    </div>
  );
}

