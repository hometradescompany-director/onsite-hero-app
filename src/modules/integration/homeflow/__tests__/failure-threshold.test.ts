import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ALERT_CODE_BLOCKED,
  ALERT_CODE_DEAD_LETTER,
  alertDedupKey,
  evaluateFailureThresholds,
  readFailureThresholdConfig,
} from "../failure-threshold";
import { checkFailureThresholds } from "../failure-threshold.server";
import { createFakeDb } from "./fake-db";

const NOW = new Date("2026-08-28T12:00:00.000Z");
const CONFIG = { windowMinutes: 60, deadLetterThreshold: 3, blockedThreshold: 5, configured: true };

function row(status: string, minutesAgo: number, category: string | null = "http_500") {
  return {
    status,
    updated_at: new Date(NOW.getTime() - minutesAgo * 60_000).toISOString(),
    last_error_category: category,
  };
}

beforeEach(() => {
  process.env["HOMEFLOW_ALERT_WEBHOOK_URL"] = "https://alerts.example/hook";
});
afterEach(() => {
  delete process.env["HOMEFLOW_ALERT_WEBHOOK_URL"];
  delete process.env["HOMEFLOW_FAILURE_ALERT_WINDOW_MINUTES"];
  delete process.env["HOMEFLOW_DEAD_LETTER_ALERT_THRESHOLD"];
  delete process.env["HOMEFLOW_BLOCKED_DELIVERY_ALERT_THRESHOLD"];
  vi.restoreAllMocks();
});

describe("threshold configuration", () => {
  it("falls back to documented defaults", () => {
    const config = readFailureThresholdConfig();
    expect(config).toMatchObject({ windowMinutes: 60, deadLetterThreshold: 3, blockedThreshold: 10, configured: false });
  });

  it("honours configured values and ignores nonsense", () => {
    process.env["HOMEFLOW_FAILURE_ALERT_WINDOW_MINUTES"] = "15";
    process.env["HOMEFLOW_DEAD_LETTER_ALERT_THRESHOLD"] = "not-a-number";
    const config = readFailureThresholdConfig();
    expect(config.windowMinutes).toBe(15);
    expect(config.deadLetterThreshold).toBe(3);
    expect(config.configured).toBe(true);
  });
});

describe("window evaluation", () => {
  it("stays silent below the thresholds", () => {
    const { alerts } = evaluateFailureThresholds([row("dead_letter", 5), row("failed", 10)], CONFIG, NOW);
    expect(alerts).toHaveLength(0);
  });

  it("ignores failures older than the window", () => {
    const rows = [row("dead_letter", 90), row("dead_letter", 120), row("dead_letter", 200)];
    const { counts, alerts } = evaluateFailureThresholds(rows, CONFIG, NOW);
    expect(counts.deadLettered).toBe(0);
    expect(alerts).toHaveLength(0);
  });

  it("raises a critical alert once the dead-letter threshold is crossed", () => {
    const rows = [row("dead_letter", 1), row("dead_letter", 20), row("dead_letter", 45)];
    const { alerts } = evaluateFailureThresholds(rows, CONFIG, NOW);
    expect(alerts).toHaveLength(1);
    expect(alerts[0]!.code).toBe(ALERT_CODE_DEAD_LETTER);
    expect(alerts[0]!.severity).toBe("critical");
    expect(alerts[0]!.context).toMatchObject({ count: 3, threshold: 3, window_minutes: 60, top_error_category: "http_500" });
  });

  it("raises a blocked-delivery warning covering failed and dead-lettered rows", () => {
    const rows = [
      row("failed", 1, "http_400"),
      row("failed", 2, "http_400"),
      row("failed", 3, "http_400"),
      row("failed", 4, "http_400"),
      row("dead_letter", 5, "transport_error"),
    ];
    const { alerts } = evaluateFailureThresholds(rows, CONFIG, NOW);
    const blocked = alerts.find((a) => a.code === ALERT_CODE_BLOCKED);
    expect(blocked?.severity).toBe("warning");
    expect(blocked?.context.count).toBe(5);
    expect(blocked?.context.top_error_category).toBe("http_400");
  });

  it("buckets the dedup key by window so one alert per code per window is possible", () => {
    const later = new Date(NOW.getTime() + 61 * 60_000);
    expect(alertDedupKey(ALERT_CODE_DEAD_LETTER, CONFIG, NOW)).toBe(
      alertDedupKey(ALERT_CODE_DEAD_LETTER, CONFIG, new Date(NOW.getTime() + 60_000)),
    );
    expect(alertDedupKey(ALERT_CODE_DEAD_LETTER, CONFIG, NOW)).not.toBe(
      alertDedupKey(ALERT_CODE_DEAD_LETTER, CONFIG, later),
    );
  });
});

describe("threshold watch", () => {
  function seed(db: ReturnType<typeof createFakeDb>) {
    db.tables["integration_outbox"]!.push(
      { id: "a", ...row("dead_letter", 1) },
      { id: "b", ...row("dead_letter", 2) },
      { id: "c", ...row("dead_letter", 3) },
    );
  }

  it("notifies once and suppresses repeats within the same window", async () => {
    const db = createFakeDb();
    seed(db);
    const fetchImpl = vi.fn(async () => new Response("ok", { status: 200 })) as unknown as typeof fetch;

    const first = await checkFailureThresholds({ db, now: NOW, fetchImpl, config: CONFIG });
    expect(first.triggered.map((t) => t.code)).toContain(ALERT_CODE_DEAD_LETTER);
    expect(first.notified[0]).toMatchObject({ delivered: true, reason: "delivered" });

    const second = await checkFailureThresholds({ db, now: NOW, fetchImpl, config: CONFIG });
    expect(second.suppressed).toContain(ALERT_CODE_DEAD_LETTER);
    expect(second.notified).toHaveLength(0);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("never notifies on a dry run and leaves no ledger record", async () => {
    const db = createFakeDb();
    seed(db);
    const fetchImpl = vi.fn() as unknown as typeof fetch;
    const summary = await checkFailureThresholds({ db, now: NOW, fetchImpl, config: CONFIG, dryRun: true });
    expect(summary.triggered).toHaveLength(1);
    expect(summary.notified).toHaveLength(0);
    expect(db.tables["system_events"]).toHaveLength(0);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("reports the missing target instead of failing when no webhook is configured", async () => {
    delete process.env["HOMEFLOW_ALERT_WEBHOOK_URL"];
    const db = createFakeDb();
    seed(db);
    const fetchImpl = vi.fn() as unknown as typeof fetch;
    const summary = await checkFailureThresholds({ db, now: NOW, fetchImpl, config: CONFIG });
    expect(summary.notified[0]).toMatchObject({ delivered: false, reason: "no-target-configured" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("carries no secret or envelope payload into the alert body", async () => {
    const db = createFakeDb();
    seed(db);
    let body = "";
    const fetchImpl = vi.fn(async (_u: any, init: any) => {
      body = String(init.body);
      return new Response("ok", { status: 200 });
    }) as unknown as typeof fetch;
    await checkFailureThresholds({ db, now: NOW, fetchImpl, config: CONFIG });
    expect(body).toContain(ALERT_CODE_DEAD_LETTER);
    expect(body).not.toContain("secret");
    expect(body).not.toContain("envelope");
  });
});
