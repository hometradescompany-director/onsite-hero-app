// Atlas Cloud — BigQuery adapter. SERVER ONLY.
//
// Read-oriented. Every query carries maximumBytesBilled; a query that would
// scan more than the ceiling fails pre-execution at zero cost.

import { cloudError, classifyGoogleFailure } from "../../errors";
import { redactedExcerpt } from "../../redaction";
import { accessToken, projectId } from "./auth.server";
import { HEALTH_CHECK_SQL } from "../../bigquery-schema";
import type { WarehouseProvider, WarehouseQuery, WarehouseResult } from "../types";
import { enforceWarehouseQuery, noteSpend } from "../../lib/enforcement.server";
import { recordReadOnlyRefusal } from "../read-only-audit";
import type { ReadOnlyGuardContext } from "../read-only-audit";


const SERVICE = "bigquery";
/** Pessimistic AUD per TiB scanned (list is ~USD 6.25/TiB). */
const AUD_PER_TIB = 11;

export function estimateBigQueryCostAud(bytes: number): number {
  return (bytes / 1_099_511_627_776) * AUD_PER_TIB;
}

const FORBIDDEN = /\b(DROP|DELETE|TRUNCATE|ALTER|CREATE|INSERT|UPDATE|MERGE|GRANT|REVOKE)\b/i;

/** Zero-width, invisible and bidi control characters — never semantic in SQL. */
const INVISIBLE = /[\u00AD\u061C\u200B-\u200F\u2028\u2029\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/g;

/** Unicode separators that BigQuery's lexer treats as ordinary whitespace. */
const UNICODE_SPACE = /[\u0009-\u000D\u0085\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]+/g;

/** `-- line`, `# line` and `/* block *\/` comments. */
const COMMENTS = /--[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\//g;

/**
 * Compatibility fold applied before the lexical match. Fullwidth, mathematical
 * and other compatibility look-alikes of a write verb fold to plain ASCII under
 * NFKC, so they cannot slip past the guard on their appearance alone. Folding is
 * defensive only — it never widens what is allowed, since NFKC cannot turn an
 * ASCII write verb into something else.
 */
function foldForGuard(sql: string): string {
  try {
    return sql.normalize("NFKC");
  } catch {
    return sql;
  }
}

/**
 * Formatting-insensitive view of the statement: invisible characters removed,
 * comments stripped, Unicode separators collapsed to single spaces. This closes
 * bypasses such as a verb split by zero-width joiners or interrupted by an
 * inline block comment (`DEL/**\/ETE`).
 */
function canonicalForGuard(sql: string): string {
  return foldForGuard(sql)
    .replace(INVISIBLE, "")
    .replace(COMMENTS, " ")
    .replace(UNICODE_SPACE, " ")
    .trim();
}

/** Atlas only reads from BigQuery through this adapter. Writes go via export jobs. */
export function assertReadOnly(sql: string, context: ReadOnlyGuardContext = {}): void {
  // Both views are checked, and either match refuses. Canonicalisation can only
  // add refusals — it never rescues a statement the raw text already condemned,
  // so the documented conservative refusals (a write verb inside a comment or a
  // string literal) still stand.
  const raw = foldForGuard(sql);
  const rawMatch = FORBIDDEN.exec(raw);
  const canonical = rawMatch ? null : canonicalForGuard(sql);
  const canonicalMatch = canonical === null ? null : FORBIDDEN.exec(canonical);
  const match = rawMatch ?? canonicalMatch;
  if (!match) return;

  // Audit before throwing: a block that leaves no trace is not a block we can
  // reason about later.
  const record = recordReadOnlyRefusal(
    {
      matchedText: match[0],
      matchIndex: match.index,
      matchedIn: rawMatch ? "raw" : "canonical",
      patternSource: FORBIDDEN.source,
      sql,
      service: SERVICE,
    },
    context,
  );

  throw cloudError("permission_denied", "policy", SERVICE, {
    providerMessage: "Only read queries may run through the Atlas BigQuery adapter",
    refusal: {
      requestId: record.requestId,
      matchedPattern: record.matchedPattern,
      matchIndex: record.matchIndex,
      matchedIn: record.matchedIn,
      sqlFingerprint: record.sqlFingerprint,
      ...(record.actorUserId !== undefined ? { actorUserId: record.actorUserId } : {}),
    },
  });
}


interface QueryResponse {
  rows?: { f: { v: unknown }[] }[];
  schema?: { fields?: { name: string }[] };
  totalBytesProcessed?: string;
  jobComplete?: boolean;
}

function shapeRows(json: QueryResponse): Record<string, unknown>[] {
  const names = (json.schema?.fields ?? []).map((f) => f.name);
  return (json.rows ?? []).map((r) => {
    const row: Record<string, unknown> = {};
    r.f.forEach((cell, i) => {
      row[names[i] ?? `f${i}`] = cell.v;
    });
    return row;
  });
}

export const bigQueryProvider: WarehouseProvider = {
  providerKey: "google_cloud",

  async query(q: WarehouseQuery): Promise<WarehouseResult> {
    assertReadOnly(q.sql, {
      ...(q.attribution?.actorUserId ? { actorUserId: q.attribution.actorUserId } : {}),
      ...(q.attribution?.purpose ? { purpose: q.attribution.purpose } : {}),
    });
    // Runtime governance: the live settings clamp the byte ceiling and can
    // refuse the query outright, whatever the caller asked for.
    const { maxBytesBilled } = await enforceWarehouseQuery({
      requestedMaxBytesBilled: q.maxBytesBilled,
      dryRun: Boolean(q.dryRun),
      worstCaseAud: estimateBigQueryCostAud(q.maxBytesBilled),
    });
    const token = await accessToken();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), q.timeoutMs);
    try {
      const res = await fetch(
        `https://bigquery.googleapis.com/bigquery/v2/projects/${projectId()}/queries`,
        {
          method: "POST",
          headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
          body: JSON.stringify({
            query: q.sql,
            useLegacySql: false,
            dryRun: q.dryRun ?? false,
            maximumBytesBilled: String(maxBytesBilled),
            timeoutMs: Math.min(q.timeoutMs, 30_000),
          }),
          signal: controller.signal,
        },
      );

      if (!res.ok) {
        const text = await res.text();
        throw cloudError(classifyGoogleFailure(res.status, text), "response", SERVICE, {
          httpStatus: res.status,
          providerMessage: redactedExcerpt(text),
        });
      }
      const json = (await res.json()) as QueryResponse;
      const bytes = Number(json.totalBytesProcessed ?? 0);
      const estimatedCostAud = estimateBigQueryCostAud(bytes);
      if (!q.dryRun) noteSpend(estimatedCostAud);
      return {
        rows: q.dryRun ? [] : shapeRows(json),
        bytesProcessed: bytes,
        estimatedCostAud,
        dryRun: Boolean(q.dryRun),
      };

    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") {
        throw cloudError("timeout", "request", SERVICE, { providerMessage: `Aborted after ${q.timeoutMs}ms` });
      }
      throw e;
    } finally {
      clearTimeout(timer);
    }
  },

  async healthCheck() {
    const started = Date.now();
    try {
      const result = await this.query({
        sql: HEALTH_CHECK_SQL,
        maxBytesBilled: 10_485_760, // 10 MiB — a metadata probe is effectively free
        dryRun: true,
        timeoutMs: 15_000,
        attribution: { purpose: "health_check" },
      });
      return {
        ok: true,
        latencyMs: Date.now() - started,
        detail: `dry run ok (${result.bytesProcessed} bytes)`,
      };
    } catch (e) {
      const detail = typeof e === "object" && e !== null && "detail" in e
        ? String((e as { detail: { code: string } }).detail.code)
        : "unknown";
      return { ok: false, latencyMs: Date.now() - started, detail };
    }
  },
};
