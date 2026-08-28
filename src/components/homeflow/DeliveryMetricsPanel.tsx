// Admin delivery-health dashboard for the Atlas ↔ HomeFlow bridge.
// Presentation only: every number arrives pre-aggregated and redacted from
// the server metrics projection.
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { HtcCard } from "@/components/htc/HtcCard";
import { Button } from "@/components/ui/button";
import { getHomeflowDeliveryMetrics } from "@/modules/integration/homeflow/health.functions";

const WINDOWS = [
  { label: "6h", minutes: 360, bucket: 30 },
  { label: "24h", minutes: 1440, bucket: 60 },
  { label: "7d", minutes: 10080, bucket: 360 },
];

function pct(rate: number | null): string {
  return rate === null ? "—" : `${(rate * 100).toFixed(1)}%`;
}

function ms(value: number | null): string {
  if (value === null) return "—";
  return value >= 1000 ? `${(value / 1000).toFixed(2)}s` : `${value}ms`;
}

function Breakdown({ title, rows }: { title: string; rows: any[] }) {
  return (
    <div>
      <div className="mb-1.5 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{title}</div>
      <ul className="space-y-1.5">
        {rows.map((r) => (
          <li key={r.key} className="rounded-md border border-border/60 p-2 text-[10px]">
            <div className="flex items-baseline justify-between gap-2">
              <span className="truncate font-medium">{r.key}</span>
              <span className="num text-[11px] font-semibold">{pct(r.successRate)}</span>
            </div>
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${Math.round((r.successRate ?? 0) * 100)}%` }}
              />
            </div>
            <div className="mt-1 text-muted-foreground">
              {r.total} total · {r.delivered} delivered · {r.failed} failed · {r.deadLettered} dead-letter ·{" "}
              {r.pending} in flight
            </div>
            <div className="text-muted-foreground">
              ack p50 {ms(r.latency.p50Ms)} · p90 {ms(r.latency.p90Ms)} · p99 {ms(r.latency.p99Ms)} (
              {r.latency.count} samples)
            </div>
          </li>
        ))}
        {rows.length === 0 && <li className="text-[10px] text-muted-foreground">No deliveries in this window.</li>}
      </ul>
    </div>
  );
}

export function DeliveryMetricsPanel() {
  const fetchMetrics = useServerFn(getHomeflowDeliveryMetrics);
  const [windowIndex, setWindowIndex] = useState(1);
  const chosen = WINDOWS[windowIndex]!;

  const metrics = useQuery({
    queryKey: ["homeflow-delivery-metrics", chosen.minutes, chosen.bucket],
    queryFn: () => fetchMetrics({ data: { windowMinutes: chosen.minutes, bucketMinutes: chosen.bucket } }),
    retry: false,
  });

  const data = metrics.data as any;
  const peak = Math.max(1, ...((data?.failureBuckets ?? []).map((b: any) => b.blocked) as number[]));

  return (
    <HtcCard variant="quiet" className="p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="text-[11px] font-semibold">Delivery health</div>
        <div className="flex gap-1">
          {WINDOWS.map((w, i) => (
            <Button
              key={w.label}
              size="sm"
              variant={i === windowIndex ? "default" : "outline"}
              className="h-6 px-2 text-[10px]"
              onClick={() => setWindowIndex(i)}
            >
              {w.label}
            </Button>
          ))}
        </div>
      </div>

      {metrics.isLoading && <p className="text-[10px] text-muted-foreground">Aggregating delivery metrics…</p>}
      {metrics.isError && (
        <p className="text-[10px] text-muted-foreground">Delivery metrics are visible to administrators only.</p>
      )}

      {data && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2 text-[11px]">
            <div className="rounded-md border border-border/60 p-2">
              <div className="text-[10px] text-muted-foreground">success rate</div>
              <div className="num text-sm font-semibold">{pct(data.totals.successRate)}</div>
            </div>
            <div className="rounded-md border border-border/60 p-2">
              <div className="text-[10px] text-muted-foreground">ack p90</div>
              <div className="num text-sm font-semibold">{ms(data.totals.latency.p90Ms)}</div>
            </div>
            <div className="rounded-md border border-border/60 p-2">
              <div className="text-[10px] text-muted-foreground">blocked</div>
              <div className="num text-sm font-semibold">{data.totals.failed + data.totals.deadLettered}</div>
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              Blocked &amp; dead-letter over time
            </div>
            {data.failureBuckets.length === 0 ? (
              <p className="text-[10px] text-muted-foreground">No blocked deliveries in this window.</p>
            ) : (
              <div className="flex h-16 items-end gap-1">
                {data.failureBuckets.map((b: any) => (
                  <div key={b.bucketStart} className="flex-1 min-w-[6px]" title={`${b.bucketStart} · blocked ${b.blocked} · dead-letter ${b.deadLettered}`}>
                    <div
                      className="w-full rounded-t bg-destructive/70"
                      style={{ height: `${Math.round((b.deadLettered / peak) * 56)}px` }}
                    />
                    <div
                      className="w-full rounded-b bg-warning/60"
                      style={{ height: `${Math.round(((b.blocked - b.deadLettered) / peak) * 56)}px` }}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <Breakdown title="Per tenant" rows={data.byTenant} />
          <Breakdown title="Per event type" rows={data.byEventType} />

          <p className="text-[10px] text-muted-foreground">
            {data.sampleSize} deliveries in the last {data.windowMinutes / 60}h · {data.bucketMinutes}-minute buckets ·
            latency measured from event creation to acknowledged delivery. No payloads, headers or credentials are read
            by this view.
          </p>
        </div>
      )}
    </HtcCard>
  );
}
