// Server-only query layer for delivery metrics. Column projection is explicit
// and excludes envelope, error detail and every credential-bearing field.
import { projectDeliveryMetrics, type DeliveryMetricRow, type DeliveryMetrics, type MetricsOptions } from "./delivery-metrics";

export const METRIC_COLUMNS = "event_type,tenant_ref,status,attempt_count,created_at,delivered_at,updated_at";
export const METRIC_ROW_LIMIT = 2000;

export interface MetricsQueryArgs extends MetricsOptions {
  db: any;
  limit?: number;
}

/** Read a bounded window of outbox rows and project them into metrics. */
export async function readDeliveryMetrics(args: MetricsQueryArgs): Promise<DeliveryMetrics> {
  const now = args.now ?? new Date();
  const windowMinutes = args.windowMinutes ?? 24 * 60;
  const since = new Date(now.getTime() - windowMinutes * 60_000).toISOString();

  const { data, error } = await args.db
    .from("integration_outbox")
    .select(METRIC_COLUMNS)
    .gte("updated_at", since)
    .order("updated_at", { ascending: false })
    .limit(args.limit ?? METRIC_ROW_LIMIT);

  if (error) throw new Error("delivery metrics query failed");

  return projectDeliveryMetrics((data ?? []) as DeliveryMetricRow[], {
    now,
    windowMinutes,
    ...(args.bucketMinutes !== undefined ? { bucketMinutes: args.bucketMinutes } : {}),
  });
}
