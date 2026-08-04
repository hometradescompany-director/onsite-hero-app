import { describe, it, expect, vi } from "vitest";
import {
  DECAY_EVENTS,
  idempotencyKeyOf,
  dedupeEvents,
  trimSeen,
  advanceCursor,
  retryDelayMs,
  isRetryable,
  planRetry,
  consumeDecayEvents,
  DEFAULT_RETRY,
  type DeliverableEvent,
} from "../lib/decay-subscription";
import {
  runDecaySubscriberOnce,
  createMemoryCheckpoint,
} from "../examples/decay-subscriber.example";
import type { DecayAuditEntry } from "../lib/decay-audit";

const ev = (over: Partial<DeliverableEvent> = {}): DeliverableEvent => ({
  id: "e1",
  name: "device.stale",
  occurredAt: "2026-08-04T12:00:00.000Z",
  dedupKey: "device.liveness:d1:stale:2026-08-04T10:00:00.000Z",
  deviceCellId: "d1",
  ...over,
});

const noSleep = async () => {};
const fixedRandom = () => 0.5;

describe("event identity", () => {
  it("names both decay events", () => {
    expect([...DECAY_EVENTS]).toEqual(["device.stale", "device.silent"]);
  });

  it("prefers the dedup key over the row id", () => {
    expect(idempotencyKeyOf(ev())).toBe("device.liveness:d1:stale:2026-08-04T10:00:00.000Z");
  });

  it("falls back to the row id when no dedup key exists", () => {
    expect(idempotencyKeyOf(ev({ dedupKey: null }))).toBe("event:e1");
  });
});

describe("dedupeEvents", () => {
  it("delivers unseen events oldest-first", () => {
    const a = ev({ id: "a", dedupKey: "k-a", occurredAt: "2026-08-04T12:00:02.000Z" });
    const b = ev({ id: "b", dedupKey: "k-b", occurredAt: "2026-08-04T12:00:01.000Z" });
    const { deliver } = dedupeEvents([a, b]);
    expect(deliver.map((e) => e.id)).toEqual(["b", "a"]);
  });

  it("suppresses events already in the seen-set", () => {
    const { deliver, duplicates } = dedupeEvents([ev({ dedupKey: "k" })], ["k"]);
    expect(deliver).toHaveLength(0);
    expect(duplicates).toHaveLength(1);
  });

  it("collapses duplicates inside one batch", () => {
    const dup = [ev({ id: "1", dedupKey: "k" }), ev({ id: "2", dedupKey: "k" })];
    const { deliver, duplicates } = dedupeEvents(dup);
    expect(deliver).toHaveLength(1);
    expect(duplicates).toHaveLength(1);
  });

  it("treats a re-armed decay cycle as a new event", () => {
    const first = ev({ dedupKey: "device.liveness:d1:stale:T1" });
    const rearmed = ev({ dedupKey: "device.liveness:d1:stale:T2" });
    const { deliver } = dedupeEvents([first, rearmed]);
    expect(deliver).toHaveLength(2);
  });

  it("returns the updated seen-set", () => {
    const { seen } = dedupeEvents([ev({ dedupKey: "k" })], ["old"]);
    expect([...seen].sort()).toEqual(["k", "old"]);
  });
});

describe("trimSeen", () => {
  it("keeps the newest keys when over the cap", () => {
    const seen = trimSeen(["a", "b", "c", "d"], 2);
    expect([...seen]).toEqual(["c", "d"]);
  });

  it("leaves a small set untouched", () => {
    expect([...trimSeen(["a", "b"], 10)]).toEqual(["a", "b"]);
  });
});

describe("advanceCursor", () => {
  it("rewinds behind the newest event by the overlap", () => {
    const next = advanceCursor(null, [{ occurredAt: "2026-08-04T12:00:00.000Z" }], 30);
    expect(next).toBe("2026-08-04T11:59:30.000Z");
  });

  it("keeps the previous cursor when the batch is empty", () => {
    expect(advanceCursor("2026-08-04T11:00:00.000Z", [], 0)).toBe("2026-08-04T11:00:00.000Z");
    expect(advanceCursor(null, [])).toBeNull();
  });

  it("uses the maximum timestamp, not the last element", () => {
    const next = advanceCursor(null, [
      { occurredAt: "2026-08-04T12:00:00.000Z" },
      { occurredAt: "2026-08-04T11:00:00.000Z" },
    ], 0);
    expect(next).toBe("2026-08-04T12:00:00.000Z");
  });

  it("ignores an unparseable timestamp", () => {
    expect(advanceCursor("prev", [{ occurredAt: "not-a-date" }])).toBe("prev");
  });
});

describe("retry semantics", () => {
  it("never delays the first attempt", () => {
    expect(retryDelayMs(1)).toBe(0);
  });

  it("backs off exponentially and caps", () => {
    const noJitter = { ...DEFAULT_RETRY, jitterRatio: 0 };
    expect(retryDelayMs(2, noJitter, fixedRandom)).toBe(1_000);
    expect(retryDelayMs(3, noJitter, fixedRandom)).toBe(2_000);
    expect(retryDelayMs(4, noJitter, fixedRandom)).toBe(4_000);
    expect(retryDelayMs(20, noJitter, fixedRandom)).toBe(DEFAULT_RETRY.maxDelayMs);
  });

  it("applies bounded jitter", () => {
    const low = retryDelayMs(3, DEFAULT_RETRY, () => 0);
    const high = retryDelayMs(3, DEFAULT_RETRY, () => 1);
    expect(low).toBe(1_600);
    expect(high).toBe(2_400);
  });

  it("refuses to retry contract errors", () => {
    expect(isRetryable(new Error("Forbidden: admin role required"))).toBe(false);
    expect(isRetryable(new Error("invalid payload"))).toBe(false);
    expect(isRetryable(new Error("not found"))).toBe(false);
    expect(isRetryable(new Error("connection reset"))).toBe(true);
  });

  it("plans retry, exhaustion and rejection", () => {
    expect(planRetry("k", 1, new Error("timeout"), DEFAULT_RETRY, fixedRandom).outcome).toBe("retrying");
    expect(planRetry("k", 5, new Error("timeout"), DEFAULT_RETRY, fixedRandom).outcome).toBe("exhausted");
    expect(planRetry("k", 1, new Error("Unauthorized"), DEFAULT_RETRY, fixedRandom).outcome).toBe("rejected");
  });
});

describe("consumeDecayEvents", () => {
  it("runs the handler once per unseen event", async () => {
    const handler = vi.fn();
    const report = await consumeDecayEvents({
      events: [ev({ id: "1", dedupKey: "k1" }), ev({ id: "2", dedupKey: "k2" })],
      handler,
      sleep: noSleep,
    });
    expect(handler).toHaveBeenCalledTimes(2);
    expect(report.handled).toHaveLength(2);
    expect([...report.seen].sort()).toEqual(["k1", "k2"]);
  });

  it("does not re-run the handler for a duplicate delivery", async () => {
    const handler = vi.fn();
    const report = await consumeDecayEvents({
      events: [ev({ dedupKey: "k" })],
      seen: ["k"],
      handler,
      sleep: noSleep,
    });
    expect(handler).not.toHaveBeenCalled();
    expect(report.duplicates).toHaveLength(1);
  });

  it("retries a transient failure and then succeeds", async () => {
    let calls = 0;
    const sleep = vi.fn(noSleep);
    const report = await consumeDecayEvents({
      events: [ev({ dedupKey: "k" })],
      handler: () => {
        calls += 1;
        if (calls < 3) throw new Error("temporary network blip");
      },
      sleep,
      random: fixedRandom,
    });
    expect(calls).toBe(3);
    expect(report.handled).toHaveLength(1);
    expect(sleep).toHaveBeenCalledTimes(2);
    expect(report.attempts.filter((a) => a.outcome === "retrying")).toHaveLength(2);
  });

  it("stops after exhausting attempts and does not mark the key seen", async () => {
    const handler = vi.fn(() => { throw new Error("still failing"); });
    const report = await consumeDecayEvents({
      events: [ev({ dedupKey: "k" })],
      handler,
      sleep: noSleep,
      random: fixedRandom,
    });
    expect(handler).toHaveBeenCalledTimes(DEFAULT_RETRY.maxAttempts);
    expect(report.failed).toHaveLength(1);
    expect(report.seen.has("k")).toBe(false);
  });

  it("rejects a contract error without retrying", async () => {
    const handler = vi.fn(() => { throw new Error("Forbidden"); });
    const report = await consumeDecayEvents({
      events: [ev({ dedupKey: "k" })],
      handler,
      sleep: noSleep,
    });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(report.failed[0].attempts.at(-1)?.outcome).toBe("rejected");
  });

  it("keeps processing later events after one fails", async () => {
    const handler = vi.fn((e: DeliverableEvent) => {
      if (e.id === "bad") throw new Error("Forbidden");
    });
    const report = await consumeDecayEvents({
      events: [
        ev({ id: "bad", dedupKey: "k-bad", occurredAt: "2026-08-04T12:00:00.000Z" }),
        ev({ id: "good", dedupKey: "k-good", occurredAt: "2026-08-04T12:00:01.000Z" }),
      ],
      handler,
      sleep: noSleep,
    });
    expect(report.handled.map((e) => e.id)).toEqual(["good"]);
    expect(report.failed.map((f) => f.event.id)).toEqual(["bad"]);
  });

  it("delivers in causal order: stale before silent", async () => {
    const order: string[] = [];
    await consumeDecayEvents({
      events: [
        ev({ id: "s2", name: "device.silent", dedupKey: "k2", occurredAt: "2026-08-04T13:00:00.000Z" }),
        ev({ id: "s1", name: "device.stale", dedupKey: "k1", occurredAt: "2026-08-04T12:00:00.000Z" }),
      ],
      handler: (e) => { order.push(e.name); },
      sleep: noSleep,
    });
    expect(order).toEqual(["device.stale", "device.silent"]);
  });

  it("bounds the seen-set it carries forward", async () => {
    const report = await consumeDecayEvents({
      events: [ev({ id: "1", dedupKey: "k1" }), ev({ id: "2", dedupKey: "k2" })],
      seen: ["old1", "old2"],
      handler: () => {},
      sleep: noSleep,
      maxSeen: 2,
    });
    expect(report.seen.size).toBe(2);
  });
});

describe("example subscriber", () => {
  const entry = (over: Partial<DecayAuditEntry> = {}): DecayAuditEntry => ({
    eventId: "e1",
    name: "device.silent",
    rung: "silent",
    occurredAt: "2026-08-04T12:00:00.000Z",
    deviceCellId: "d1",
    deviceKey: "dev-1",
    deviceName: "Roof sensor",
    deviceKind: "sensor",
    from: "stale",
    ageSeconds: 9_000,
    overdueFactor: 30,
    lastSeenAt: "2026-08-04T09:30:00.000Z",
    dedupKey: "device.liveness:d1:silent:2026-08-04T09:30:00.000Z",
    subscribers: [],
    ...over,
  });

  const fetcherFor = (entries: DecayAuditEntry[]) =>
    (async () => ({ entries, counts: { total: entries.length, stale: 0, silent: entries.length }, nextCursor: null })) as any;

  it("handles a batch and checkpoints the cursor", async () => {
    const checkpoint = createMemoryCheckpoint();
    const seen: string[] = [];
    const report = await runDecaySubscriberOnce({
      checkpoint,
      onDecay: (e) => { seen.push(e.eventId); },
      fetchEvents: fetcherFor([entry()]),
    });
    expect(report.handled).toHaveLength(1);
    expect(seen).toEqual(["e1"]);
    const state = await checkpoint.load();
    expect(state.cursor).toBe("2026-08-04T11:59:30.000Z");
    expect(state.seen).toContain(entry().dedupKey);
  });

  it("is a no-op on a second poll of the same event", async () => {
    const checkpoint = createMemoryCheckpoint();
    const onDecay = vi.fn();
    const fetch = fetcherFor([entry()]);
    await runDecaySubscriberOnce({ checkpoint, onDecay, fetchEvents: fetch });
    const second = await runDecaySubscriberOnce({ checkpoint, onDecay, fetchEvents: fetch });
    expect(onDecay).toHaveBeenCalledTimes(1);
    expect(second.duplicates).toHaveLength(1);
  });

  it("does not advance past an event that failed", async () => {
    const checkpoint = createMemoryCheckpoint();
    const report = await runDecaySubscriberOnce({
      checkpoint,
      onDecay: () => { throw new Error("Forbidden"); },
      fetchEvents: fetcherFor([entry()]),
    });
    expect(report.failed).toHaveLength(1);
    const state = await checkpoint.load();
    expect(state.cursor).toBeNull();
    expect(state.seen).toHaveLength(0);
  });
});
