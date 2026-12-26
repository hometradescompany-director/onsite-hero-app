// Atlas Cloud — refusal emission invariants.
//
// The ledger is not enough: every billable attempt, and every refusal, must
// also reach the spine with the right name, cell, payload and actor. These
// tests drive the real governed paths (`invokeGovernedModel`,
// `runGovernedQuery`) with a fake Supabase and a mocked emitter, then assert
// exactly what landed on `system_events`.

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

import { invokeGovernedModel, runGovernedQuery } from "./console.server";
import { invalidateBudgetSnapshot } from "./enforcement.server";
import { DEFAULT_BUDGET_SETTINGS } from "../types";
import type { CloudBudgetSettings } from "../types";

const ACTOR = "11111111-1111-4111-8111-111111111111";
const MISSION = "22222222-2222-4222-8222-222222222222";

interface FakeState {
  settings: Partial<CloudBudgetSettings>;
  usage: { service_key: string; estimated_cost_aud: number; occurred_at: string }[];
  enabled: Record<string, boolean>;
}

interface Emitted {
  name: string;
  pillar: string;
  cellKind?: string;
  cellId?: string;
  payload?: Record<string, unknown>;
}

function makeSupabase(state: FakeState) {
  const inserted: { table: string; rows: unknown }[] = [];

  const integrationRows = ["vertex_ai", "bigquery", "cloud_storage"].map((k) => ({
    service_key: k,
    provider: "google_cloud",
    enabled: state.enabled[k] ?? true,
    status: "configured",
  }));

  function builder(table: string) {
    const b: Record<string, unknown> = {};
    for (const m of ["select", "eq", "gte", "order", "limit", "update"]) {
      b[m] = () => b;
    }
    b["insert"] = (rows: unknown) => {
      inserted.push({ table, rows });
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
        data: table === "cloud_integrations" ? integrationRows : table === "cloud_usage_events" ? state.usage : [],
        error: null,
      }).then(res, rej);
    return b;
  }

  ledgerRef.from = builder;
  return {
    supabase: { from: (t: string) => builder(t), rpc: async () => ({ data: true }) } as never,
    inserted,
  };
}

/** Flatten every event handed to the emitter, with its actor option. */
function emissions(): { event: Emitted; actorUserId: string | null }[] {
  const out: { event: Emitted; actorUserId: string | null }[] = [];
  for (const call of emitSpy.mock.calls) {
    const [events, options] = call as unknown as [Emitted | Emitted[], { actorUserId?: string | null }];
    const list = Array.isArray(events) ? events : [events];
    for (const event of list) out.push({ event, actorUserId: options?.actorUserId ?? null });
  }
  return out;
}

function named(name: string) {
  return emissions().filter((e) => e.event.name === name);
}

let fetchMock: ReturnType<typeof vi.fn>;

function respond(status: number, body: unknown) {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  return {
    ok: status < 400,
    status,
    text: async () => text,
    json: async () => (typeof body === "string" ? JSON.parse(text) : body),
  } as unknown as Response;
}

beforeEach(() => {
  emitSpy.mockClear();
  invalidateBudgetSnapshot();
  fetchMock = vi.fn(async () => respond(200, {}));
  vi.stubGlobal("fetch", fetchMock);
});

const baseState = (over: Partial<FakeState> = {}): FakeState => ({
  settings: {},
  usage: [],
  enabled: {},
  ...over,
});

// ------------------------------------------------------- budget refusals

describe("budget-ceiling refusals emit on the spine", () => {
  it("daily exhaustion refuses Vertex with cloud.call.refused + cloud.budget.exceeded", async () => {
    const { supabase, inserted } = makeSupabase(
      baseState({
        settings: { daily_budget_aud: 0.0001, monthly_budget_aud: 50 },
      }),
    );

    await expect(
      invokeGovernedModel(supabase, {
        model: "gemini-2.5-flash",
        purpose: "health_check",
        systemInstruction: "probe",
        userContent: "hello",
        maxOutputTokens: 4096,
        attribution: { purpose: "health_check", actorUserId: ACTOR, missionId: MISSION },
      }),
    ).rejects.toThrow(/Refused/);

    const refused = named("cloud.call.refused");
    expect(refused).toHaveLength(1);
    expect(refused[0]!.event).toMatchObject({
      pillar: "strategy",
      cellKind: "cloud_integration",
      cellId: "vertex_ai",
      payload: {
        service_key: "vertex_ai",
        purpose: "health_check",
        model: "gemini-2.5-flash",
        estimated_cost_aud: 0,
        success: false,
        error_code: "budget_exhausted",
        mission_id: MISSION,
      },
    });
    expect(refused[0]!.actorUserId).toBe(ACTOR);

    const exceeded = named("cloud.budget.exceeded");
    expect(exceeded).toHaveLength(1);
    expect(exceeded[0]!.event).toMatchObject({
      pillar: "strategy",
      cellKind: "cloud_budget",
      cellId: "singleton",
      payload: { service_key: "vertex_ai", purpose: "health_check", reason: "budget_exhausted" },
    });
    expect(exceeded[0]!.actorUserId).toBe(ACTOR);

    // A refusal costs nothing and is still ledgered.
    expect(fetchMock).not.toHaveBeenCalled();
    expect(inserted.filter((i) => i.table === "cloud_usage_events")).toHaveLength(1);
    expect(named("cloud.call.recorded")).toHaveLength(0);
  });

  it("approval escalation emits human_approval_required against both registries", async () => {
    const { supabase } = makeSupabase(
      baseState({ settings: { human_approval_threshold_aud: 0.000001 } }),
    );

    await expect(
      invokeGovernedModel(supabase, {
        model: "gemini-2.5-flash",
        purpose: "health_check",
        systemInstruction: "probe",
        userContent: "hello",
        maxOutputTokens: 128,
        attribution: { purpose: "health_check", actorUserId: ACTOR },
      }),
    ).rejects.toThrow(/Approval required/);

    expect(named("cloud.call.refused")[0]!.event.payload).toMatchObject({
      error_code: "human_approval_required",
      mission_id: null,
    });
    expect(named("cloud.budget.exceeded")[0]!.event.payload).toMatchObject({
      reason: "human_approval_required",
    });
  });

  it("BigQuery adapter-level budget refusal attributes to the bigquery service", async () => {
    const { supabase } = makeSupabase(
      baseState({ settings: { daily_budget_aud: 0.0001, bigquery_max_bytes_billed: 10_995_116_277_76 } }),
    );

    await expect(
      runGovernedQuery(supabase, {
        sql: "SELECT 1",
        dryRun: false,
        attribution: { purpose: "research_extraction", actorUserId: ACTOR },
      }),
    ).rejects.toThrow(/budget_exhausted/);

    const refused = named("cloud.call.refused");
    expect(refused[0]!.event).toMatchObject({
      cellId: "bigquery",
      payload: {
        service_key: "bigquery",
        purpose: "research_extraction",
        model: null,
        estimated_cost_aud: 0,
        error_code: "budget_exhausted",
      },
    });
    expect(refused[0]!.actorUserId).toBe(ACTOR);
    expect(named("cloud.budget.exceeded")).toHaveLength(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("kill switch refusal reaches the budget registry as integration_disabled", async () => {
    const { supabase } = makeSupabase(baseState({ enabled: { bigquery: false } }));

    await expect(
      runGovernedQuery(supabase, {
        sql: "SELECT 1",
        dryRun: false,
        attribution: { purpose: "research_extraction", actorUserId: ACTOR },
      }),
    ).rejects.toThrow(/integration_disabled/);

    expect(named("cloud.call.refused")[0]!.event.payload).toMatchObject({
      service_key: "bigquery",
      error_code: "integration_disabled",
    });
    expect(named("cloud.budget.exceeded")[0]!.event.payload).toMatchObject({
      reason: "integration_disabled",
    });
  });
});

// ---------------------------------------------------------- SQL rejection

describe("write-SQL rejection emits a refusal but never a budget breach", () => {
  for (const sql of ["DROP TABLE atlas.jobs", "insert into atlas.jobs values (1)", "SELECT 1; DELETE FROM x"]) {
    it(`refuses and records: ${sql.slice(0, 24)}`, async () => {
      const { supabase, inserted } = makeSupabase(baseState());

      await expect(
        runGovernedQuery(supabase, {
          sql,
          dryRun: true,
          attribution: { purpose: "research_extraction", actorUserId: ACTOR, missionId: MISSION },
        }),
      ).rejects.toThrow(/permission_denied/);

      const refused = named("cloud.call.refused");
      expect(refused).toHaveLength(1);
      expect(refused[0]!.event).toMatchObject({
        pillar: "strategy",
        cellKind: "cloud_integration",
        cellId: "bigquery",
        payload: {
          service_key: "bigquery",
          purpose: "research_extraction",
          estimated_cost_aud: 0,
          success: false,
          error_code: "permission_denied",
          mission_id: MISSION,
        },
      });
      expect(refused[0]!.actorUserId).toBe(ACTOR);

      // A policy rejection is not a ceiling breach.
      expect(named("cloud.budget.exceeded")).toHaveLength(0);
      expect(fetchMock).not.toHaveBeenCalled();
      expect(inserted.filter((i) => i.table === "cloud_usage_events")).toHaveLength(1);
    });
  }
});

// -------------------------------------------------------- success emission

describe("successful calls emit cloud.call.recorded", () => {
  it("a BigQuery dry run records with zero cost and no budget event", async () => {
    fetchMock.mockResolvedValue(
      respond(200, { jobComplete: true, totalBytesProcessed: "1048576", schema: { fields: [] }, rows: [] }),
    );
    const { supabase } = makeSupabase(baseState());

    await runGovernedQuery(supabase, {
      sql: "SELECT 1",
      dryRun: true,
      attribution: { purpose: "research_extraction", actorUserId: ACTOR },
    });

    const recorded = named("cloud.call.recorded");
    expect(recorded).toHaveLength(1);
    expect(recorded[0]!.event).toMatchObject({
      cellKind: "cloud_integration",
      cellId: "bigquery",
      payload: {
        service_key: "bigquery",
        purpose: "research_extraction",
        success: true,
        estimated_cost_aud: 0,
        error_code: null,
      },
    });
    expect(recorded[0]!.actorUserId).toBe(ACTOR);
    expect(named("cloud.budget.exceeded")).toHaveLength(0);
    expect(named("cloud.call.refused")).toHaveLength(0);
  });

  it("a Vertex success records model, cost and actor", async () => {
    fetchMock.mockResolvedValue(
      respond(200, {
        candidates: [{ content: { parts: [{ text: "ok" }] } }],
        usageMetadata: { promptTokenCount: 12, candidatesTokenCount: 3 },
      }),
    );
    const { supabase } = makeSupabase(baseState());

    await invokeGovernedModel(supabase, {
      model: "gemini-2.5-flash",
      purpose: "health_check",
      systemInstruction: "probe",
      userContent: "hello",
      maxOutputTokens: 64,
      attribution: { purpose: "health_check", actorUserId: ACTOR, missionId: MISSION },
    });

    const recorded = named("cloud.call.recorded");
    expect(recorded).toHaveLength(1);
    expect(recorded[0]!.event.payload).toMatchObject({
      service_key: "vertex_ai",
      purpose: "health_check",
      model: "gemini-2.5-flash",
      success: true,
      error_code: null,
      mission_id: MISSION,
    });
    expect(Number(recorded[0]!.event.payload!["estimated_cost_aud"])).toBeGreaterThan(0);
    expect(recorded[0]!.actorUserId).toBe(ACTOR);
    expect(named("cloud.budget.exceeded")).toHaveLength(0);
  });
});

// --------------------------------------------------------- name registry

describe("emitted names are canonical", () => {
  it("every cloud emission is a registered event name", async () => {
    const { isKnownEventName } = await import("@/modules/steward/lib/registry");
    for (const n of [
      "cloud.call.recorded",
      "cloud.call.refused",
      "cloud.budget.exceeded",
      "cloud.budget.updated",
      "cloud.integration.enabled",
      "cloud.integration.disabled",
      "cloud.integration.tested",
    ]) {
      expect(isKnownEventName(n)).toBe(true);
    }
  });
});
