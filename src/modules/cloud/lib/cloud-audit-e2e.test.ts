// Atlas Cloud — end-to-end audit invariants.
//
// Doctrine: no spend, and no refusal, without a ledger row AND a spine event.
// These tests drive the real governed paths for all three billable services
// (Vertex, BigQuery, Cloud Storage) with the integrations *enabled*, against a
// fake Supabase and a stubbed provider transport, then assert exactly what was
// written to `cloud_usage_events` and emitted to `system_events` for both the
// accepted and the refused case.

import { beforeEach, describe, expect, it, vi } from "vitest";

const emitSpy = vi.fn(async (_events: unknown, _options?: unknown) => 1);

vi.mock("@/modules/steward/lib/admin-emit", () => ({
  adminEmitEvents: (events: unknown, options: unknown) => emitSpy(events, options),
}));

// The usage ledger is written by the server's own client; point it at the fake.
const ledgerRef = vi.hoisted(() => ({
  from: (_table: string): unknown => {
    throw new Error("no fake ledger registered");
  },
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: (t: string) => ledgerRef.from(t) },
}));

vi.mock("../providers/google/auth.server", () => ({
  accessToken: vi.fn(async () => "test-token"),
  projectId: () => "atlas-test",
  region: () => "australia-southeast1",
  authMethodInUse: () => "service_account_key" as const,
  resetTokenCache: () => {},
}));

import {
  invokeGovernedModel,
  issueGovernedReadUrl,
  runGovernedQuery,
  storeGovernedObject,
} from "./console.server";
import { invalidateBudgetSnapshot } from "./enforcement.server";
import { DEFAULT_BUDGET_SETTINGS } from "../types";
import type { CloudBudgetSettings } from "../types";

const ACTOR = "33333333-3333-4333-8333-333333333333";
const MISSION = "44444444-4444-4444-8444-444444444444";

// ------------------------------------------------------------- fake stack

interface FakeState {
  settings: Partial<CloudBudgetSettings>;
  usage: { service_key: string; estimated_cost_aud: number; occurred_at: string }[];
  /** Kill switches. Absent means enabled. */
  enabled: Record<string, boolean>;
}

interface InsertedRow {
  table: string;
  rows: Record<string, unknown>;
}

function makeSupabase(state: FakeState) {
  const inserted: InsertedRow[] = [];

  const integrationRows = ["vertex_ai", "bigquery", "cloud_storage"].map((k) => ({
    service_key: k,
    provider: "google_cloud",
    enabled: state.enabled[k] ?? true,
    status: "configured",
  }));

  function builder(table: string) {
    const b: Record<string, unknown> = {};
    for (const m of ["select", "eq", "gte", "order", "limit", "update"]) b[m] = () => b;
    b["insert"] = (rows: unknown) => {
      const list = Array.isArray(rows) ? rows : [rows];
      for (const r of list) inserted.push({ table, rows: r as Record<string, unknown> });
      return b;
    };
    b["maybeSingle"] = async () => ({
      data:
        table === "cloud_budget_settings"
          ? { id: "budget-1", ...DEFAULT_BUDGET_SETTINGS, ...state.settings }
          : null,
    });
    b["then"] = (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) =>
      Promise.resolve({
        data:
          table === "cloud_integrations"
            ? integrationRows
            : table === "cloud_usage_events"
              ? state.usage
              : [],
        error: null,
      }).then(res, rej);
    return b;
  }

  ledgerRef.from = builder;
  return {
    supabase: { from: (t: string) => builder(t), rpc: async () => ({ data: true }) } as never,
    inserted,
    ledger: () => inserted.filter((i) => i.table === "cloud_usage_events").map((i) => i.rows),
  };
}

interface Emitted {
  name: string;
  pillar: string;
  cellKind?: string;
  cellId?: string;
  payload?: Record<string, unknown>;
}

function emissions(): { event: Emitted; actorUserId: string | null }[] {
  const out: { event: Emitted; actorUserId: string | null }[] = [];
  for (const call of emitSpy.mock.calls) {
    const [events, options] = call as unknown as [Emitted | Emitted[], { actorUserId?: string | null }];
    for (const event of Array.isArray(events) ? events : [events]) {
      out.push({ event, actorUserId: options?.actorUserId ?? null });
    }
  }
  return out;
}

const named = (name: string) => emissions().filter((e) => e.event.name === name);

function respond(status: number, body: unknown) {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  return {
    ok: status < 400,
    status,
    text: async () => text,
    json: async () => (typeof body === "string" ? JSON.parse(text) : body),
  } as unknown as Response;
}

/** Route the stubbed transport by URL so one mock serves all three adapters. */
function stubTransport(overrides: { storageMetaStatus?: number } = {}) {
  const calls: string[] = [];
  const fetchMock = vi.fn(async (input: unknown) => {
    const url = String(input);
    calls.push(url);
    if (url.includes("aiplatform") || url.includes("generateContent")) {
      return respond(200, {
        candidates: [{ content: { parts: [{ text: '{"summary":"reachable","confidence":1}' }] } }],
        usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 24 },
      });
    }
    if (url.includes("bigquery.googleapis.com")) {
      return respond(200, {
        jobComplete: true,
        totalBytesProcessed: "1048576",
        schema: { fields: [{ name: "ok" }] },
        rows: [{ f: [{ v: "1" }] }],
      });
    }
    if (url.includes("/upload/storage/v1/")) return respond(200, { name: "object" });
    if (url.includes("storage.googleapis.com/storage/v1/")) {
      return respond(overrides.storageMetaStatus ?? 200, { name: "object", size: "2048" });
    }
    return respond(200, {});
  });
  vi.stubGlobal("fetch", fetchMock);
  return { fetchMock, calls };
}

beforeEach(() => {
  emitSpy.mockClear();
  invalidateBudgetSnapshot();
  process.env["GCS_BUCKET"] = "atlas-test-bucket";
  stubTransport();
});

const baseState = (over: Partial<FakeState> = {}): FakeState => ({
  settings: {},
  usage: [],
  enabled: {},
  ...over,
});

const attribution = { purpose: "health_check", actorUserId: ACTOR, missionId: MISSION };

// ------------------------------------------------------------ Vertex AI

describe("Vertex AI end-to-end audit", () => {
  it("an accepted call writes a success ledger row and emits cloud.call.recorded", async () => {
    const { supabase, ledger } = makeSupabase(baseState());

    const result = await invokeGovernedModel(supabase, {
      model: "gemini-2.5-flash",
      purpose: "health_check",
      systemInstruction: "You are the Atlas connectivity probe.",
      userContent: "Say hello.",
      maxOutputTokens: 128,
      attribution,
    });

    expect(result.text).toContain("reachable");

    const rows = ledger();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      service_key: "vertex_ai",
      provider: "google_cloud",
      purpose: "health_check",
      model: "gemini-2.5-flash",
      mission_id: MISSION,
      actor_user_id: ACTOR,
      success: true,
      error_code: null,
    });
    expect(Number(rows[0]?.["output_tokens"])).toBe(24);
    expect(Number(rows[0]?.["estimated_cost_aud"])).toBeGreaterThan(0);

    const recorded = named("cloud.call.recorded");
    expect(recorded).toHaveLength(1);
    expect(recorded[0]?.event).toMatchObject({
      pillar: "strategy",
      cellKind: "cloud_integration",
      cellId: "vertex_ai",
    });
    expect(recorded[0]?.event.payload).toMatchObject({
      service_key: "vertex_ai",
      purpose: "health_check",
      model: "gemini-2.5-flash",
      success: true,
      mission_id: MISSION,
    });
    expect(recorded[0]?.actorUserId).toBe(ACTOR);
    expect(named("cloud.call.refused")).toHaveLength(0);
    expect(named("cloud.budget.exceeded")).toHaveLength(0);
  });

  it("a refused call (daily budget exhausted) still writes a ledger row and emits both refusal events", async () => {
    const { supabase, ledger } = makeSupabase(
      baseState({ settings: { daily_budget_aud: 0.0001, monthly_budget_aud: 50 } }),
    );

    await expect(
      invokeGovernedModel(supabase, {
        model: "gemini-2.5-flash",
        purpose: "health_check",
        systemInstruction: "probe",
        userContent: "hello",
        maxOutputTokens: 512,
        attribution,
      }),
    ).rejects.toThrow(/Refused|Approval required/);

    const rows = ledger();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      service_key: "vertex_ai",
      success: false,
      estimated_cost_aud: 0,
      actor_user_id: ACTOR,
      mission_id: MISSION,
    });
    expect(String(rows[0]?.["error_code"])).toMatch(/budget_exhausted|human_approval_required/);

    const refused = named("cloud.call.refused");
    expect(refused).toHaveLength(1);
    expect(refused[0]?.event.cellId).toBe("vertex_ai");
    expect(refused[0]?.event.payload).toMatchObject({ success: false, estimated_cost_aud: 0 });

    const breached = named("cloud.budget.exceeded");
    expect(breached).toHaveLength(1);
    expect(breached[0]?.event).toMatchObject({ cellKind: "cloud_budget", cellId: "singleton" });
    expect(breached[0]?.event.payload).toMatchObject({ service_key: "vertex_ai" });
    expect(named("cloud.call.recorded")).toHaveLength(0);
  });

  it("no provider request is made when the call is refused", async () => {
    const { fetchMock } = stubTransport();
    const { supabase } = makeSupabase(baseState({ enabled: { vertex_ai: false } }));

    await expect(
      invokeGovernedModel(supabase, {
        model: "gemini-2.5-flash",
        purpose: "health_check",
        systemInstruction: "probe",
        userContent: "hello",
        maxOutputTokens: 64,
        attribution,
      }),
    ).rejects.toThrow(/integration_disabled/);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(named("cloud.call.refused")[0]?.event.payload).toMatchObject({
      error_code: "integration_disabled",
    });
  });
});

// ------------------------------------------------------------- BigQuery

describe("BigQuery end-to-end audit", () => {
  it("an accepted dry run writes a success ledger row with bytes and emits cloud.call.recorded", async () => {
    const { supabase, ledger } = makeSupabase(baseState());

    const result = await runGovernedQuery(supabase, {
      sql: "SELECT 1 AS ok",
      dryRun: true,
      attribution,
    });

    expect(result.bytesProcessed).toBe(1_048_576);

    const rows = ledger();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      service_key: "bigquery",
      purpose: "health_check",
      success: true,
      error_code: null,
      bytes_processed: 1_048_576,
      // A dry run scans but never bills.
      estimated_cost_aud: 0,
      actor_user_id: ACTOR,
      mission_id: MISSION,
    });

    const recorded = named("cloud.call.recorded");
    expect(recorded).toHaveLength(1);
    expect(recorded[0]?.event.cellId).toBe("bigquery");
    expect(recorded[0]?.actorUserId).toBe(ACTOR);
  });

  it("a billed query records the estimated cost on the ledger and the spine", async () => {
    const { supabase, ledger } = makeSupabase(baseState());

    await runGovernedQuery(supabase, { sql: "SELECT ok FROM t", dryRun: false, attribution });

    const cost = Number(ledger()[0]?.["estimated_cost_aud"]);
    expect(cost).toBeGreaterThan(0);
    expect(named("cloud.call.recorded")[0]?.event.payload).toMatchObject({
      service_key: "bigquery",
      success: true,
      estimated_cost_aud: cost,
    });
  });

  it("a refused write query is ledgered as permission_denied without a budget event", async () => {
    const { fetchMock } = stubTransport();
    const { supabase, ledger } = makeSupabase(baseState());

    await expect(
      runGovernedQuery(supabase, {
        sql: "DELETE FROM atlas.events WHERE 1=1",
        dryRun: true,
        attribution,
      }),
    ).rejects.toThrow(/permission_denied/);

    expect(fetchMock).not.toHaveBeenCalled();
    const rows = ledger();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      service_key: "bigquery",
      success: false,
      error_code: "permission_denied",
      estimated_cost_aud: 0,
    });

    const refused = named("cloud.call.refused");
    expect(refused).toHaveLength(1);
    expect(refused[0]?.event.payload).toMatchObject({ error_code: "permission_denied" });
    // A policy refusal is not a ceiling breach.
    expect(named("cloud.budget.exceeded")).toHaveLength(0);
  });
});

// -------------------------------------------------------- Cloud Storage

const uploadIntent = {
  zone: "tmp" as const,
  filename: "probe.txt",
  contentType: "text/plain",
  sizeBytes: 2048,
  metadata: { missionId: MISSION },
};

describe("Cloud Storage end-to-end audit", () => {
  it("an accepted upload writes a success ledger row with bytes and emits cloud.call.recorded", async () => {
    const { supabase, ledger } = makeSupabase(baseState());

    const result = await storeGovernedObject(supabase, {
      intent: uploadIntent,
      body: "atlas probe",
      attribution,
    });

    expect(result.objectPath).toContain(`tmp/${MISSION}/`);

    const rows = ledger();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      service_key: "cloud_storage",
      purpose: "health_check",
      success: true,
      error_code: null,
      bytes_processed: 2048,
      estimated_cost_aud: 0,
      actor_user_id: ACTOR,
      mission_id: MISSION,
    });

    const recorded = named("cloud.call.recorded");
    expect(recorded).toHaveLength(1);
    expect(recorded[0]?.event).toMatchObject({ cellKind: "cloud_integration", cellId: "cloud_storage" });
  });

  it("an accepted signed read is ledgered and emitted", async () => {
    const { supabase, ledger } = makeSupabase(baseState());

    const { url } = await issueGovernedReadUrl(supabase, {
      objectPath: `tmp/${MISSION}/2026-08-05/probe.txt`,
      expiresInSeconds: 60,
      attribution,
    });

    expect(url).toContain("alt=media");
    expect(ledger()[0]).toMatchObject({ service_key: "cloud_storage", success: true });
    expect(named("cloud.call.recorded")).toHaveLength(1);
  });

  it("a refused read (path traversal) is ledgered as permission_denied before any I/O", async () => {
    const { fetchMock } = stubTransport();
    const { supabase, ledger } = makeSupabase(baseState());

    await expect(
      issueGovernedReadUrl(supabase, {
        objectPath: "tmp/../secrets/key.json",
        expiresInSeconds: 60,
        attribution,
      }),
    ).rejects.toThrow(/permission_denied/);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(ledger()[0]).toMatchObject({
      service_key: "cloud_storage",
      success: false,
      error_code: "permission_denied",
      estimated_cost_aud: 0,
    });
    expect(named("cloud.call.refused")).toHaveLength(1);
    expect(named("cloud.budget.exceeded")).toHaveLength(0);
  });

  it("a refused upload (kill switch) emits both refusal events and never calls the provider", async () => {
    const { fetchMock } = stubTransport();
    const { supabase, ledger } = makeSupabase(baseState({ enabled: { cloud_storage: false } }));

    await expect(
      storeGovernedObject(supabase, { intent: uploadIntent, body: "atlas probe", attribution }),
    ).rejects.toThrow(/integration_disabled/);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(ledger()[0]).toMatchObject({
      service_key: "cloud_storage",
      success: false,
      error_code: "integration_disabled",
    });
    expect(named("cloud.call.refused")).toHaveLength(1);
    expect(named("cloud.budget.exceeded")[0]?.event.payload).toMatchObject({
      service_key: "cloud_storage",
      reason: "integration_disabled",
    });
  });

  it("a provider failure on read is ledgered with the classified error code", async () => {
    stubTransport({ storageMetaStatus: 404 });
    const { supabase, ledger } = makeSupabase(baseState());

    await expect(
      issueGovernedReadUrl(supabase, {
        objectPath: `tmp/${MISSION}/2026-08-05/missing.txt`,
        expiresInSeconds: 60,
        attribution,
      }),
    ).rejects.toThrow();

    expect(ledger()[0]).toMatchObject({ service_key: "cloud_storage", success: false });
    expect(String(ledger()[0]?.["error_code"])).not.toBe("null");
    expect(named("cloud.call.refused")).toHaveLength(1);
  });
});

// ------------------------------------------- cross-service audit contract

describe("audit contract holds across all three services", () => {
  it("every governed attempt produces exactly one ledger row and one call event", async () => {
    const { supabase, ledger } = makeSupabase(baseState());

    await invokeGovernedModel(supabase, {
      model: "gemini-2.5-flash",
      purpose: "health_check",
      systemInstruction: "probe",
      userContent: "hello",
      maxOutputTokens: 64,
      attribution,
    });
    await runGovernedQuery(supabase, { sql: "SELECT 1", dryRun: true, attribution });
    await storeGovernedObject(supabase, { intent: uploadIntent, body: "x", attribution });

    expect(ledger()).toHaveLength(3);
    expect(named("cloud.call.recorded")).toHaveLength(3);
    expect(new Set(ledger().map((r) => r["service_key"]))).toEqual(
      new Set(["vertex_ai", "bigquery", "cloud_storage"]),
    );
    for (const e of named("cloud.call.recorded")) {
      expect(e.event.pillar).toBe("strategy");
      expect(e.actorUserId).toBe(ACTOR);
    }
  });
});
