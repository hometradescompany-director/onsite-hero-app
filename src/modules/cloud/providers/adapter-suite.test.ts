// Atlas Cloud — provider test-interface suite.
//
// Three invariants are asserted here for every provider adapter:
//   1. Budget ceilings bind at the adapter, before any network I/O.
//   2. BigQuery refuses write SQL before governance is even consulted.
//   3. Provider failures are normalised onto one Atlas taxonomy.
//
// The rule the suite enforces throughout: a refusal costs nothing. When Atlas
// refuses, `fetch` must never have been called.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./google/auth.server", () => ({
  accessToken: vi.fn(async () => "test-token"),
  projectId: () => "atlas-test",
  region: () => "australia-southeast1",
  authMethodInUse: () => "service_account_key" as const,
  resetTokenCache: () => {},
}));

import { vertexProvider, estimateVertexCostAud, estimateTokens } from "./google/vertex.server";
import { bigQueryProvider, assertReadOnly, estimateBigQueryCostAud } from "./google/bigquery.server";
import { cloudStorageProvider, uploadObject } from "./google/storage.server";
import {
  invalidateBudgetSnapshot,
  setBudgetSnapshot,
} from "../lib/enforcement.server";
import { DEFAULT_BUDGET_SETTINGS } from "../types";
import type { CloudBudgetSettings } from "../types";
import { classifyGoogleFailure, isCloudError } from "../errors";
import type { CloudErrorDetail } from "../errors";
import type { UploadIntent } from "../storage-layout";

const GIB = 1_073_741_824;
const MIB = 1_048_576;

let fetchMock: ReturnType<typeof vi.fn>;

function snapshot(settings: Partial<CloudBudgetSettings> = {}, spentToday = 0, storedBytes = 0) {
  setBudgetSnapshot({
    settings: { ...DEFAULT_BUDGET_SETTINGS, ...settings },
    spentTodayAud: spentToday,
    spentThisMonthAud: spentToday,
    storedBytes,
    enabled: { vertex_ai: true, bigquery: true, cloud_storage: true },
  });
}

function respond(status: number, body: unknown, ok = status < 400) {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  return {
    ok,
    status,
    text: async () => text,
    json: async () => (typeof body === "string" ? JSON.parse(body) : body),
  } as unknown as Response;
}

/** Run and return the normalised refusal detail, or null when it succeeded. */
async function detailOf(fn: () => Promise<unknown>): Promise<CloudErrorDetail | null> {
  try {
    await fn();
    return null;
  } catch (e) {
    if (isCloudError(e)) return e.detail;
    throw e;
  }
}

function vertexCall(over: Partial<Parameters<typeof vertexProvider.generateStructured>[0]> = {}) {
  return vertexProvider.generateStructured({
    model: "gemini-2.5-flash",
    systemInstruction: "probe",
    userContent: "hello",
    temperature: 0.2,
    maxOutputTokens: 256,
    attribution: { purpose: "health_check" },
    costCeilingAud: 5,
    timeoutMs: 5_000,
    retry: { attempts: 0, backoffMs: 1 },
    ...over,
  });
}

function query(over: Partial<Parameters<typeof bigQueryProvider.query>[0]> = {}) {
  return bigQueryProvider.query({
    sql: "SELECT 1",
    maxBytesBilled: 10 * MIB,
    dryRun: false,
    timeoutMs: 5_000,
    attribution: { purpose: "health_check" },
    ...over,
  });
}

function uploadIntent(over: Partial<UploadIntent> = {}): UploadIntent {
  return {
    zone: "staged",
    filename: "probe.json",
    contentType: "application/json",
    sizeBytes: 1024,
    metadata: { sha256: "a".repeat(64) },
    ...over,
  };
}

beforeEach(() => {
  invalidateBudgetSnapshot();
  process.env["GCS_BUCKET"] = "atlas-test-bucket";
  fetchMock = vi.fn(async () => respond(200, {}));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  invalidateBudgetSnapshot();
});

// ---------------------------------------------------------------- ceilings

describe("budget ceilings bind at every provider before I/O", () => {
  it("vertex refuses when the caller's own per-request ceiling is exceeded", async () => {
    snapshot();
    const d = await detailOf(() => vertexCall({ costCeilingAud: 0.000001 }));
    expect(d?.code).toBe("cost_ceiling_exceeded");
    expect(d?.stage).toBe("policy");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("vertex refuses on the live settings ceiling even when the caller allows more", async () => {
    snapshot({ vertex_per_request_ceiling_aud: 0.0000001 });
    const d = await detailOf(() => vertexCall({ costCeilingAud: 100 }));
    expect(d?.code).toBe("cost_ceiling_exceeded");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("vertex refuses once the daily budget is spent", async () => {
    snapshot(
      { daily_budget_aud: 1, vertex_per_request_ceiling_aud: 5, human_approval_threshold_aud: 100 },
      0.999,
    );
    const d = await detailOf(() => vertexCall({ maxOutputTokens: 4000 }));
    expect(d?.code).toBe("budget_exhausted");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("vertex escalates to a human above the approval threshold instead of spending", async () => {
    snapshot({ human_approval_threshold_aud: 0.0000001, vertex_per_request_ceiling_aud: 100 });
    const d = await detailOf(() => vertexCall({ costCeilingAud: 100 }));
    expect(d?.code).toBe("human_approval_required");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("vertex proceeds once the same spend carries human approval", async () => {
    snapshot({ human_approval_threshold_aud: 0.0000001, vertex_per_request_ceiling_aud: 100 });
    fetchMock.mockResolvedValue(
      respond(200, {
        candidates: [{ content: { parts: [{ text: "ok" }] } }],
        usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 2 },
      }),
    );
    const r = await vertexCall({ costCeilingAud: 100, approvedByHuman: true });
    expect(r.text).toBe("ok");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("vertex refuses every call while the emergency switch is on", async () => {
    snapshot({ emergency_disable: true });
    const d = await detailOf(() => vertexCall());
    expect(d?.code).toBe("integration_disabled");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("bigquery clamps the byte ceiling down to the live setting", async () => {
    snapshot({ bigquery_max_bytes_billed: 5 * MIB });
    fetchMock.mockResolvedValue(respond(200, { totalBytesProcessed: "0", jobComplete: true }));
    await query({ dryRun: true, maxBytesBilled: 500 * MIB });
    const body = JSON.parse(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body));
    expect(body.maximumBytesBilled).toBe(String(5 * MIB));
  });

  it("bigquery honours a caller asking for less than the ceiling", async () => {
    snapshot({ bigquery_max_bytes_billed: 500 * MIB });
    fetchMock.mockResolvedValue(respond(200, { totalBytesProcessed: "0", jobComplete: true }));
    await query({ dryRun: true, maxBytesBilled: MIB });
    const body = JSON.parse(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body));
    expect(body.maximumBytesBilled).toBe(String(MIB));
  });

  it("bigquery refuses a billable query once the budget is exhausted", async () => {
    snapshot(
      { daily_budget_aud: 1, human_approval_threshold_aud: 100, bigquery_max_bytes_billed: 900 * GIB },
      0.999,
    );
    const d = await detailOf(() => query({ maxBytesBilled: 900 * GIB }));
    expect(d?.code).toBe("budget_exhausted");
    expect(d?.stage).toBe("policy");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("bigquery still allows a dry run when the budget is exhausted — dry runs bill nothing", async () => {
    snapshot({ daily_budget_aud: 1, human_approval_threshold_aud: 100 }, 0.999);
    fetchMock.mockResolvedValue(respond(200, { totalBytesProcessed: "0", jobComplete: true }));
    const r = await query({ dryRun: true });
    expect(r.dryRun).toBe(true);
    expect(r.estimatedCostAud).toBe(0);
  });

  it("bigquery refuses even a dry run when the integration is switched off", async () => {
    snapshot();
    setBudgetSnapshot({ enabled: { bigquery: false } });
    const d = await detailOf(() => query({ dryRun: true }));
    expect(d?.code).toBe("integration_disabled");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("storage refuses an upload that would breach the stored-volume ceiling", async () => {
    snapshot({ storage_ceiling_gb: 1 }, 0, GIB);
    const d = await detailOf(() => uploadObject(uploadIntent({ sizeBytes: 4 * MIB }), "{}"));
    expect(d?.stage).toBe("policy");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("storage refuses uploads and reads while the emergency switch is on", async () => {
    snapshot({ emergency_disable: true });
    expect((await detailOf(() => uploadObject(uploadIntent(), "{}")))?.code).toBe("integration_disabled");
    expect((await detailOf(() => cloudStorageProvider.signedReadUrl("staged/a/b/probe.json", 60)))?.code)
      .toBe("integration_disabled");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("storage rejects a policy-breaking upload before governance or I/O", async () => {
    snapshot();
    const d = await detailOf(() =>
      uploadObject(uploadIntent({ zone: "raw", contentType: "application/x-msdownload" }), "{}"),
    );
    expect(d?.code).toBe("upload_rejected");
    expect(d?.stage).toBe("policy");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("cost estimators stay pessimistic, so ceilings bind early rather than late", () => {
    expect(estimateVertexCostAud("gemini-2.5-pro", 1000, 1000)).toBeGreaterThan(
      estimateVertexCostAud("gemini-2.5-flash", 1000, 1000),
    );
    expect(estimateTokens("x".repeat(350))).toBeGreaterThanOrEqual(100);
    expect(estimateBigQueryCostAud(1_099_511_627_776)).toBeGreaterThan(0);
  });
});

// -------------------------------------------------------- write-SQL refusal

describe("bigquery refuses write SQL", () => {
  /** Synchronous guard probe: returns the normalised refusal detail, or null. */
  function detailFor(sql: string): CloudErrorDetail | null {
    try {
      assertReadOnly(sql);
      return null;
    } catch (e) {
      return isCloudError(e) ? e.detail : null;
    }
  }

  const writes = [
    "DROP TABLE atlas.events",
    "delete from atlas.events where 1=1",
    "TRUNCATE TABLE atlas.events",
    "ALTER TABLE atlas.events ADD COLUMN x INT64",
    "CREATE TABLE atlas.tmp AS SELECT 1",
    "INSERT INTO atlas.events VALUES (1)",
    "UPDATE atlas.events SET x = 1",
    "MERGE atlas.events USING s ON TRUE WHEN MATCHED THEN DELETE",
    "GRANT `roles/bigquery.dataViewer` ON TABLE atlas.events TO 'user:a@b.c'",
    "REVOKE `roles/bigquery.dataViewer` ON TABLE atlas.events FROM 'user:a@b.c'",
  ];

  for (const sql of writes) {
    it(`rejects: ${sql.slice(0, 40)}`, () => {
      expect(() => assertReadOnly(sql)).toThrow();
      const d = (() => {
        try {
          assertReadOnly(sql);
          return null;
        } catch (e) {
          return isCloudError(e) ? e.detail : null;
        }
      })();
      expect(d?.code).toBe("permission_denied");
      expect(d?.stage).toBe("policy");
    });
  }

  it("rejects a write hidden after a leading read", async () => {
    snapshot();
    const d = await detailOf(() => query({ sql: "SELECT 1; DROP TABLE atlas.events" }));
    expect(d?.code).toBe("permission_denied");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses write SQL before governance is consulted, not after", async () => {
    // Budget is exhausted too; the SQL refusal must win, proving it runs first.
    snapshot({ daily_budget_aud: 0.0001 }, 10);
    const d = await detailOf(() => query({ sql: "INSERT INTO atlas.events VALUES (1)" }));
    expect(d?.code).toBe("permission_denied");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  // --- parameterized queries -------------------------------------------------
  // Parameter placeholders must not smuggle a verb past the guard, and must not
  // make an ordinary read look like a write.

  const parameterizedWrites = [
    "INSERT INTO atlas.events (id) VALUES (@id)",
    "UPDATE atlas.events SET label = @label WHERE id = @id",
    "DELETE FROM atlas.events WHERE occurred_at < @cutoff",
    "MERGE atlas.events t USING (SELECT @id AS id) s ON t.id = s.id WHEN MATCHED THEN UPDATE SET t.id = @id",
    "delete from atlas.events where id = ?",
    "INSERT INTO atlas.events VALUES (?, ?, ?)",
    "CREATE TEMP TABLE t AS SELECT * FROM atlas.events WHERE id = @id",
  ];

  for (const sql of parameterizedWrites) {
    it(`rejects parameterized write: ${sql.slice(0, 44)}`, () => {
      const d = detailFor(sql);
      expect(d?.code).toBe("permission_denied");
      expect(d?.stage).toBe("policy");
    });
  }

  it("permits parameterized reads", () => {
    expect(() =>
      assertReadOnly("SELECT id, label FROM atlas.events WHERE occurred_at >= @since LIMIT @lim"),
    ).not.toThrow();
    expect(() => assertReadOnly("SELECT * FROM atlas.events WHERE id = ?")).not.toThrow();
    expect(() =>
      assertReadOnly(
        "WITH w AS (SELECT * FROM atlas.events WHERE kind = @kind) SELECT COUNT(*) FROM w",
      ),
    ).not.toThrow();
  });

  // --- tricky placements -----------------------------------------------------
  // The guard is deliberately conservative: a write verb anywhere in the text —
  // inside a line comment, a block comment, a string literal, an identifier
  // quote, or split across newlines — is refused. Refusing a harmless-looking
  // read is cheap; letting a real write through is not. These cases pin that
  // fail-closed posture so nobody "fixes" it into a parser that can be fooled.

  const trickyPlacements: { label: string; sql: string }[] = [
    { label: "line comment", sql: "SELECT 1 -- DROP TABLE atlas.events" },
    { label: "line comment (hash)", sql: "SELECT 1 # DELETE FROM atlas.events" },
    { label: "block comment", sql: "SELECT 1 /* INSERT INTO atlas.events */ FROM atlas.events" },
    { label: "comment before statement", sql: "/* UPDATE */ SELECT 1" },
    { label: "string literal", sql: "SELECT 'DROP TABLE atlas.events' AS note" },
    { label: "double-quoted literal", sql: 'SELECT "TRUNCATE TABLE x" AS note' },
    { label: "triple-quoted literal", sql: "SELECT '''MERGE something''' AS note" },
    { label: "backtick identifier", sql: "SELECT * FROM `atlas.delete_log`  WHERE 1=1 AND 'INSERT' = 'INSERT'" },
    { label: "newline split", sql: "SELECT 1;\n\n   DROP\n   TABLE atlas.events" },
    { label: "trailing semicolon chain", sql: "SELECT 1;;; TRUNCATE TABLE atlas.events;" },
    { label: "mixed case", sql: "sElEcT 1; DrOp TaBlE atlas.events" },
    { label: "tab separated", sql: "SELECT\t1;\tALTER\tTABLE\tatlas.events\tADD\tCOLUMN\tx\tINT64" },
    { label: "nested in subquery", sql: "SELECT (SELECT 1) FROM (SELECT 1) WHERE 'grant' IN ('grant')" },
    { label: "unicode-adjacent punctuation", sql: "SELECT 1 /*—REVOKE—*/" },
  ];

  for (const { label, sql } of trickyPlacements) {
    it(`refuses fail-closed (${label})`, () => {
      const d = detailFor(sql);
      expect(d?.code).toBe("permission_denied");
      expect(d?.stage).toBe("policy");
    });
  }

  it("a comment-hidden verb still refuses before any budget or governance work", async () => {
    // No budget snapshot is loaded at all: if governance ran first it would have
    // to resolve one, and the refusal would not be a policy-stage refusal.
    invalidateBudgetSnapshot();
    const d = await detailOf(() =>
      query({ sql: "SELECT count(*) FROM atlas.events -- DELETE FROM atlas.events" }),
    );
    expect(d?.code).toBe("permission_denied");
    expect(d?.stage).toBe("policy");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("a string-literal verb refuses even when budget headroom is ample", async () => {
    snapshot({ daily_budget_aud: 10_000 }, 0);
    const d = await detailOf(() => query({ sql: "SELECT 'INSERT' AS verb" }));
    expect(d?.code).toBe("permission_denied");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("permits ordinary read shapes", () => {
    expect(() => assertReadOnly("SELECT 1")).not.toThrow();
    expect(() => assertReadOnly("WITH t AS (SELECT 1) SELECT * FROM t")).not.toThrow();
    expect(() => assertReadOnly("select count(*) from atlas.events")).not.toThrow();
    expect(() =>
      assertReadOnly("SELECT * FROM atlas.events /* read-only metadata probe */ LIMIT 10"),
    ).not.toThrow();
  });
});

// ------------------------------------------------------- fail classification

describe("provider failures normalise onto one taxonomy", () => {
  const cases: { status: number; body: string; code: string }[] = [
    { status: 403, body: "BigQuery API has not been used in project 123 before", code: "api_disabled" },
    { status: 403, body: "SERVICE_DISABLED", code: "api_disabled" },
    { status: 403, body: "Billing account for project is disabled", code: "billing_unavailable" },
    { status: 401, body: "Invalid authentication credentials", code: "invalid_credentials" },
    { status: 403, body: "Caller does not have permission", code: "permission_denied" },
    { status: 429, body: "RESOURCE_EXHAUSTED: quota exceeded", code: "rate_limited" },
    { status: 408, body: "DEADLINE_EXCEEDED", code: "timeout" },
    { status: 503, body: "backend unavailable", code: "service_unavailable" },
    { status: 500, body: "something odd", code: "unknown" },
  ];

  for (const c of cases) {
    it(`classifies ${c.status} "${c.body.slice(0, 28)}" as ${c.code}`, () => {
      expect(classifyGoogleFailure(c.status, c.body)).toBe(c.code);
    });
  }

  it("classifies identically across vertex, bigquery and storage", async () => {
    for (const c of cases) {
      snapshot();
      fetchMock.mockResolvedValue(respond(c.status, c.body, false));
      const vertex = await detailOf(() => vertexCall());
      const warehouse = await detailOf(() => query({ dryRun: true }));
      const storage = await detailOf(() => uploadObject(uploadIntent(), "{}"));
      expect([vertex?.code, warehouse?.code, storage?.code]).toEqual([c.code, c.code, c.code]);
      expect([vertex?.stage, warehouse?.stage, storage?.stage]).toEqual(["response", "response", "response"]);
      expect([vertex?.httpStatus, warehouse?.httpStatus, storage?.httpStatus])
        .toEqual([c.status, c.status, c.status]);
      expect([vertex?.service, warehouse?.service, storage?.service])
        .toEqual(["vertex_ai", "bigquery", "cloud_storage"]);
    }
  });

  it("marks only transient classes retryable, on every provider", async () => {
    const transient = { status: 503, body: "backend unavailable" };
    const permanent = { status: 403, body: "Caller does not have permission" };
    for (const [c, expected] of [[transient, true], [permanent, false]] as const) {
      snapshot();
      fetchMock.mockResolvedValue(respond(c.status, c.body, false));
      const vertex = await detailOf(() => vertexCall());
      const warehouse = await detailOf(() => query({ dryRun: true }));
      const storage = await detailOf(() => uploadObject(uploadIntent(), "{}"));
      expect([vertex?.retryable, warehouse?.retryable, storage?.retryable])
        .toEqual([expected, expected, expected]);
    }
  });

  it("retries a retryable provider failure and stops at the attempt limit", async () => {
    snapshot();
    fetchMock.mockResolvedValue(respond(503, "backend unavailable", false));
    const d = await detailOf(() => vertexCall({ retry: { attempts: 2, backoffMs: 1 } }));
    expect(d?.code).toBe("service_unavailable");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("does not retry a permanent provider failure", async () => {
    snapshot();
    fetchMock.mockResolvedValue(respond(403, "Caller does not have permission", false));
    const d = await detailOf(() => vertexCall({ retry: { attempts: 2, backoffMs: 1 } }));
    expect(d?.code).toBe("permission_denied");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("classifies an aborted call as a request-stage timeout", async () => {
    snapshot();
    fetchMock.mockImplementation(async () => {
      const e = new Error("aborted");
      e.name = "AbortError";
      throw e;
    });
    const vertex = await detailOf(() => vertexCall());
    const warehouse = await detailOf(() => query({ dryRun: true }));
    expect([vertex?.code, warehouse?.code]).toEqual(["timeout", "timeout"]);
    expect([vertex?.stage, warehouse?.stage]).toEqual(["request", "request"]);
  });

  it("classifies an empty model answer as an invalid response, not a success", async () => {
    snapshot();
    fetchMock.mockResolvedValue(respond(200, { candidates: [{ content: { parts: [{ text: "" }] } }] }));
    const d = await detailOf(() => vertexCall());
    expect(d?.code).toBe("invalid_model_response");
    expect(d?.stage).toBe("response");
  });

  it("classifies unparseable structured output distinctly from an empty answer", async () => {
    snapshot();
    fetchMock.mockResolvedValue(
      respond(200, { candidates: [{ content: { parts: [{ text: "not json" }] } }] }),
    );
    const d = await detailOf(() =>
      vertexCall({ responseSchema: { type: "object", properties: {} } }),
    );
    expect(d?.code).toBe("invalid_structured_json");
  });

  it("keeps provider text redacted inside the normalised detail", async () => {
    snapshot();
    fetchMock.mockResolvedValue(
      respond(401, 'Invalid credentials: "Bearer ya29.SECRETTOKENVALUE1234567890"', false),
    );
    const d = await detailOf(() => vertexCall());
    expect(d?.code).toBe("invalid_credentials");
    expect(d?.providerMessage ?? "").not.toContain("SECRETTOKENVALUE1234567890");
  });

  it("reports a failed health check by taxonomy code, never provider text", async () => {
    snapshot();
    fetchMock.mockResolvedValue(respond(403, "Caller does not have permission", false));
    const bq = await bigQueryProvider.healthCheck();
    expect(bq.ok).toBe(false);
    expect(bq.detail).toBe("permission_denied");
  });
});
