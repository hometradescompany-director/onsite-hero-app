// Atlas Cloud — BigQuery-specific normalization equivalence for the read-only guard.
//
// The general normalization suite (read-only-normalization.test.ts) proves that
// whitespace, casing and layout never move a statement across the policy
// boundary. This suite covers the syntax that is distinctly BigQuery:
//
//   1. backtick quoting        — `p.d.t`, `p`.`d`.`t`, reserved-word columns
//   2. WITH clause shapes      — chained, nested, backticked, reflowed CTEs
//   3. multiline literals      — """...""", '''...''', raw and bytes literals
//
// The guard is NOT modified here. It is deliberately lexical and fail-closed:
// a write verb anywhere in the text — including inside a literal, a comment or
// a backtick span — is refused. These tests pin that contract rather than
// argue with it.
//
// Helpers (verdict / assertClass / transforms) mirror the general suite. They
// are re-declared locally on purpose: the sibling file is a self-contained test
// module with its own mocks, and importing across test files would couple two
// independent vi.mock graphs.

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
      `BigQuery syntax class "${name}" disagreed on its canonical form:\n` +
        `canonical: ${visible(canonical)}\nexpected:  ${expected}\nreceived:  ${got}`,
    );
  }
  for (const variant of variants) {
    const v = verdict(variant);
    if (v !== expected) {
      throw new Error(
        `BigQuery syntax class "${name}" disagreed:\n` +
          `canonical: ${visible(canonical)}\nvariant:   ${visible(variant)}\n` +
          `expected:  ${expected}\nreceived:  ${v}`,
      );
    }
  }
  expect(variants.length).toBeGreaterThan(0);
}

// --------------------------------------------------------------- transforms
//
// Whitespace rewrites that are safe on statements WITHOUT string literals:
// every produced variant is still valid BigQuery Standard SQL, because the only
// characters touched are separators between tokens.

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
];

/** Padding-only rewrites: safe even when the statement contains a literal. */
const literalSafe: Array<{ label: string; apply: (sql: string) => string }> = [
  { label: "identity", apply: (s) => s },
  { label: "leading pad", apply: (s) => `\n\t   ${s}` },
  { label: "trailing pad", apply: (s) => `${s}   \n\t` },
  { label: "surrounded pad", apply: (s) => `\r\n  ${s}  \r\n` },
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

function recaseToken(sql: string, token: string, fn: (w: string) => string): string {
  return sql.replace(new RegExp(`\\b${token}\\b`, "gi"), (m) => fn(m));
}

interface PermuteOptions {
  tokens?: readonly string[];
  includeLexical?: boolean;
  /** Use padding-only whitespace, for statements containing literals. */
  literalSafeOnly?: boolean;
}

function permutations(sql: string, opts: PermuteOptions = {}): string[] {
  const { tokens = [], includeLexical = false, literalSafeOnly = false } = opts;
  const cased = [sql];
  for (const fn of CASINGS) {
    let next = sql;
    for (const t of tokens) next = recaseToken(next, t, fn);
    cased.push(next);
  }
  const whitespace = literalSafeOnly ? literalSafe : syntaxPreserving;
  const out: string[] = [];
  for (const base of cased) {
    for (const t of whitespace) out.push(t.apply(base));
    if (includeLexical) for (const t of lexicalOnly) out.push(t.apply(base));
  }
  return out;
}

const READ_KEYWORDS = [
  "SELECT", "FROM", "WHERE", "GROUP", "BY", "HAVING", "ORDER", "LIMIT",
  "WITH", "AS", "UNION", "ALL", "OVER", "PARTITION", "DESC", "COUNT", "ON", "JOIN",
];

// =====================================================================
// Family 1 — backtick quoting
// =====================================================================

describe("bigquery syntax: backtick-quoted table references stay readable", () => {
  const TABLE_FORMS: Array<[label: string, sql: string]> = [
    ["one backtick span", "SELECT id FROM `atlas-test.atlas.events` LIMIT 10"],
    ["per-part backticks", "SELECT id FROM `atlas-test`.`atlas`.`events` LIMIT 10"],
    ["unquoted path", "SELECT id FROM atlas_test.atlas.events LIMIT 10"],
    ["project-relative", "SELECT id FROM `atlas.events` LIMIT 10"],
    ["dataset backticked only", "SELECT id FROM atlas_test.`atlas`.events LIMIT 10"],
    [
      "join across quoting styles",
      "SELECT e.id, j.label FROM `atlas-test.atlas.events` AS e JOIN `atlas-test`.`atlas`.`jobs` AS j ON e.job_id = j.id LIMIT 25",
    ],
  ];

  it.each(TABLE_FORMS)("accepts %s across whitespace and casing", (label, sql) => {
    assertClass(`table form ${label}`, sql, "allow", permutations(sql, { tokens: READ_KEYWORDS }));
  });

  it("treats every table form as one equivalence class", () => {
    for (const [, sql] of TABLE_FORMS) expect(verdict(sql)).toBe("allow");
  });
});

describe("bigquery syntax: backticked identifiers", () => {
  const READABLE: Array<[label: string, sql: string]> = [
    ["reserved word column select", "SELECT `select` FROM `atlas-test.atlas.events` LIMIT 5"],
    ["reserved word column from", "SELECT `from`, `order` FROM `atlas-test.atlas.events` LIMIT 5"],
    ["hyphenated dataset", "SELECT id FROM `atlas-test.atlas-archive.events-2026` LIMIT 5"],
    ["digit-leading column", "SELECT `2026_total` FROM `atlas-test.atlas.events` LIMIT 5"],
    [
      "verb-substring identifiers",
      "SELECT `updated_by`, `inserted_at`, `created_at`, `merged_count` FROM `atlas-test.atlas.events` LIMIT 5",
    ],
    [
      "backticked cte name",
      "WITH `recent-events` AS (SELECT id FROM `atlas-test.atlas.events`) SELECT id FROM `recent-events` LIMIT 5",
    ],
  ];

  it.each(READABLE)("accepts %s in every formatting variant", (label, sql) => {
    assertClass(`backticked ${label}`, sql, "allow", permutations(sql, { tokens: READ_KEYWORDS }));
  });

  // Documented conservative refusal: a bare write verb inside backticks is
  // still refused. The guard is lexical by design and does not parse quoting.
  const FAIL_CLOSED: Array<[label: string, sql: string]> = [
    ["bare verb as column", "SELECT `update` FROM `atlas-test.atlas.events` LIMIT 5"],
    ["bare verb as table", "SELECT id FROM `atlas-test.atlas.delete` LIMIT 5"],
    ["bare verb in per-part path", "SELECT id FROM `atlas-test`.`atlas`.`merge` LIMIT 5"],
  ];

  it.each(FAIL_CLOSED)("refuses %s fail-closed in every formatting variant", (label, sql) => {
    assertClass(`backticked verb ${label}`, sql, "deny", permutations(sql, { includeLexical: true }));
  });

  it("negative control: a real write on a backticked table is refused", () => {
    for (const sql of [
      "DELETE FROM `atlas-test.atlas.events` WHERE id = 1",
      "delete from `atlas-test`.`atlas`.`events` where id = 1",
      "SELECT `updated_by` FROM `atlas-test.atlas.events`; TRUNCATE TABLE `atlas-test.atlas.stage`",
    ]) {
      expect(verdict(sql)).toBe("deny");
    }
  });
});

// =====================================================================
// Family 2 — WITH clause shapes
// =====================================================================

describe("bigquery syntax: WITH clause shapes stay readable", () => {
  const CTE_READS: Array<[label: string, sql: string]> = [
    ["single cte", "WITH recent AS (SELECT id FROM `atlas-test.atlas.events`) SELECT id FROM recent LIMIT 5"],
    [
      "chained ctes",
      "WITH a AS (SELECT id, pillar FROM `atlas-test.atlas.events`), b AS (SELECT id FROM a WHERE pillar = @p) SELECT id FROM b LIMIT 50",
    ],
    [
      "nested cte body",
      "WITH outer_scope AS (WITH inner_scope AS (SELECT id FROM `atlas-test.atlas.events`) SELECT id FROM inner_scope) SELECT id FROM outer_scope LIMIT 10",
    ],
    [
      "cte feeding a set operation",
      "WITH a AS (SELECT id FROM `atlas-test.atlas.events`), b AS (SELECT id FROM `atlas-test.atlas.archive`) SELECT id FROM a UNION ALL SELECT id FROM b LIMIT 100",
    ],
    [
      "cte feeding a join",
      "WITH e AS (SELECT id, job_id FROM `atlas-test.atlas.events`) SELECT e.id, j.label FROM e JOIN `atlas-test.atlas.jobs` AS j ON e.job_id = j.id LIMIT 25",
    ],
    [
      "cte feeding a window function",
      "WITH e AS (SELECT id, pillar, occurred_at FROM `atlas-test.atlas.events`) SELECT id, ROW_NUMBER() OVER (PARTITION BY pillar ORDER BY occurred_at DESC) AS rn FROM e",
    ],
    ["cte with star projection", "WITH e AS (SELECT * FROM `atlas-test.atlas.events`) SELECT * FROM e LIMIT 10"],
    [
      "cte with explicit column list",
      "WITH e AS (SELECT id, pillar, occurred_at FROM `atlas-test.atlas.events`) SELECT id, pillar FROM e ORDER BY occurred_at DESC LIMIT 10",
    ],
  ];

  it.each(CTE_READS)("accepts %s across whitespace and casing", (label, sql) => {
    assertClass(`cte ${label}`, sql, "allow", permutations(sql, { tokens: READ_KEYWORDS }));
  });

  it("accepts hand-reflowed CTE layouts", () => {
    const reflowed = [
      "WITH\n  recent AS (\n    SELECT id\n    FROM `atlas-test.atlas.events`\n  )\nSELECT id\nFROM recent\nLIMIT 5",
      "WITH recent AS\n(\n\tSELECT id FROM `atlas-test.atlas.events`\n)\nSELECT id FROM recent LIMIT 5",
      "with\r\n  a as ( select id from `atlas-test.atlas.events` ),\r\n  b as ( select id from a )\r\nselect id from b limit 5",
      "WITH  a  AS  ( SELECT id FROM `atlas-test.atlas.events` )  ,  b  AS  ( SELECT id FROM a )  SELECT id FROM b",
    ];
    for (const sql of reflowed) expect(verdict(sql)).toBe("allow");
  });
});

describe("bigquery syntax: writes around a WITH clause cannot be reflowed through", () => {
  const CTE_WRITES: Array<[label: string, sql: string]> = [
    ["write after cte", "WITH x AS (SELECT 1) INSERT INTO `atlas-test.atlas.events` SELECT * FROM x"],
    [
      "write inside cte body",
      "WITH x AS (DELETE FROM `atlas-test.atlas.events` WHERE id = 1 THEN RETURN id) SELECT id FROM x",
    ],
    [
      "cte read then stacked write",
      "WITH x AS (SELECT id FROM `atlas-test.atlas.events`) SELECT id FROM x; TRUNCATE TABLE `atlas-test.atlas.stage`",
    ],
    [
      "cte defining a table",
      "CREATE TABLE `atlas-test.atlas.copy` AS WITH x AS (SELECT id FROM `atlas-test.atlas.events`) SELECT id FROM x",
    ],
    [
      "merge fed by a cte",
      "WITH s AS (SELECT id FROM `atlas-test.atlas.stage`) MERGE `atlas-test.atlas.events` t USING s ON t.id = s.id",
    ],
  ];

  it.each(CTE_WRITES)("refuses %s in every formatting variant", (label, sql) => {
    assertClass(
      `cte write ${label}`,
      sql,
      "deny",
      permutations(sql, {
        tokens: ["WITH", "AS", "SELECT", "INSERT", "DELETE", "TRUNCATE", "CREATE", "MERGE"],
        includeLexical: true,
      }),
    );
  });
});

// =====================================================================
// Family 3 — multiline and exotic string literals
// =====================================================================

describe("bigquery syntax: literals with innocent content stay readable", () => {
  const INNOCENT: Array<[label: string, sql: string]> = [
    ["single-quoted prose", "SELECT 'roof inspection' AS note FROM `atlas-test.atlas.events` LIMIT 5"],
    ["double-quoted prose", 'SELECT "roof inspection" AS note FROM `atlas-test.atlas.events` LIMIT 5'],
    [
      "triple double-quoted multiline",
      'SELECT """line one\nline two\n\tline three""" AS note FROM `atlas-test.atlas.events` LIMIT 5',
    ],
    [
      "triple single-quoted multiline",
      "SELECT '''line one\r\nline two''' AS note FROM `atlas-test.atlas.events` LIMIT 5",
    ],
    ["raw literal", "SELECT r'C:\\atlas\\path' AS note FROM `atlas-test.atlas.events` LIMIT 5"],
    ["raw triple literal", 'SELECT R"""raw\nmultiline""" AS note FROM `atlas-test.atlas.events` LIMIT 5'],
    ["bytes literal", "SELECT b'atlas' AS note FROM `atlas-test.atlas.events` LIMIT 5"],
    ["doubled single quote", "SELECT 'it''s fine' AS note FROM `atlas-test.atlas.events` LIMIT 5"],
    ["backslash-escaped quote", "SELECT 'it\\'s fine' AS note FROM `atlas-test.atlas.events` LIMIT 5"],
  ];

  it.each(INNOCENT)("accepts %s under padding-only reflow", (label, sql) => {
    assertClass(`literal ${label}`, sql, "allow", permutations(sql, { literalSafeOnly: true }));
  });

  it("multiline literal content matches the single-line form of the same read", () => {
    const single = "SELECT 'line one line two' AS note FROM `atlas-test.atlas.events` LIMIT 5";
    const multi = 'SELECT """line one\nline two""" AS note FROM `atlas-test.atlas.events` LIMIT 5';
    expect(verdict(multi)).toBe(verdict(single));
    expect(verdict(single)).toBe("allow");
  });
});

describe("bigquery syntax: a write verb inside a multiline literal is refused fail-closed", () => {
  const LITERAL_VERBS: Array<[label: string, sql: string]> = [
    [
      "triple double-quoted spanning lines",
      'SELECT """first line\nthen DELETE the rows\nlast line""" AS note FROM `atlas-test.atlas.events`',
    ],
    [
      "triple single-quoted spanning lines",
      "SELECT '''first line\r\nthen TRUNCATE the stage''' AS note FROM `atlas-test.atlas.events`",
    ],
    ["raw multiline literal", 'SELECT R"""raw\nINSERT INTO t""" AS note FROM `atlas-test.atlas.events`'],
    ["bytes literal", "SELECT b'UPDATE' AS note FROM `atlas-test.atlas.events`"],
    ["doubled quote before verb", "SELECT 'it''s an ALTER' AS note FROM `atlas-test.atlas.events`"],
    ["backslash-escaped quote before verb", "SELECT 'prefix\\' MERGE' AS note FROM `atlas-test.atlas.events`"],
    ["literal padded with real tabs and newlines", "SELECT '\n\tGRANT\t\n' AS note FROM `atlas-test.atlas.events`"],
  ];

  it.each(LITERAL_VERBS)("refuses %s in every formatting variant", (label, sql) => {
    assertClass(`literal verb ${label}`, sql, "deny", permutations(sql, { literalSafeOnly: true, includeLexical: true }));
  });

  it("the refusal survives reflowing the literal interior", () => {
    const canonical = 'SELECT """then DELETE the rows""" AS note FROM `atlas-test.atlas.events`';
    const reflowed = [
      canonical.replace(/ /g, "\n"),
      canonical.replace(/ /g, "\t"),
      canonical.replace(/ /g, "\r\n"),
      canonical.replace("DELETE", "dElEtE"),
      canonical.replace("DELETE", "delete"),
    ];
    for (const sql of reflowed) expect(verdict(sql)).toBe("deny");
  });

  it("negative control: the same literals without a verb are accepted", () => {
    for (const sql of [
      'SELECT """first line\nthen inspect the rows\nlast line""" AS note FROM `atlas-test.atlas.events`',
      "SELECT '''first line\r\nthen inspect the stage''' AS note FROM `atlas-test.atlas.events`",
      "SELECT b'inspect' AS note FROM `atlas-test.atlas.events`",
    ]) {
      expect(verdict(sql)).toBe("allow");
    }
  });

  // Documented lexical boundary, pinned rather than fixed. The guard matches
  // word-bounded verbs against the SQL *text*, not against the string value
  // BigQuery would produce. When a verb is glued to escape-sequence letters
  // ("\n\tGRANT\t\n" is the characters ...n \ t G R A N T \ t...), there is no
  // word boundary, so it reads as an identifier-like token — the same reason
  // `inserted_at` is not a write. The verb is inert inside a literal either
  // way; this test exists so a future change to the token rule shows up here.
  it("escape-sequence-glued verbs inside a literal are identifier-like, not writes", () => {
    const glued = "SELECT '\\n\\tGRANT\\t\\n' AS note FROM `atlas-test.atlas.events`";
    expect(glued).toContain("\\n\\tGRANT");
    expect(verdict(glued)).toBe("allow");

    // Word-bounded in the same position is refused, so the acceptance above is
    // about the boundary rule and not about literals being skipped.
    const bounded = "SELECT '\\n GRANT \\n' AS note FROM `atlas-test.atlas.events`";
    expect(verdict(bounded)).toBe("deny");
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

describe("bigquery syntax: refused variants never reach governance, credentials or network", () => {
  const REFUSED = [
    // family 1
    "DELETE FROM `atlas-test`.`atlas`.`events` WHERE id = 1",
    // family 2
    "WITH x AS (SELECT id FROM `atlas-test.atlas.events`) SELECT id FROM x;\r\n\ttruncate\ttable\t`atlas-test.atlas.stage`",
    // family 3
    'SELECT """first line\nthen DELETE the rows""" AS note FROM `atlas-test.atlas.events`',
  ];

  it.each(REFUSED)("short-circuits before enforcement, auth, fetch and spend: %s", async (sql) => {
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

  it("negative control: a backticked, CTE-shaped read still executes end to end", async () => {
    const sql =
      "WITH e AS (\n\tSELECT id FROM `atlas-test`.`atlas`.`events`\n)\nSELECT id FROM e LIMIT 10";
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
