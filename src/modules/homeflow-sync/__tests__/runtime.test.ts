import { describe, expect, it } from "vitest";

import { ATLAS_KNOWLEDGE_CONTRACT } from "@/contracts/atlas-knowledge/v1";
import { EVENT_INGEST_CONTRACT } from "@/modules/gateway/lib/event-ingest";
import {
  HomeflowSyncRuntime,
  backoffFor,
  summariseMetrics,
  type SyncAlert,
} from "@/modules/homeflow-sync/runtime";
import { applyDriftScenario, DRIFT_SCENARIOS } from "@/modules/homeflow-sync/drift-simulator";

const HEALTHY = {
  knowledgeContract: ATLAS_KNOWLEDGE_CONTRACT,
  eventContract: EVENT_INGEST_CONTRACT,
  reviewStates: ["approved", "labelled"],
};

const PASSING = {
  suite: "homeflow-boundary/v1 conformance",
  passed: 16,
  failed: 0,
  ranAt: "2026-08-28T00:00:00.000Z",
};

function makeRuntime(overrides: Record<string, unknown> = {}) {
  const alerts: SyncAlert[] = [];
  let clock = 1_000_000;
  const runtime = new HomeflowSyncRuntime({
    operatorEnabled: true,
    capabilityIssued: true,
    conformance: PASSING,
    detected: HEALTHY,
    logger: () => {},
    alertHook: (a) => void alerts.push(a),
    baseBackoffMs: 1_000,
    maxBackoffMs: 8_000,
    maxAttempts: 3,
    now: () => clock,
    ...overrides,
  });
  return { runtime, alerts, advance: (ms: number) => (clock += ms) };
}

describe("sync state for the settings panel", () => {
  it("reports live mode with the negotiated adapter path", () => {
    const { runtime } = makeRuntime();
    const state = runtime.getState();
    expect(state.mode).toBe("live");
    expect(state.adapterPath).toBe("native-v1");
    expect(state.conformance?.failed).toBe(0);
    expect(state.userMessage.title).toBe("Connected");
  });

  it("blocks and alerts when the conformance run fails", () => {
    const { runtime, alerts } = makeRuntime({ conformance: null });
    expect(runtime.getState().mode).toBe("blocked");
    runtime.setConformance({ ...PASSING, passed: 15, failed: 1 });
    expect(runtime.getState().mode).toBe("blocked");
    expect(runtime.getState().decision.reasons).toContain("conformance-failing");
    expect(alerts.some((a) => a.code === "remote-sync.blocked.conformance")).toBe(true);
  });

  it("goes live once a passing conformance run is recorded", () => {
    const { runtime } = makeRuntime({ conformance: null });
    runtime.setConformance(PASSING);
    expect(runtime.getState().mode).toBe("live");
  });

  it("notifies subscribers on change", () => {
    const { runtime } = makeRuntime();
    const seen: string[] = [];
    const off = runtime.subscribe((s) => seen.push(s.mode));
    runtime.setOperatorEnabled(false);
    off();
    runtime.setOperatorEnabled(true);
    expect(seen).toEqual(["blocked"]);
  });
});

describe("safe fallback and retry queue", () => {
  it("switches to offline compatibility on runtime drift", () => {
    const { runtime, alerts } = makeRuntime();
    runtime.reportRuntimeDrift("knowledge", ["item carries an aggregate score"]);
    const state = runtime.getState();
    expect(state.mode).toBe("offline-compatibility");
    expect(state.lastDrift).toHaveLength(1);
    expect(state.userMessage.body).not.toContain("aggregate");
    expect(alerts.some((a) => a.code === "remote-sync.runtime-drift")).toBe(true);
  });

  it("stays offline across re-evaluation until drift is cleared", () => {
    const { runtime } = makeRuntime();
    runtime.reportRuntimeDrift("event", ["shape mismatch"]);
    runtime.observeAtlasSurface(HEALTHY);
    expect(runtime.getState().mode).toBe("offline-compatibility");
    runtime.clearRuntimeDrift();
    expect(runtime.getState().mode).toBe("live");
    expect(runtime.getState().lastDrift).toEqual([]);
  });

  it("queues attempts and only releases them once live", () => {
    const { runtime } = makeRuntime();
    runtime.reportRuntimeDrift("knowledge", ["shape mismatch"]);
    runtime.queueRequest("knowledge", "offline compatibility mode");
    expect(runtime.dueRequests()).toEqual([]);
    runtime.clearRuntimeDrift();
    expect(runtime.dueRequests()).toHaveLength(1);
  });

  it("backs off failures and abandons after the bounded attempt limit", () => {
    const { runtime, alerts, advance } = makeRuntime();
    const item = runtime.queueRequest("event", "initial failure");
    runtime.recordRetry(item.id, "failure", "503");
    expect(runtime.dueRequests()).toEqual([]);
    advance(2_000);
    expect(runtime.dueRequests()).toHaveLength(1);
    runtime.recordRetry(item.id, "failure", "503");
    advance(8_000);
    runtime.recordRetry(item.id, "failure", "503");
    expect(runtime.getState().queue).toEqual([]);
    expect(alerts.some((a) => a.code === "remote-sync.retries-exhausted")).toBe(true);
  });

  it("drops a queued request on success", () => {
    const { runtime } = makeRuntime();
    const item = runtime.queueRequest("knowledge", "queued");
    runtime.recordRetry(item.id, "success");
    expect(runtime.getState().queue).toEqual([]);
  });

  it("caps backoff at the configured maximum", () => {
    expect(backoffFor(1, 1_000, 8_000)).toBe(1_000);
    expect(backoffFor(4, 1_000, 8_000)).toBe(8_000);
    expect(backoffFor(20, 1_000, 8_000)).toBe(8_000);
  });
});

describe("metrics and alert hooks", () => {
  it("counts blocked evaluations and fallback transitions", () => {
    const { runtime } = makeRuntime();
    runtime.reportRuntimeDrift("knowledge", ["mismatch"]);
    runtime.clearRuntimeDrift();
    const counters = summariseMetrics(runtime.getState().metrics);
    expect(counters["sync.fallback.entered"]).toBe(1);
    expect(counters["sync.fallback.exited"]).toBe(1);
  });

  it("raises a critical alert when the contract is unsupported", () => {
    const { runtime, alerts } = makeRuntime();
    runtime.observeAtlasSurface({ ...HEALTHY, knowledgeContract: "atlas-knowledge/v2" });
    expect(runtime.getState().mode).toBe("blocked");
    const alert = alerts.find((a) => a.code === "remote-sync.blocked.contract");
    expect(alert?.severity).toBe("critical");
  });

  it("keeps metric and alert buffers bounded", () => {
    const { runtime } = makeRuntime({ bufferLimit: 3 });
    for (let i = 0; i < 10; i++) runtime.queueRequest("event", "noise");
    expect(runtime.getState().metrics.length).toBeLessThanOrEqual(3);
  });
});

describe("drift simulator", () => {
  it("reproduces every scenario against a runtime", () => {
    for (const scenario of DRIFT_SCENARIOS) {
      const { runtime } = makeRuntime();
      applyDriftScenario(runtime, scenario.id);
      const state = runtime.getState();
      if (scenario.kind === "runtime") {
        expect(state.mode).toBe("offline-compatibility");
        expect(state.queue).toHaveLength(1);
      } else if (scenario.id === "healthy") {
        expect(state.mode).toBe("live");
      } else if (scenario.id === "review-state-removed") {
        expect(state.adapterPath).toBe("v1-reduced-review-states");
        expect(state.negotiation.acceptedReviewStates).toEqual(["approved"]);
      } else {
        expect(state.mode).toBe("blocked");
      }
    }
  });
});
