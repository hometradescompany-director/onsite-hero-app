// Atlas Cloud — runtime budget enforcement invariants.
// The gate must refuse before any provider I/O, whatever the caller asked for.

import { beforeEach, describe, expect, it } from "vitest";
import {
  enforceModelCall, enforceStorageRead, enforceStorageUpload, enforceWarehouseQuery,
  invalidateBudgetSnapshot, noteSpend, noteStoredBytes, setBudgetSnapshot,
} from "./enforcement.server";
import { DEFAULT_BUDGET_SETTINGS } from "../types";
import type { CloudBudgetSettings } from "../types";
import { isCloudError } from "../errors";

const GIB = 1_073_741_824;

function snapshot(settings: Partial<CloudBudgetSettings> = {}, spentToday = 0, storedBytes = 0) {
  setBudgetSnapshot({
    settings: { ...DEFAULT_BUDGET_SETTINGS, ...settings },
    spentTodayAud: spentToday,
    spentThisMonthAud: spentToday,
    storedBytes,
    enabled: { vertex_ai: true, bigquery: true, cloud_storage: true },
  });
}

async function codeOf(fn: () => Promise<unknown>): Promise<string> {
  try {
    await fn();
    return "allowed";
  } catch (e) {
    return isCloudError(e) ? e.detail.code : "unknown";
  }
}

describe("cloud runtime enforcement", () => {
  beforeEach(() => invalidateBudgetSnapshot());

  it("allows a small model call inside budget", async () => {
    snapshot();
    expect(await codeOf(() => enforceModelCall({ service: "vertex_ai", model: "gemini-2.5-flash", estimatedAud: 0.01 }))).toBe("allowed");
  });

  it("refuses every model call when the emergency switch is on", async () => {
    snapshot({ emergency_disable: true });
    expect(await codeOf(() => enforceModelCall({ service: "vertex_ai", model: "gemini-2.5-flash", estimatedAud: 0.0001 }))).toBe("integration_disabled");
  });

  it("refuses a model call when the integration is switched off", async () => {
    snapshot();
    setBudgetSnapshot({ enabled: { vertex_ai: false } });
    expect(await codeOf(() => enforceModelCall({ service: "vertex_ai", model: "gemini-2.5-flash", estimatedAud: 0.0001 }))).toBe("integration_disabled");
  });

  it("refuses a model call above the per-request ceiling", async () => {
    snapshot({ vertex_per_request_ceiling_aud: 0.05 });
    expect(await codeOf(() => enforceModelCall({ service: "vertex_ai", model: "gemini-2.5-pro", estimatedAud: 0.4 }))).toBe("cost_ceiling_exceeded");
  });

  it("refuses a model call once the daily budget is spent", async () => {
    snapshot({ daily_budget_aud: 1, vertex_per_request_ceiling_aud: 5, human_approval_threshold_aud: 100 }, 0.99);
    expect(await codeOf(() => enforceModelCall({ service: "vertex_ai", model: "gemini-2.5-flash", estimatedAud: 0.5 }))).toBe("budget_exhausted");
  });

  it("escalates to a human above the approval threshold", async () => {
    snapshot({ human_approval_threshold_aud: 0.1, vertex_per_request_ceiling_aud: 5 });
    expect(await codeOf(() => enforceModelCall({ service: "vertex_ai", model: "gemini-2.5-pro", estimatedAud: 0.2 }))).toBe("human_approval_required");
  });

  it("accepts an already-approved call above the threshold", async () => {
    snapshot({ human_approval_threshold_aud: 0.1, vertex_per_request_ceiling_aud: 5 });
    expect(await codeOf(() => enforceModelCall({ service: "vertex_ai", model: "gemini-2.5-pro", estimatedAud: 0.2, approvedByHuman: true }))).toBe("allowed");
  });

  it("clamps a warehouse request down to the settings ceiling", async () => {
    snapshot({ bigquery_max_bytes_billed: 100 * 1_048_576 });
    const d = await enforceWarehouseQuery({ requestedMaxBytesBilled: 900 * GIB, dryRun: true, worstCaseAud: 0 });
    expect(d.maxBytesBilled).toBe(100 * 1_048_576);
  });

  it("never raises a caller's smaller warehouse ceiling", async () => {
    snapshot({ bigquery_max_bytes_billed: GIB });
    const d = await enforceWarehouseQuery({ requestedMaxBytesBilled: 1_048_576, dryRun: true, worstCaseAud: 0 });
    expect(d.maxBytesBilled).toBe(1_048_576);
  });

  it("lets a dry run through when nothing is billable", async () => {
    snapshot({ daily_budget_aud: 0 });
    const d = await enforceWarehouseQuery({ requestedMaxBytesBilled: GIB, dryRun: true, worstCaseAud: 0 });
    expect(d.maxBytesBilled).toBeGreaterThan(0);
  });

  it("refuses a billable query that would break the daily budget", async () => {
    snapshot({ daily_budget_aud: 1, human_approval_threshold_aud: 100 }, 0.9);
    expect(await codeOf(() => enforceWarehouseQuery({ requestedMaxBytesBilled: GIB, dryRun: false, worstCaseAud: 0.5 }))).toBe("budget_exhausted");
  });

  it("refuses an upload that would breach the storage ceiling", async () => {
    snapshot({ storage_ceiling_gb: 1 }, 0, GIB - 1024);
    expect(await codeOf(() => enforceStorageUpload(1_048_576))).toBe("budget_exhausted");
  });

  it("allows an upload inside the storage ceiling", async () => {
    snapshot({ storage_ceiling_gb: 1 }, 0, 1024);
    expect(await codeOf(() => enforceStorageUpload(1_048_576))).toBe("allowed");
  });

  it("blocks object reads while the emergency switch is on", async () => {
    snapshot({ emergency_disable: true });
    expect(await codeOf(() => enforceStorageRead())).toBe("integration_disabled");
  });

  it("accrues spend inside the snapshot window so bursts cannot overshoot", async () => {
    snapshot({ daily_budget_aud: 1, vertex_per_request_ceiling_aud: 5, human_approval_threshold_aud: 100 });
    noteSpend(0.95);
    expect(await codeOf(() => enforceModelCall({ service: "vertex_ai", model: "gemini-2.5-flash", estimatedAud: 0.2 }))).toBe("budget_exhausted");
  });

  it("accrues stored bytes inside the snapshot window", async () => {
    snapshot({ storage_ceiling_gb: 1 }, 0, 0);
    noteStoredBytes(GIB);
    expect(await codeOf(() => enforceStorageUpload(1024))).toBe("budget_exhausted");
  });
});
