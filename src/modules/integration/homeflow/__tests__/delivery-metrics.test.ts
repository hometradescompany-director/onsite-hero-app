import { describe, expect, it } from "vitest";
import {
  percentile,
  projectDeliveryMetrics,
  summariseLatency,
  UNATTRIBUTED_TENANT,
  type DeliveryMetricRow,
} from "../delivery-metrics";
import { readDeliveryMetrics, METRIC_COLUMNS } from "../delivery-metrics.server";
import { createFakeDb } from "./fake-db";

const NOW = new Date("2026-08-28T12:00:00.000Z");

function row(overrides: Partial<DeliveryMetricRow> = {}): DeliveryMetricRow {
  return {
    event_type: "atlas.event.accepted",
    tenant_ref: "tenant-a",
    status: "delivered",
    attempt_count: 1,
    created_at: "2026-08-28T11:00:00.000Z",
    delivered_at: "2026-08-28T11:00:01.000Z",
    updated_at: "2026-08-28T11:00:01.000Z",
    ...overrides,
  };
}

describe("percentiles", () => {
  it("uses nearest-rank over a sorted sample", () => {
    const sample = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    expect(percentile(sample, 50)).toBe(5);
    expect(percentile(sample, 90)).toBe(9);
    expect(percentile(sample, 99)).toBe(10);
  });

  it("returns nulls for an empty sample", () => {
    expect(percentile([], 50)).toBeNull();
    expect(summariseLatency([])).toEqual({ count: 0, p50Ms: null, p90Ms: null, p99Ms: null, maxMs: null });
  });

  it("discards negative and non-finite samples", () => {
    const summary = summariseLatency([100, -5, Number.NaN, 300]);
    expect(summary.count).toBe(2);
    expect(summary.maxMs).toBe(300);
  });
});

describe("delivery metrics projection", () => {
  it("computes per-tenant success rate excluding non-terminal rows", () => {
    const metrics = projectDeliveryMetrics(
      [
        row({ tenant_ref: "tenant-a", status: "delivered" }),
        row({ tenant_ref: "tenant-a", status: "delivered" }),
        row({ tenant_ref: "tenant-a", status: "failed", delivered_at: null }),
        row({ tenant_ref: "tenant-a", status: "pending", delivered_at: null }),
        row({ tenant_ref: "tenant-b", status: "dead_letter", delivered_at: null }),
      ],
      { now: NOW },
    );
    const a = metrics.byTenant.find((t) => t.key === "tenant-a")!;
    expect(a.total).toBe(4);
    expect(a.pending).toBe(1);
    expect(a.successRate).toBeCloseTo(2 / 3, 4);
    const b = metrics.byTenant.find((t) => t.key === "tenant-b")!;
    expect(b.successRate).toBe(0);
    expect(metrics.totals.successRate).toBeCloseTo(0.5, 4);
  });

  it("groups rows with no tenant under an explicit unattributed key", () => {
    const metrics = projectDeliveryMetrics([row({ tenant_ref: null }), row({ tenant_ref: "  " })], { now: NOW });
    expect(metrics.byTenant.map((t) => t.key)).toEqual([UNATTRIBUTED_TENANT]);
    expect(metrics.byTenant[0]!.total).toBe(2);
  });

  it("breaks down by event type sorted by volume", () => {
    const metrics = projectDeliveryMetrics(
      [
        row({ event_type: "atlas.quote.published" }),
        row({ event_type: "atlas.quote.published" }),
        row({ event_type: "atlas.event.accepted" }),
      ],
      { now: NOW },
    );
    expect(metrics.byEventType.map((e) => e.key)).toEqual(["atlas.quote.published", "atlas.event.accepted"]);
  });

  it("derives acknowledgement latency percentiles from created→delivered", () => {
    const rows = [1000, 2000, 3000, 10_000].map((ms) =>
      row({
        created_at: "2026-08-28T11:00:00.000Z",
        delivered_at: new Date(Date.parse("2026-08-28T11:00:00.000Z") + ms).toISOString(),
        updated_at: new Date(Date.parse("2026-08-28T11:00:00.000Z") + ms).toISOString(),
      }),
    );
    const metrics = projectDeliveryMetrics(rows, { now: NOW });
    expect(metrics.totals.latency.count).toBe(4);
    expect(metrics.totals.latency.p50Ms).toBe(2000);
    expect(metrics.totals.latency.p90Ms).toBe(10_000);
    expect(metrics.totals.latency.maxMs).toBe(10_000);
  });

  it("ignores latency for undelivered or time-inverted rows", () => {
    const metrics = projectDeliveryMetrics(
      [
        row({ status: "failed", delivered_at: null }),
        row({ delivered_at: "2026-08-28T10:00:00.000Z" }), // before created_at
      ],
      { now: NOW },
    );
    expect(metrics.totals.latency.count).toBe(0);
    expect(metrics.totals.latency.p50Ms).toBeNull();
  });

  it("buckets blocked and dead-letter counts over time", () => {
    const metrics = projectDeliveryMetrics(
      [
        row({ status: "failed", delivered_at: null, updated_at: "2026-08-28T09:10:00.000Z" }),
        row({ status: "dead_letter", delivered_at: null, updated_at: "2026-08-28T09:50:00.000Z" }),
        row({ status: "dead_letter", delivered_at: null, updated_at: "2026-08-28T11:05:00.000Z" }),
        row({ status: "delivered" }),
      ],
      { now: NOW, bucketMinutes: 60 },
    );
    expect(metrics.failureBuckets).toEqual([
      { bucketStart: "2026-08-28T09:00:00.000Z", blocked: 2, deadLettered: 1 },
      { bucketStart: "2026-08-28T11:00:00.000Z", blocked: 1, deadLettered: 1 },
    ]);
  });

  it("excludes rows outside the requested window", () => {
    const metrics = projectDeliveryMetrics(
      [row({ updated_at: "2026-08-27T00:00:00.000Z" }), row()],
      { now: NOW, windowMinutes: 120 },
    );
    expect(metrics.sampleSize).toBe(1);
  });

  it("tolerates unparseable timestamps without throwing", () => {
    const metrics = projectDeliveryMetrics([row({ updated_at: "not-a-date", created_at: "nope" })], { now: NOW });
    expect(metrics.sampleSize).toBe(0);
    expect(metrics.totals.total).toBe(0);
  });
});

describe("delivery metrics query layer", () => {
  it("projects only non-sensitive columns", () => {
    for (const forbidden of ["envelope", "last_error_detail", "claimed_by"]) {
      expect(METRIC_COLUMNS).not.toContain(forbidden);
    }
  });

  it("reads a bounded window from the outbox and aggregates it", async () => {
    const db = createFakeDb();
    db.tables["integration_outbox"]!.push(
      { ...row(), id: "1" },
      { ...row({ status: "dead_letter", delivered_at: null, tenant_ref: "tenant-b" }), id: "2" },
      { ...row({ updated_at: "2026-08-01T00:00:00.000Z" }), id: "3" },
    );
    const metrics = await readDeliveryMetrics({ db, now: NOW, windowMinutes: 24 * 60 });
    expect(metrics.sampleSize).toBe(2);
    expect(metrics.byTenant.map((t) => t.key).sort()).toEqual(["tenant-a", "tenant-b"]);
    expect(metrics.totals.successRate).toBe(0.5);
  });

  it("surfaces a generic error when the query fails", async () => {
    const db = {
      from: () => ({
        select: () => ({
          gte: () => ({
            order: () => ({
              limit: async () => ({ data: null, error: { message: "boom" } }),
            }),
          }),
        }),
      }),
    };
    await expect(readDeliveryMetrics({ db, now: NOW })).rejects.toThrow("delivery metrics query failed");
  });
});
