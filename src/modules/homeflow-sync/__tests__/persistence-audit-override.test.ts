import { describe, expect, it, vi } from "vitest";

import { createAlertDispatcher } from "../alert-dispatch";
import { createMemoryStorage, loadPersisted } from "../persistence";
import { HomeflowSyncRuntime } from "../runtime";

const PASSING = { suite: "homeflow-boundary/v1", passed: 35, failed: 0, ranAt: "2026-08-28T00:00:00.000Z" };

function surface() {
  return { knowledgeContract: "atlas-knowledge/v1", eventContract: "atlas-events/v1", reviewStates: ["approved", "labelled"] };
}

function makeRuntime(storage = createMemoryStorage(), overrides = {}) {
  return new HomeflowSyncRuntime({
    operatorEnabled: true,
    capabilityIssued: true,
    conformance: { ...PASSING },
    detected: surface(),
    logger: () => {},
    storage,
    ...overrides,
  });
}

describe("retry queue persistence", () => {
  it("survives a reload by rehydrating from storage", () => {
    const storage = createMemoryStorage();
    const first = makeRuntime(storage);
    first.reportRuntimeDrift("knowledge", ["shape mismatch"]);
    first.queueRequest("knowledge", "offline");
    expect(first.getState().queue).toHaveLength(1);

    const reloaded = makeRuntime(storage);
    expect(reloaded.getState().queue).toHaveLength(1);
    expect(reloaded.getState().queue[0]?.operation).toBe("knowledge");
  });

  it("does not reuse an id already present in storage", () => {
    const storage = createMemoryStorage();
    const first = makeRuntime(storage);
    const a = first.queueRequest("event", "offline");
    const reloaded = makeRuntime(storage);
    const b = reloaded.queueRequest("event", "offline");
    expect(b.id).not.toBe(a.id);
  });

  it("ignores corrupt persisted records instead of throwing", () => {
    const storage = createMemoryStorage();
    storage.setItem("homeflow.sync.persisted.v1", "{not json");
    expect(loadPersisted(storage)).toEqual({ queue: [], audit: [] });
    expect(makeRuntime(storage).getState().queue).toEqual([]);
  });

  it("can be disabled entirely", () => {
    const storage = createMemoryStorage();
    const rt = makeRuntime(storage, { persist: false });
    rt.queueRequest("knowledge", "offline");
    expect(loadPersisted(storage).queue).toEqual([]);
  });
});

describe("audit trail", () => {
  it("records runtime drift blocks and clears with reason codes", () => {
    const rt = makeRuntime();
    rt.reportRuntimeDrift("event", ["missing event_id"]);
    rt.clearRuntimeDrift();
    const codes = rt.getState().audit.map((a) => a.reasonCode);
    expect(codes).toContain("runtime-drift.event");
    expect(codes).toContain("drift-cleared");
    expect(rt.getState().audit.every((a) => typeof a.at === "string" && a.at.endsWith("Z"))).toBe(true);
  });

  it("labels simulator-sourced entries distinctly", () => {
    const rt = makeRuntime();
    rt.reportRuntimeDrift("knowledge", ["aggregate score"], "simulator");
    expect(rt.getState().audit.at(-1)?.source).toBe("simulator");
  });

  it("persists the audit trail across reloads", () => {
    const storage = createMemoryStorage();
    makeRuntime(storage).reportRuntimeDrift("knowledge", ["shape mismatch"]);
    expect(makeRuntime(storage).getState().audit.length).toBeGreaterThan(0);
  });

  it("carries no claim content, only codes and summaries", () => {
    const rt = makeRuntime();
    rt.reportRuntimeDrift("knowledge", ["secret-claim-body-should-not-appear"]);
    const entry = rt.getState().audit.at(-1)!;
    expect(entry.detail).not.toContain("secret-claim-body");
  });
});

describe("admin manual override", () => {
  it("refuses a non-admin caller", () => {
    const rt = makeRuntime();
    rt.reportRuntimeDrift("knowledge", ["shape mismatch"]);
    const result = rt.applyManualOverride({ actor: "tech", isAdmin: false, reason: "drift resolved" });
    expect(result.applied).toBe(false);
    expect(result.refusals).toContain("not-admin");
    expect(rt.getState().mode).toBe("offline-compatibility");
  });

  it("refuses while safety gates are unmet", () => {
    const rt = makeRuntime(createMemoryStorage(), { capabilityIssued: false, conformance: { ...PASSING, failed: 2 } });
    const result = rt.applyManualOverride({ actor: "admin", isAdmin: true, reason: "drift resolved" });
    expect(result.applied).toBe(false);
    expect(result.refusals).toEqual(expect.arrayContaining(["conformance-not-passing", "capability-missing"]));
    expect(rt.getState().audit.at(-1)?.reasonCode).toBe("admin-override.refused");
  });

  it("clears the fallback and re-arms queued retries when gates pass", () => {
    const now = vi.fn(() => 10_000);
    const rt = makeRuntime(createMemoryStorage(), { now });
    rt.reportRuntimeDrift("knowledge", ["shape mismatch"]);
    rt.queueRequest("knowledge", "offline");
    now.mockReturnValue(999_999);

    const result = rt.applyManualOverride({ actor: "admin", isAdmin: true, reason: "drift resolved upstream" });
    expect(result.applied).toBe(true);
    expect(result.state.mode).toBe("live");
    expect(result.state.overrideActive).toBe(true);
    expect(result.state.queue[0]?.nextAttemptAt).toBe(999_999);
    expect(rt.dueRequests()).toHaveLength(1);
    expect(rt.getState().audit.some((a) => a.reasonCode === "admin-override.applied")).toBe(true);
  });

  it("requires a reason", () => {
    const rt = makeRuntime();
    expect(rt.applyManualOverride({ actor: "admin", isAdmin: true, reason: "" }).refusals).toContain("reason-required");
  });
});

describe("alert delivery dispatch", () => {
  const alert = {
    code: "remote-sync.runtime-drift" as const,
    severity: "critical" as const,
    message: "drift",
    at: "2026-08-28T00:00:00.000Z",
    context: {},
  };

  it("delivers through the configured transport", async () => {
    const send = vi.fn(async () => ({ delivered: true, reason: "delivered" }));
    const dispatch = createAlertDispatcher({ send });
    await expect(dispatch(alert)).resolves.toMatchObject({ delivered: true });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("deduplicates repeats inside the cooldown", async () => {
    const send = vi.fn(async () => ({ delivered: true, reason: "delivered" }));
    let t = 0;
    const dispatch = createAlertDispatcher({ send, now: () => t, cooldownMs: 1000 });
    await dispatch(alert);
    t = 500;
    const second = await dispatch(alert);
    expect(second.reason).toBe("deduplicated");
    t = 2000;
    await dispatch(alert);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("filters below the minimum severity", async () => {
    const send = vi.fn(async () => ({ delivered: true, reason: "delivered" }));
    const dispatch = createAlertDispatcher({ send, minSeverity: "critical" });
    const out = await dispatch({ ...alert, severity: "warning", code: "remote-sync.blocked.capability" });
    expect(out.reason).toBe("below-min-severity");
    expect(send).not.toHaveBeenCalled();
  });

  it("never throws when the transport fails", async () => {
    const dispatch = createAlertDispatcher({
      send: async () => {
        throw new Error("network down");
      },
    });
    await expect(dispatch(alert)).resolves.toMatchObject({ delivered: false, reason: "delivery-failed" });
  });
});
