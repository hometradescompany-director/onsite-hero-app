import { describe, expect, it, vi } from "vitest";

import { auditToCsv, buildAuditExport } from "../audit-export";
import { createMemoryStorage } from "../persistence";
import { HomeflowSyncRuntime } from "../runtime";
import type { AuditEntry } from "../types";

const PASSING = { suite: "homeflow-boundary/v1", passed: 35, failed: 0, ranAt: "2026-08-28T00:00:00.000Z" };
const HEALTHY = {
  knowledgeContract: "atlas-knowledge/v1",
  eventContract: "atlas-event/v1",
  reviewStates: ["approved", "labelled"],
};

function makeRuntime(overrides = {}) {
  return new HomeflowSyncRuntime({
    operatorEnabled: true,
    capabilityIssued: true,
    conformance: { ...PASSING },
    detected: HEALTHY,
    logger: () => {},
    storage: createMemoryStorage(),
    ...overrides,
  });
}

const entry: AuditEntry = {
  id: "au-1",
  at: "2026-08-28T00:00:00.000Z",
  source: "runtime",
  effect: "blocked",
  reasonCode: "runtime-drift.knowledge",
  detail: 'shape mismatch, "quoted", ok',
};

describe("audit export", () => {
  it("escapes CSV cells and keeps a stable header", () => {
    const csv = auditToCsv([entry]);
    expect(csv.split("\n")[0]).toBe("id,at,source,effect,reasonCode,detail,fromMode,toMode");
    expect(csv).toContain('"shape mismatch, ""quoted"", ok"');
  });

  it("builds a named JSON file with a record token", () => {
    const file = buildAuditExport([entry], "json", "2026-08-28");
    expect(file.filename).toBe("homeflow-sync-audit-2026-08-28.json");
    expect(JSON.parse(file.contents).record).toBe("homeflow.sync.audit/v1");
  });
});

describe("per-item retry now", () => {
  it("re-arms a queued item when every gate is satisfied", () => {
    const now = vi.fn(() => 10_000);
    const rt = makeRuntime({ now });
    const item = rt.queueRequest("knowledge", "queued");
    rt.recordRetry(item.id, "failure", "503");
    now.mockReturnValue(20_000);
    expect(rt.retryNow(item.id).armed).toBe(true);
    expect(rt.dueRequests().map((q) => q.id)).toContain(item.id);
  });

  it("refuses while drift is active", () => {
    const rt = makeRuntime();
    const item = rt.queueRequest("event", "queued");
    rt.reportRuntimeDrift("event", ["shape mismatch"]);
    expect(rt.retryNow(item.id).refusals).toContain("runtime-drift-active");
  });

  it("refuses an unknown id", () => {
    expect(makeRuntime().retryNow("nope").refusals).toContain("not-queued");
  });
});

describe("periodic drift re-check", () => {
  it("clears the fallback automatically when Atlas matches again", () => {
    const rt = makeRuntime();
    rt.reportRuntimeDrift("knowledge", ["shape mismatch"]);
    expect(rt.getState().mode).toBe("offline-compatibility");
    rt.runDriftRecheck(() => HEALTHY);
    expect(rt.getState().mode).toBe("live");
    expect(rt.getState().audit.some((a) => a.detail.includes("Scheduled re-check"))).toBe(true);
  });

  it("stays offline when the probe still reports an unsupported surface", () => {
    const rt = makeRuntime();
    rt.reportRuntimeDrift("knowledge", ["shape mismatch"]);
    rt.runDriftRecheck(() => ({ ...HEALTHY, knowledgeContract: "atlas-knowledge/v2" }));
    expect(rt.getState().mode).not.toBe("live");
  });

  it("schedules and stops on the injected timer", () => {
    const rt = makeRuntime();
    let fn: (() => void) | null = null;
    const clearFn = vi.fn();
    const stop = rt.startDriftRecheck({
      probe: () => HEALTHY,
      setIntervalFn: (f) => ((fn = f), "h"),
      clearIntervalFn: clearFn,
    });
    expect(fn).toBeTypeOf("function");
    stop();
    expect(clearFn).toHaveBeenCalledWith("h");
  });
});
