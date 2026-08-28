/**
 * Delivery metrics projection — pure, redacted, deterministic.
 *
 * Aggregates outbox rows into admin-visible health metrics:
 *   • per-tenant and per-event_type delivery success rate
 *   • blocked / dead-letter counts bucketed over time
 *   • acknowledgement latency percentiles (created_at → delivered_at)
 *
 * Never touches envelope bodies, credentials, headers or error detail text.
 * Tenant references are already opaque refs from the registry; nothing here
 * dereferences them into identities.
 */

export interface DeliveryMetricRow {
  event_type: string;
  tenant_ref: string | null;
  status: string;
  attempt_count?: number | null;
  created_at: string;
  delivered_at?: string | null;
  updated_at: string;
}

export interface DeliveryBreakdown {
  key: string;
  total: number;
  delivered: number;
  failed: number;
  deadLettered: number;
  pending: number;
  refused: number;
  /** delivered / (delivered + failed + dead_letter); null when nothing terminal yet. */
  successRate: number | null;
  latency: LatencySummary;
}

export interface LatencySummary {
  count: number;
  p50Ms: number | null;
  p90Ms: number | null;
  p99Ms: number | null;
  maxMs: number | null;
}

export interface FailureBucket {
  /** ISO timestamp of the bucket start. */
  bucketStart: string;
  blocked: number;
  deadLettered: number;
}

export interface DeliveryMetrics {
  windowMinutes: number;
  bucketMinutes: number;
  totals: DeliveryBreakdown;
  byTenant: DeliveryBreakdown[];
  byEventType: DeliveryBreakdown[];
  failureBuckets: FailureBucket[];
  sampleSize: number;
}

export const UNATTRIBUTED_TENANT = "unattributed";

const TERMINAL_FAILURE = new Set(["failed", "dead_letter"]);

function safeTime(value: string | null | undefined): number | null {
  if (!value) return null;
  const t = Date.parse(value);
  return Number.isFinite(t) ? t : null;
}

/** Nearest-rank percentile over an ascending numeric array. */
export function percentile(sortedAsc: number[], p: number): number | null {
  if (sortedAsc.length === 0) return null;
  const rank = Math.ceil((p / 100) * sortedAsc.length);
  const index = Math.min(sortedAsc.length - 1, Math.max(0, rank - 1));
  return sortedAsc[index] ?? null;
}

export function summariseLatency(samplesMs: number[]): LatencySummary {
  const sorted = [...samplesMs].filter((n) => Number.isFinite(n) && n >= 0).sort((a, b) => a - b);
  return {
    count: sorted.length,
    p50Ms: percentile(sorted, 50),
    p90Ms: percentile(sorted, 90),
    p99Ms: percentile(sorted, 99),
    maxMs: sorted.length ? (sorted[sorted.length - 1] as number) : null,
  };
}

function emptyBreakdown(key: string): DeliveryBreakdown & { _latency: number[] } {
  return {
    key,
    total: 0,
    delivered: 0,
    failed: 0,
    deadLettered: 0,
    pending: 0,
    refused: 0,
    successRate: null,
    latency: summariseLatency([]),
    _latency: [],
  };
}

function accumulate(bucket: DeliveryBreakdown & { _latency: number[] }, row: DeliveryMetricRow): void {
  bucket.total += 1;
  switch (row.status) {
    case "delivered":
      bucket.delivered += 1;
      break;
    case "failed":
      bucket.failed += 1;
      break;
    case "dead_letter":
      bucket.deadLettered += 1;
      break;
    case "refused":
      bucket.refused += 1;
      break;
    default:
      bucket.pending += 1;
  }
  const created = safeTime(row.created_at);
  const delivered = safeTime(row.delivered_at ?? null);
  if (row.status === "delivered" && created !== null && delivered !== null && delivered >= created) {
    bucket._latency.push(delivered - created);
  }
}

function finalise(bucket: DeliveryBreakdown & { _latency: number[] }): DeliveryBreakdown {
  const terminal = bucket.delivered + bucket.failed + bucket.deadLettered;
  const { _latency, ...rest } = bucket;
  return {
    ...rest,
    successRate: terminal === 0 ? null : Number((bucket.delivered / terminal).toFixed(4)),
    latency: summariseLatency(_latency),
  };
}

function bucketStartMs(ms: number, bucketMinutes: number): number {
  const size = bucketMinutes * 60_000;
  return Math.floor(ms / size) * size;
}

export interface MetricsOptions {
  now?: Date;
  windowMinutes?: number;
  bucketMinutes?: number;
}

/**
 * Build the full metric projection. Rows outside the window are ignored so
 * the dashboard reflects a bounded, comparable period.
 */
export function projectDeliveryMetrics(
  rows: DeliveryMetricRow[],
  options: MetricsOptions = {},
): DeliveryMetrics {
  const now = options.now ?? new Date();
  const windowMinutes = options.windowMinutes ?? 24 * 60;
  const bucketMinutes = options.bucketMinutes ?? 60;
  const windowStart = now.getTime() - windowMinutes * 60_000;

  const inWindow = rows.filter((row) => {
    const t = safeTime(row.updated_at) ?? safeTime(row.created_at);
    return t !== null && t >= windowStart && t <= now.getTime();
  });

  const totals = emptyBreakdown("all");
  const tenants = new Map<string, DeliveryBreakdown & { _latency: number[] }>();
  const eventTypes = new Map<string, DeliveryBreakdown & { _latency: number[] }>();
  const buckets = new Map<number, FailureBucket>();

  for (const row of inWindow) {
    accumulate(totals, row);

    const tenantKey = row.tenant_ref && row.tenant_ref.trim() !== "" ? row.tenant_ref : UNATTRIBUTED_TENANT;
    if (!tenants.has(tenantKey)) tenants.set(tenantKey, emptyBreakdown(tenantKey));
    accumulate(tenants.get(tenantKey)!, row);

    if (!eventTypes.has(row.event_type)) eventTypes.set(row.event_type, emptyBreakdown(row.event_type));
    accumulate(eventTypes.get(row.event_type)!, row);

    if (TERMINAL_FAILURE.has(row.status)) {
      const t = safeTime(row.updated_at) ?? safeTime(row.created_at);
      if (t !== null) {
        const start = bucketStartMs(t, bucketMinutes);
        const existing = buckets.get(start) ?? {
          bucketStart: new Date(start).toISOString(),
          blocked: 0,
          deadLettered: 0,
        };
        existing.blocked += 1;
        if (row.status === "dead_letter") existing.deadLettered += 1;
        buckets.set(start, existing);
      }
    }
  }

  const byKey = (a: DeliveryBreakdown, b: DeliveryBreakdown) =>
    b.total - a.total || a.key.localeCompare(b.key);

  return {
    windowMinutes,
    bucketMinutes,
    totals: finalise(totals),
    byTenant: [...tenants.values()].map(finalise).sort(byKey),
    byEventType: [...eventTypes.values()].map(finalise).sort(byKey),
    failureBuckets: [...buckets.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v),
    sampleSize: inWindow.length,
  };
}
