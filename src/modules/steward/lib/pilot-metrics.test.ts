import { describe, expect, it } from "vitest";
import {
  computeActivitySeries,
  computeCreditSeries,
  type PilotMeasurement,
} from "./pilot-metrics";

const BASE: PilotMeasurement = {
  id: "m1",
  occurredAt: "2026-11-25T23:46:07Z",
  recordedBy: "pilot-baseline",
  source: "pilot-doc-backfill",
  window: { start: "2026-11-19T00:00:00Z", end: "2026-11-25T23:45:02Z", label: "Baseline" },
  dbCounters: {
    commits: 43592,
    rollbacks: 601,
    tup_returned: 4145700,
    tup_fetched: 355939,
    tup_inserted: 98,
    tup_updated: 23,
    tup_deleted: 13,
    numbackends: 8,
    stats_reset: null,
  },
  systemEventsTable: { seq_scan: 0, idx_scan: 1, n_tup_ins: 0, n_tup_upd: 0, n_tup_del: 0 },
  feedStatementCalls: { calls: 1, total_exec_time_ms: 21.615 },
  runCredits: {
    database: 5.07289308,
    functions: 0.18615275,
    network: 0.006514512,
    storage: 0.000964308,
    realtime: null,
    total: 5.26652465,
    database_instance_hours: 74.05,
    note: "requested credits, not savings",
  },
};

const RECHECK: PilotMeasurement = {
  ...BASE,
  id: "m2",
  occurredAt: "2026-11-25T23:54:58Z",
  recordedBy: "pilot-recheck",
  window: { start: "2026-11-19T00:00:00Z", end: "2026-11-25T23:55:02Z", label: "Recheck" },
  dbCounters: {
    commits: 44134,
    rollbacks: 605,
    tup_returned: 4792084,
    tup_fetched: 521396,
    tup_inserted: 238,
    tup_updated: 42,
    tup_deleted: 13,
    numbackends: 8,
    stats_reset: null,
  },
  feedStatementCalls: { calls: 17, total_exec_time_ms: 43.095 },
  runCredits: null,
};

describe("Steward pilot measurement series", () => {
  it("computes deltas between cumulative snapshots and leaves the first point null", () => {
    const series = computeActivitySeries([BASE, RECHECK]);
    expect(series[0]?.commitsDelta).toBeNull();
    expect(series[0]?.feedReadsDelta).toBeNull();
    expect(series[0]?.activeConnections).toBe(8);
    expect(series[1]?.commitsDelta).toBe(542);
    expect(series[1]?.feedReadsDelta).toBe(16);
    expect(series[1]?.rowsReadDelta).toBe(165457);
    expect(series[1]?.rowsWrittenDelta).toBe(159);
  });

  it("returns null rather than a negative delta after a stats reset", () => {
    if (!RECHECK.dbCounters) throw new Error("Missing fixture counters");
    const reset: PilotMeasurement = {
      ...RECHECK,
      id: "m3",
      dbCounters: { ...RECHECK.dbCounters, commits: 100 },
    };
    const series = computeActivitySeries([RECHECK, reset]);
    expect(series[1]?.commitsDelta).toBeNull();
  });

  it("preserves missing credit meters as null and labels requested credits", () => {
    const credits = computeCreditSeries([BASE, RECHECK]);
    expect(credits[0]?.database).toBe(5.07289308);
    expect(credits[0]?.realtime).toBeNull();
    expect(credits[0]?.note).toBe("requested credits, not savings");
    expect(credits[1]?.database).toBeNull();
  });

  it("leaves a gap when reset identity changes even if counters are larger", () => {
    if (!RECHECK.dbCounters) throw new Error("Missing fixture counters");
    const reset: PilotMeasurement = { ...RECHECK, dbCounters: { ...RECHECK.dbCounters, stats_reset: "2026-12-05T00:00:00Z", commits: 90000 } };
    expect(computeActivitySeries([RECHECK, reset])[1]?.commitsDelta).toBeNull();
  });
});