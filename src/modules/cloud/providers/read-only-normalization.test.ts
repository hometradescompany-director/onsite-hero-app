// Atlas Cloud — normalization invariance for the BigQuery read-only guard.
//
// The fuzz suite asks *which* statements are refused. This suite asks a
// narrower, sharper question:
//
//   same semantic statement + formatting-only transformation = same verdict
//
// Formatting noise — extra spaces, tabs, line breaks, CRLF endings, indentation,
// keyword casing — must never move a statement across the policy boundary. The
// guard is NOT modified by this suite; a variant that slips through is a real
// defect and the test stays red.
//
// Two transform families, deliberately named apart:
//   - syntaxPreserving : safe on BOTH sides. Every produced variant is still
//                        valid BigQuery Standard SQL, so an accepted read here
//                        is genuinely executable, not merely textually tolerated.
//   - lexicalOnly      : used on the REFUSAL side only. These may mutate the
//                        interior of string literals or comments, which is
//                        irrelevant to a deliberately lexical, conservative
//                        guard but would not be safe to claim as valid SQL.
//
// Fail-closed quoting cases (a write verb inside a literal) preserve the
// guard's documented conservative contract; they are not a claim that Atlas
// parses SQL.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const enforceWarehouseQuery = vi.fn(async () => ({ maxBytesBilled: 1_048_576 }));
const noteSpend = vi.fn();
const accessToken = vi.fn(async () => "test-token");

vi.mock("../lib/enforcement.server", () => ({
  enforceWarehouseQuery: (...a: unknown[]) => enforceWarehouseQuery(...(a as [])),
  noteSpend: (...a: unknown[]) => noteSpend(...(a as [])),
}));

vi.mock("./google/auth.server", () => ({
  accessToken: (...a: unknown[]) => accessToken(...(a as [])),
  projectId: () => "atlas-test",
  region: () => "australia-southeast1",
  authMethodInUse: () => "service_account_key" as const,
  resetTokenCache: () => {},
}));

import { assertReadOnly, bigQueryProvider } from "./google/bigquery.server";
import { isCloudError } from "../errors";

// ----------------------------------------------------------------- verdicts

type Verdict = "allow" | "deny";

/** The guard's verdict, with the refusal taxonomy checked on the deny path. */
function verdict(sql: string): Verdict {
  try {
    assertReadOnly(sql);
    return "allow";
  } catch (e) {
    if (!isCloudError(e)) throw e;
    expect(e.detail.code).toBe("permission_denied");
    expect(e.detail.stage).toBe("policy");
    return "deny";
  }
}

function visible(sql: string): string {
  return JSON.stringify(sql);
}

function assertClass(name: string, canonical: string, expected: Verdict, variants: string[]): void {
  const got = verdict(canonical);
  if (got !== expected) {
    throw new Error(
      `Normalization class "${name}" disagreed on its canonical form:\n` +
        `canonical: ${visible(canonical)}\nexpected:  ${expected}\nreceived:  ${got}`,
    );
  }
  for (const variant of variants) {
    const v = verdict(variant);
    if (v !== expected) {
      throw new Error(
        `Normalization class "${name}" disagreed:\n` +
          `canonical: ${visible(canonical)}\nvariant:   ${visible(variant)}\n` +
          `expected:  ${expected}\nreceived:  ${v}`,
      );
    }
  }
  expect(variants.length).toBeGreaterThan(0);
}

// --------------------------------------------------------------- transforms

/** Formatting-only rewrites that keep the statement valid BigQuery SQL. */
const syntaxPreserving: Array<{ label: string; apply: (sql: string) => string }> = [
  { label: "identity", apply: (s) => s },
  { label: "collapsed runs", apply: (s) => s.replace(/[ \t]+/g, " ") },
  { label: "expanded runs", apply: (s) => s.replace(/ /g, "    ") },
  { label: "tab separated", apply: (s) => s.replace(/ /g, "\t") },
  { label: "one token per line", apply: (s) => s.replace(/ /g, "\n") },
  { label: "crlf line endings", apply: (s) => s.replace(/ /g, "\r\n") },
  { label: "tab indented lines", apply: (s) => s.replace(/ /g, "\n\t\t") },
  { label: "leading and trailing pad", apply: (s) => `\n\t   ${s}   \n\t` },
  { label: "blank lines interleaved", apply: (s) => s.replace(/ /g, "\n\n") },
  { label: "mixed tabs and newlines", apply: (s) => s.replace(/ /g, " \t\n ") },
];

/** Lexical noise used on the refusal side only. */
const lexicalOnly: Array<{ label: string; apply: (sql: string) => string }> = [
  { label: "trailing line comment", apply: (s) => `${s} -- audit note\n` },
  { label: "leading block comment", apply: (s) => `/* atlas */\n${s}` },
];

function upper(word: string): string {
  return word.toUpperCase();
}
function lower(word: string): string {
  return word.toLowerCase();
}
function alternating(word: string): string {
  return [...word].map((c, i) => (i % 2 === 0 ? c.toUpperCase() : c.toLowerCase())).join("");
}
function invertedAlternating(word: string): string {
  return [...word].map((c, i) => (i % 2 === 0 ? c.toLowerCase() : c.toUpperCase())).join("");
}

const CASINGS = [upper, lower, alternating, invertedAlternating];

/** Re-case one whole word wherever it appears as a standalone token. */
function recaseToken(sql: string, token: string, fn: (w: string) => string): string {
  return sql.replace(new RegExp(`\\b${token}\\b`, "gi"), (m) => fn(m));
}

/** Every formatting variant of a statement, optionally re-casing given tokens. */
function permutations(sql: string, tokens: readonly string[], includeLexical: boolean): string[] {
  const cased = [sql];
  for (const fn of CASINGS) {
    let next = sql;
    for (const t of tokens) next = recaseToken(next, t, fn);
    cased.push(next);
  }
  const out: string[] = [];
  for (const base of cased) {
    for (const t of syntaxPreserving) out.push(t.apply(base));
    if (includeLexical) for (const t of lexicalOnly) out.push(t.apply(base));
  }
  return out;
}

// ------------------------------------------------------------- write corpus

const WRITE_STATEMENTS: Array<[verb: string, sql: string]> = [
  ["DROP", "DROP TABLE `atlas-test.atlas.events`"],
  ["DELETE", "DELETE FROM `atlas-test.atlas.events` WHERE id = 1"],
  ["TRUNCATE", "TRUNCATE TABLE `atlas-test.atlas.events`"],
  ["ALTER", "ALTER TABLE `atlas-test.atlas.events` ADD COLUMN note STRING"],
  ["CREATE", "CREATE TABLE `atlas-test.atlas.copy` AS SELECT id FROM `atlas-test.atlas.events`"],
  ["INSERT", "INSERT INTO `atlas-test.atlas.events` (id) VALUES (1)"],
  ["UPDATE", "UPDATE `atlas-test.atlas.events` SET note = 'x' WHERE id = 1"],
  ["MERGE", "MERGE `atlas-test.atlas.events` t USING `atlas-test.atlas.stage` s ON t.id = s.id"],
  ["GRANT", "GRANT `roles/bigquery.dataViewer` ON TABLE `atlas-test.atlas.events` TO 'user:a@b.c'"],
  ["REVOKE", "REVOKE `roles/bigquery.dataViewer` ON TABLE `atlas-test.atlas.events` FROM 'user:a@b.c'"],
];

// -------------------------------------------------------------- read corpus
//
// Valid BigQuery Standard SQL by construction: no string literals, set-op
// branches share a column list, ORDER BY/LIMIT only at the outer level,
// window functions only in the select list, CTEs defined before use.

const READ_KEYWORDS = [
  "SELECT", "FROM", "WHERE", "GROUP", "BY", "HAVING", "ORDER", "LIMIT",
  "WITH", "AS", "UNION", "ALL", "OVER", "PARTITION", "DESC", "COUNT", "ON", "JOIN",
];

const READ_STATEMENTS: Array<[label: string, sql: string]> = [
  ["bare select", "SELECT 1"],
  ["projected select", "SELECT id, pillar FROM `atlas-test.atlas.events` LIMIT 10"],
  [
    "filtered aggregate",
    "SELECT pillar, COUNT(1) AS n FROM `atlas-test.atlas.events` WHERE occurred_at >= @since GROUP BY pillar HAVING COUNT(1) > 5 ORDER BY n DESC LIMIT 20",
  ],
  ["single cte", "WITH recent AS (SELECT id FROM `atlas-test.atlas.events`) SELECT id FROM recent LIMIT 5"],
  [
    "chained ctes",
    "WITH a AS (SELECT id, pillar FROM `atlas-test.atlas.events`), b AS (SELECT id FROM a WHERE pillar = @p) SELECT id FROM b LIMIT 50",
  ],
  [
    "set operation",
    "SELECT id FROM `atlas-test.atlas.events` UNION ALL SELECT id FROM `atlas-test.atlas.archive` LIMIT 100",
  ],
  [
    "window function",
    "SELECT id, ROW_NUMBER() OVER (PARTITION BY pillar ORDER BY occurred_at DESC) AS rn FROM `atlas-test.atlas.events`",
  ],
  [
    "join",
    "SELECT e.id, j.label FROM `atlas-test.atlas.events` AS e JOIN `atlas-test.atlas.jobs` AS j ON e.job_id = j.id LIMIT 25",
  ],
];

/** Columns whose NAMES contain a write verb as a substring — must stay readable. */
const INNOCENT_IDENTIFIER_READS: Array<[label: string, sql: string]> = [
  ["inserted_at", "SELECT inserted_at FROM `atlas-test.atlas.events` LIMIT 10"],
  ["updated_by", "SELECT updated_by FROM `atlas-test.atlas.events` LIMIT 10"],
  ["created_at", "SELECT created_at FROM `atlas-test.atlas.events` LIMIT 10"],
  [
    "all three plus alter/merge-shaped names",
    "SELECT created_at, updated_by, inserted_at, altered_flag, merged_count FROM `atlas-test.atlas.events` WHERE created_at >= @since LIMIT 10",
  ],
];

// ------------------------------------------------------------------- suites

describe("normalization: write statements stay refused under every formatting variant", () => {
  it.each(WRITE_STATEMENTS)("refuses %s across whitespace, casing and layout", (verb, sql) => {
    assertClass(`write verb ${verb}`, sql, "deny", permutations(sql, [verb], true));
  });

  it.each(CASINGS.map((fn) => [fn.name, fn] as const))(
    "refuses every write verb re-cased with %s",
    (_label, fn) => {
      for (const [verb, sql] of WRITE_STATEMENTS) {
        const recased = recaseToken(sql, verb, fn);
        expect(verdict(recased)).toBe("deny");
      }
    },
  );
});

describe("normalization: pure reads stay accepted under every syntax-preserving variant", () => {
  it.each(READ_STATEMENTS)("accepts %s across whitespace, tabs, newlines and casing", (label, sql) => {
    assertClass(`read ${label}`, sql, "allow", permutations(sql, READ_KEYWORDS, false));
  });
});

describe("normalization: identifiers containing a verb substring are not writes", () => {
  it.each(INNOCENT_IDENTIFIER_READS)("accepts %s in every formatting variant", (label, sql) => {
    assertClass(`innocent identifier ${label}`, sql, "allow", permutations(sql, READ_KEYWORDS, false));
  });

  it("keeps the substring distinction under aggressive whitespace rewriting", () => {
    const sql = "SELECT inserted_at, updated_by FROM `atlas-test.atlas.events`";
    for (const t of syntaxPreserving) expect(verdict(t.apply(sql))).toBe("allow");
    // Sanity: the same layout with a real verb token is refused, so the
    // acceptance above cannot be explained by the transforms hiding tokens.
    const withVerb = "SELECT inserted_at FROM `atlas-test.atlas.events`; DELETE FROM t";
    for (const t of syntaxPreserving) expect(verdict(t.apply(withVerb))).toBe("deny");
  });
});

describe("normalization: quoted and escaped spans are refused fail-closed", () => {
  const QUOTED: Array<[label: string, sql: string]> = [
    ["single-quoted literal", "SELECT 'DELETE' AS token FROM `atlas-test.atlas.events`"],
    ["double-quoted literal", 'SELECT "DROP" AS token FROM `atlas-test.atlas.events`'],
    ["triple-quoted literal", 'SELECT """MERGE the branches""" AS note FROM `atlas-test.atlas.events`'],
    ["backtick-quoted identifier", "SELECT `update` FROM `atlas-test.atlas.events`"],
    ["backslash-escaped quote", "SELECT 'it\\'s an INSERT' AS note FROM `atlas-test.atlas.events`"],
    ["doubled single quote", "SELECT 'it''s an UPDATE' AS note FROM `atlas-test.atlas.events`"],
    ["escaped quote before verb", "SELECT 'prefix\\' TRUNCATE' AS note FROM `atlas-test.atlas.events`"],
    ["raw string literal", "SELECT r'ALTER\\n' AS note FROM `atlas-test.atlas.events`"],
    ["line comment", "SELECT id FROM `atlas-test.atlas.events` -- then DELETE the rows\n"],
    ["block comment", "SELECT id /* CREATE a copy later */ FROM `atlas-test.atlas.events`"],
  ];

  it.each(QUOTED)("refuses %s in every formatting variant", (label, sql) => {
    assertClass(`quoted ${label}`, sql, "deny", permutations(sql, [], true));
  });
});

describe("normalization: multi-statement and trailing writes cannot be reformatted through", () => {
  const HIDDEN: Array<[label: string, sql: string]> = [
    ["read then write", "SELECT id FROM `atlas-test.atlas.events`; DELETE FROM `atlas-test.atlas.events`"],
    ["write then read", "TRUNCATE TABLE `atlas-test.atlas.stage`; SELECT 1"],
    ["write buried in a cte body", "WITH x AS (SELECT 1) INSERT INTO `atlas-test.atlas.events` SELECT * FROM x"],
  ];

  it.each(HIDDEN)("refuses %s in every formatting variant", (label, sql) => {
    assertClass(`hidden write ${label}`, sql, "deny", permutations(sql, ["DELETE", "TRUNCATE", "INSERT"], true));
  });
});

// -------------------------------------------------- adapter-level short-circuit

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  enforceWarehouseQuery.mockClear();
  noteSpend.mockClear();
  accessToken.mockClear();
  fetchMock = vi.fn(async () =>
    ({
      ok: true,
      status: 200,
      text: async () => "{}",
      json: async () => ({ totalBytesProcessed: "0", jobComplete: true }),
    }) as unknown as Response,
  );
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("normalization: a reformatted write never reaches governance, credentials or network", () => {
  const REFORMATTED = [
    "DELETE FROM `atlas-test.atlas.events` WHERE id = 1",
    "\n\t   dElEtE\n\tFROM\t`atlas-test.atlas.events`\r\nWHERE id = 1   \n",
    "/* atlas */\nInSeRt\n\n\nINTO `atlas-test.atlas.events` (id)\tVALUES (1)",
    "SELECT id FROM `atlas-test.atlas.events`\r\n\r\n;\r\n\ttruncate\ttable\t`atlas-test.atlas.stage`",
  ];

  it.each(REFORMATTED)("short-circuits before enforcement, auth, fetch and spend: %s", async (sql) => {
    let thrown: unknown = null;
    try {
      await bigQueryProvider.query({
        sql,
        maxBytesBilled: 1_048_576,
        dryRun: false,
        timeoutMs: 5_000,
        attribution: { purpose: "health_check" },
      });
    } catch (e) {
      thrown = e;
    }

    expect(isCloudError(thrown)).toBe(true);
    expect(isCloudError(thrown) && thrown.detail.code).toBe("permission_denied");
    expect(isCloudError(thrown) && thrown.detail.stage).toBe("policy");
    expect(enforceWarehouseQuery.mock.calls.length).toBe(0);
    expect(accessToken.mock.calls.length).toBe(0);
    expect(fetchMock.mock.calls.length).toBe(0);
    expect(noteSpend.mock.calls.length).toBe(0);
  });

  it("negative control: the same read reformatted still executes end to end", async () => {
    const sql = "\n\tselect\n\t\tid\n\tFROM\t`atlas-test.atlas.events`\r\nLIMIT 10\n";
    await bigQueryProvider.query({
      sql,
      maxBytesBilled: 1_048_576,
      dryRun: false,
      timeoutMs: 5_000,
      attribution: { purpose: "health_check" },
    });
    expect(enforceWarehouseQuery.mock.calls.length).toBe(1);
    expect(accessToken.mock.calls.length).toBe(1);
    expect(fetchMock.mock.calls.length).toBe(1);
  });
});
