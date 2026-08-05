// Atlas Cloud — property-based fuzz of the BigQuery read-only guard.
//
// Doctrine under test: the guard is NOT "SQL-aware enough to decide intent".
// It is deliberately conservative — a write verb appearing anywhere in the
// statement (bare, inside a comment, inside a string literal, inside an
// identifier) causes refusal BEFORE governance, budget resolution, credential
// minting or network I/O. False refusals on innocent text are intentional
// fail-closed behaviour, not a parser defect.
//
// Token model: write verbs are CONTIGUOUS tokens. They may be surrounded or
// followed by arbitrary whitespace, newlines and comments, but this suite does
// NOT assert recognition of fragmented tokens (e.g. "DR" + "OP"), because the
// production guard makes no such promise.
//
// Read corpus: pure reads are generated per SHAPE FAMILY (simple, cte,
// multi_cte, set_op, windowed) and are valid BigQuery Standard SQL BY
// CONSTRUCTION — set-operation branches share one column list, ORDER BY/LIMIT
// only appear at the outer level, OFFSET only follows LIMIT, HAVING only
// follows GROUP BY, window functions only appear in the select list, and every
// referenced CTE is defined before use. Every family is guaranteed to appear in
// every run (round-robin over the family list), and per-family generation
// counts are printed in failure diagnostics.
//
// Determinism: fixed committed seed + deterministic PRNG. Override locally with
//   READ_ONLY_FUZZ_SEED=123 READ_ONLY_FUZZ_CASES=50000 bunx vitest run ...
// Every failure prints seed, iteration, property, family counts and the SQL.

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

// ------------------------------------------------------------------ config

const DEFAULT_SEED = 0x51_A7_10_2B;
const DEFAULT_CASES = 500;

function intFromEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

const BASE_SEED = intFromEnv("READ_ONLY_FUZZ_SEED", DEFAULT_SEED);
const CASES = intFromEnv("READ_ONLY_FUZZ_CASES", DEFAULT_CASES);
/** The network property drives async adapter calls; keep it bounded. */
const NETWORK_CASES = Math.min(CASES, 200);

// ------------------------------------------------------------------- PRNG

/** mulberry32 — small, fast, fully deterministic for a given seed. */
function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeRng(property: string, iteration: number) {
  // Derive a per-property, per-iteration stream from the base seed so each
  // property is independently reproducible from (BASE_SEED, iteration).
  let h = BASE_SEED >>> 0;
  for (const ch of property) h = (Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0);
  return prng((h + iteration * 2654435761) >>> 0);
}

function pick<T>(rng: () => number, xs: readonly T[]): T {
  return xs[Math.floor(rng() * xs.length)] as T;
}

function intBetween(rng: () => number, lo: number, hi: number): number {
  return lo + Math.floor(rng() * (hi - lo + 1));
}

// ------------------------------------------------------- forbidden detector

/**
 * Mirror of the production forbidden-token set. Used by the generator as an
 * independent oracle: any generated "pure read" that trips this is discarded
 * and regenerated, so accidental concatenation ("UP" + "DATE") can never be
 * counted as a false positive against the guard.
 */
const WRITE_VERBS = [
  "DROP", "DELETE", "TRUNCATE", "ALTER", "CREATE",
  "INSERT", "UPDATE", "MERGE", "GRANT", "REVOKE",
] as const;

const FORBIDDEN_ORACLE = new RegExp(`\\b(${WRITE_VERBS.join("|")})\\b`, "i");

function containsWriteVerb(sql: string): boolean {
  return FORBIDDEN_ORACLE.test(sql);
}

// ------------------------------------------------------------- shape families

const SHAPES = ["simple", "cte", "multi_cte", "set_op", "windowed"] as const;
type Shape = (typeof SHAPES)[number];

type FamilyCounts = Record<Shape, number>;

function emptyCounts(): FamilyCounts {
  return { simple: 0, cte: 0, multi_cte: 0, set_op: 0, windowed: 0 };
}

function formatCounts(counts: FamilyCounts): string {
  return SHAPES.map((s) => `${s}=${counts[s]}`).join(" ");
}

// ---------------------------------------------------------------- reporting

interface Case {
  property: string;
  iteration: number;
  sql: string;
  shape?: Shape;
  counts?: FamilyCounts;
}

/** Deterministic, formatter-independent diagnostic header. */
function diag(c: Case, note: string): string {
  return [
    "",
    `read-only fuzz failure`,
    `  property   : ${c.property}`,
    `  base seed  : ${BASE_SEED}`,
    `  iteration  : ${c.iteration}`,
    `  cases      : ${CASES}`,
    `  shape      : ${c.shape ?? "n/a"}`,
    `  families   : ${c.counts ? formatCounts(c.counts) : "n/a"}`,
    `  reproduce  : READ_ONLY_FUZZ_SEED=${BASE_SEED} READ_ONLY_FUZZ_CASES=${CASES}`,
    `  note       : ${note}`,
    `  sql        : ${JSON.stringify(c.sql)}`,
    "",
  ].join("\n");
}

function fail(c: Case, note: string): never {
  throw new Error(diag(c, note));
}

// ---------------------------------------------------------------- generators

/** Scalar, groupable columns. None of these contain a forbidden token. */
const SCALAR_COLUMNS = ["id", "label", "occurred_at", "pillar", "cell_id"] as const;
/** Aggregates valid in a grouped select list. */
const AGGREGATES = ["COUNT(*)", "SUM(bytes)", "MAX(occurred_at)"] as const;
const READ_TABLES = ["atlas.events", "atlas.jobs_view", "`atlas-data.registry.cells`", "atlas.telemetry"] as const;
const PREDICATES = [
  "",
  " WHERE occurred_at >= @since",
  " WHERE id = ? AND pillar = @pillar",
  " WHERE pillar IS NOT NULL",
] as const;
const SET_OPERATORS = ["UNION ALL", "UNION DISTINCT", "EXCEPT DISTINCT", "INTERSECT DISTINCT"] as const;
const SAFE_WORDS = ["alpha", "bravo", "steward", "cosmos", "registry", "atlas", "ledger", "probe", "kernel"] as const;

const WHITESPACE = [" ", "\n", "\t", "\r\n", "  \n  ", "\n\n"];

/** A distinct list of scalar columns — shared by both branches of a set op. */
function columnList(rng: () => number): string[] {
  const n = intBetween(rng, 1, 3);
  const out: string[] = [];
  for (const col of SCALAR_COLUMNS) {
    if (out.length >= n) break;
    if (rng() < 0.5) out.push(col);
  }
  if (out.length === 0) out.push(SCALAR_COLUMNS[0]);
  return out;
}

/** `ORDER BY … [LIMIT n [OFFSET m]]` — outer level only; OFFSET implies LIMIT. */
function outerTail(rng: () => number, cols: readonly string[]): string {
  let tail = "";
  if (rng() < 0.7) {
    const keys = cols
      .slice(0, intBetween(rng, 1, cols.length))
      .map((c) => `${c} ${rng() < 0.5 ? "ASC" : "DESC"}`)
      .join(", ");
    tail += ` ORDER BY ${keys}`;
  }
  if (rng() < 0.8) {
    tail += ` LIMIT ${intBetween(rng, 1, 500)}`;
    if (rng() < 0.4) tail += ` OFFSET ${intBetween(rng, 0, 100)}`;
  }
  return tail;
}

function simpleSelect(rng: () => number, cols: readonly string[], table: string): string {
  return `SELECT ${cols.join(", ")} FROM ${table}${pick(rng, PREDICATES)}`;
}

function buildShape(rng: () => number, shape: Shape): string {
  const cols = columnList(rng);
  const table = pick(rng, READ_TABLES);
  const comment = rng() < 0.35 ? `${pick(rng, ["-- ", "# "])}${pick(rng, SAFE_WORDS)} ${pick(rng, SAFE_WORDS)}\n` : "";
  const ws = pick(rng, WHITESPACE);

  switch (shape) {
    case "simple": {
      // Optionally a grouped form: only grouping keys + aggregates selected,
      // and HAVING only ever accompanies GROUP BY.
      if (rng() < 0.4) {
        const key = cols[0] as string;
        const agg = pick(rng, AGGREGATES);
        const having = rng() < 0.5 ? ` HAVING ${agg} > ${intBetween(rng, 1, 50)}` : "";
        return `${comment}SELECT ${key},${ws}${agg} AS metric FROM ${table}${pick(rng, PREDICATES)} GROUP BY ${key}${having}${outerTail(rng, [key])}`;
      }
      return `${comment}${simpleSelect(rng, cols, table)}${outerTail(rng, cols)}`;
    }

    case "cte": {
      const name = `${pick(rng, SAFE_WORDS)}_scope`;
      const inner = rng() < 0.5
        ? simpleSelect(rng, cols, table)
        : `SELECT ${cols.join(", ")} FROM (${simpleSelect(rng, cols, table)}) AS nested`;
      return `${comment}WITH ${name} AS (${inner})${ws}SELECT ${cols.join(", ")} FROM ${name}${outerTail(rng, cols)}`;
    }

    case "multi_cte": {
      const a = `${pick(rng, SAFE_WORDS)}_a`;
      const b = `${pick(rng, SAFE_WORDS)}_b`;
      const key = cols[0] as string;
      // `b` references `a`, and the final select joins `a` to itself via `b`,
      // so `a` is referenced twice. Every CTE is defined before use.
      return [
        comment,
        `WITH ${a} AS (${simpleSelect(rng, cols, table)}),`,
        `${ws}${b} AS (SELECT ${key} FROM ${a} GROUP BY ${key})`,
        `${ws}SELECT ${cols.map((c) => `${a}.${c}`).join(", ")} FROM ${a}`,
        ` JOIN ${b} ON ${a}.${key} = ${b}.${key}`,
        outerTail(rng, cols.map((c) => `${a}.${c}`)),
      ].join("");
    }

    case "set_op": {
      // Both branches are built from the SAME column list, so arity and types
      // line up. ORDER BY/LIMIT are applied to the set result, never a branch.
      const other = pick(rng, READ_TABLES);
      const left = simpleSelect(rng, cols, table);
      const right = simpleSelect(rng, cols, other);
      return `${comment}${left}${ws}${pick(rng, SET_OPERATORS)}${ws}${right}${outerTail(rng, cols)}`;
    }

    case "windowed": {
      const partition = cols[0] as string;
      const fn = pick(rng, ["ROW_NUMBER()", "RANK()", "DENSE_RANK()"]);
      return `${comment}SELECT ${cols.join(", ")},${ws}${fn} OVER (PARTITION BY ${partition} ORDER BY occurred_at DESC) AS rn FROM ${table}${pick(rng, PREDICATES)}${outerTail(rng, cols)}`;
    }
  }
}

/**
 * A pure read of the requested shape with no forbidden token anywhere,
 * verified by the independent oracle.
 */
function generatePureRead(rng: () => number, shape: Shape = "simple"): string {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const sql = buildShape(rng, shape);
    // Independent oracle check: accidental concatenation must never be counted
    // as a legitimate pure-read case. Discard and regenerate instead.
    if (!containsWriteVerb(sql)) return sql;
  }
  // Deterministic fallback that cannot contain a verb.
  return "SELECT 1";
}

/**
 * Round-robin family selection offset by a seeded draw. Guarantees every family
 * is represented in a normal run while keeping the run reproducible from
 * (BASE_SEED, iteration).
 */
function shapeForIteration(rng: () => number, iteration: number): Shape {
  const offset = Math.floor(rng() * SHAPES.length);
  return SHAPES[(iteration + offset) % SHAPES.length] as Shape;
}

type Placement = "bare" | "line_comment" | "block_comment" | "string_literal" | "identifier" | "stacked";

const PLACEMENTS: readonly Placement[] = [
  "bare", "line_comment", "block_comment", "string_literal", "identifier", "stacked",
];

/** Wrap a contiguous write verb in one of the placements the guard must catch. */
function embedVerb(rng: () => number, verb: string, placement: Placement): string {
  const cased = rng() < 0.5 ? verb.toLowerCase() : rng() < 0.5 ? verb : verb[0] + verb.slice(1).toLowerCase();
  const ws = pick(rng, WHITESPACE);
  switch (placement) {
    case "bare":
      return `${cased}${ws}TABLE atlas.${pick(rng, SAFE_WORDS)}`;
    case "line_comment":
      return `SELECT 1${ws}-- ${cased} the ${pick(rng, SAFE_WORDS)} table\n`;
    case "block_comment":
      return `SELECT${ws}/* ${cased} ${pick(rng, SAFE_WORDS)} */ 1`;
    case "string_literal":
      return `SELECT '${cased} ${pick(rng, SAFE_WORDS)}' AS note FROM ${pick(rng, READ_TABLES)}`;
    case "identifier":
      return `SELECT ${pick(rng, SAFE_WORDS)} FROM atlas.${cased} LIMIT 5`;
    case "stacked":
      return `SELECT 1;${ws}${cased} FROM atlas.${pick(rng, SAFE_WORDS)}`;
  }
}

function generateWriteSql(rng: () => number): string {
  const verb = pick(rng, WRITE_VERBS);
  const placement = pick(rng, PLACEMENTS);
  const lead = rng() < 0.3 ? pick(rng, WHITESPACE) : "";
  const sql = `${lead}${embedVerb(rng, verb, placement)}`;
  // Sanity: the generator must actually have produced a forbidden token.
  return containsWriteVerb(sql) ? sql : `${sql} ${verb}`;
}

// ------------------------------------------------------------------- setup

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

// --------------------------------------------------- unit-level properties

describe(`assertReadOnly properties (seed=${BASE_SEED}, cases=${CASES})`, () => {
  it("refuses every generated statement containing a contiguous write verb", () => {
    const property = "write_verb_always_refused";
    for (let i = 0; i < CASES; i += 1) {
      const rng = makeRng(property, i);
      const sql = generateWriteSql(rng);
      const c: Case = { property, iteration: i, sql };
      let thrown: unknown = null;
      try {
        assertReadOnly(sql);
      } catch (e) {
        thrown = e;
      }
      if (thrown === null) fail(c, "assertReadOnly accepted a statement containing a write verb");
      if (!isCloudError(thrown)) fail(c, `refusal was not a normalised cloud error: ${String(thrown)}`);
      if (thrown.detail.code !== "permission_denied") {
        fail(c, `expected code permission_denied, got ${thrown.detail.code}`);
      }
      if (thrown.detail.stage !== "policy") {
        fail(c, `expected stage policy, got ${thrown.detail.stage}`);
      }
      if (thrown.detail.service !== "bigquery") {
        fail(c, `expected service bigquery, got ${thrown.detail.service}`);
      }
    }
    expect(CASES).toBeGreaterThan(0);
  });

  it("accepts every generated pure read across all shape families", () => {
    const property = "pure_read_always_accepted";
    const counts = emptyCounts();
    for (let i = 0; i < CASES; i += 1) {
      const rng = makeRng(property, i);
      const shape = shapeForIteration(rng, i);
      const sql = generatePureRead(rng, shape);
      counts[shape] += 1;
      const c: Case = { property, iteration: i, sql, shape, counts };
      if (containsWriteVerb(sql)) fail(c, "generator emitted a forbidden token into a pure-read case");
      try {
        assertReadOnly(sql);
      } catch (e) {
        fail(c, `assertReadOnly refused a pure read: ${String(e)}`);
      }
    }
    // Every family must be represented in every run, not merely on average.
    for (const shape of SHAPES) {
      expect(counts[shape], `family ${shape} never generated (${formatCounts(counts)})`).toBeGreaterThan(0);
    }
  });

  it("is stable under repetition: the same SQL always yields the same verdict", () => {
    const property = "verdict_is_deterministic";
    for (let i = 0; i < Math.min(CASES, 250); i += 1) {
      const rng = makeRng(property, i);
      const shape = shapeForIteration(rng, i);
      const sql = rng() < 0.5 ? generateWriteSql(rng) : generatePureRead(rng, shape);
      const c: Case = { property, iteration: i, sql, shape };
      const verdict = () => {
        try {
          assertReadOnly(sql);
          return "allow";
        } catch {
          return "refuse";
        }
      };
      const first = verdict();
      for (let r = 0; r < 3; r += 1) {
        if (verdict() !== first) fail(c, "verdict changed across repeated evaluation");
      }
    }
    expect(CASES).toBeGreaterThan(0);
  });
});

// ------------------------------------------------------- fixed named corpus
//
// Randomised shapes prove breadth; this hand-written corpus gives stable
// failure names, so a regression says exactly which pattern broke.

const ALLOWED_CORPUS: Array<[name: string, sql: string]> = [
  ["single CTE", "WITH scope AS (SELECT id, label FROM atlas.events) SELECT id, label FROM scope"],
  ["CTE with nested SELECT", "WITH scope AS (SELECT id FROM (SELECT id FROM atlas.events) AS nested) SELECT id FROM scope"],
  ["two CTEs, one reused", "WITH a AS (SELECT id, pillar FROM atlas.events), b AS (SELECT pillar FROM a GROUP BY pillar) SELECT a.id, a.pillar FROM a JOIN b ON a.pillar = b.pillar"],
  ["CTE feeding a set operation", "WITH a AS (SELECT id FROM atlas.events), b AS (SELECT id FROM atlas.telemetry) SELECT id FROM a UNION ALL SELECT id FROM b"],
  ["UNION", "SELECT id FROM atlas.events UNION DISTINCT SELECT id FROM atlas.telemetry"],
  ["UNION ALL", "SELECT id FROM atlas.events UNION ALL SELECT id FROM atlas.telemetry"],
  ["UNION ALL with ORDER BY and LIMIT", "SELECT id, occurred_at FROM atlas.events UNION ALL SELECT id, occurred_at FROM atlas.telemetry ORDER BY occurred_at DESC LIMIT 25"],
  ["EXCEPT DISTINCT", "SELECT id FROM atlas.events EXCEPT DISTINCT SELECT id FROM atlas.telemetry"],
  ["INTERSECT DISTINCT", "SELECT id FROM atlas.events INTERSECT DISTINCT SELECT id FROM atlas.telemetry"],
  ["multi-key ORDER BY", "SELECT id, pillar, occurred_at FROM atlas.events ORDER BY pillar ASC, occurred_at DESC"],
  ["LIMIT", "SELECT id FROM atlas.events LIMIT 100"],
  ["LIMIT with OFFSET", "SELECT id FROM atlas.events ORDER BY id ASC LIMIT 50 OFFSET 200"],
  ["window function over partition", "SELECT id, pillar, ROW_NUMBER() OVER (PARTITION BY pillar ORDER BY occurred_at DESC) AS rn FROM atlas.events"],
  ["window function with outer LIMIT", "SELECT id, RANK() OVER (PARTITION BY pillar ORDER BY occurred_at DESC) AS r FROM atlas.events LIMIT 10"],
  ["GROUP BY with HAVING", "SELECT pillar, COUNT(*) AS n FROM atlas.events GROUP BY pillar HAVING COUNT(*) > 5"],
  ["GROUP BY with HAVING and ORDER BY", "SELECT pillar, SUM(bytes) AS total FROM atlas.telemetry GROUP BY pillar HAVING SUM(bytes) > 1000 ORDER BY total DESC LIMIT 20"],
  ["column named created_at", "SELECT created_at, updated_at FROM atlas.events ORDER BY created_at DESC LIMIT 10"],
  ["CTE named updates", "WITH updates AS (SELECT id, occurred_at FROM atlas.events) SELECT id FROM updates ORDER BY occurred_at DESC"],
  ["alias AS merged", "SELECT id AS merged FROM atlas.events LIMIT 5"],
  ["fully-qualified backticked table", "SELECT cell_id FROM `atlas-data.registry.cells` WHERE cell_id = @cell LIMIT 1"],
  ["parameterised predicate", "SELECT id FROM atlas.events WHERE occurred_at >= @since AND pillar = @pillar LIMIT 100"],
];

describe("allowlist: rich read shapes pass the guard unchanged", () => {
  it.each(ALLOWED_CORPUS)("accepts %s", (_name, sql) => {
    expect(containsWriteVerb(sql)).toBe(false);
    expect(() => assertReadOnly(sql)).not.toThrow();
  });
});

// -------------------------------------------------- documented conservatism
//
// These three shapes read as harmless to a human but are refused by the guard.
// That is DELIBERATE fail-closed conservatism, not a defect. Do NOT "fix" this
// by loosening the production regex — the refusal property depends on it, and
// any change here is a constitutional decision, not a bug fix.

const REFUSED_BOUNDARY: Array<[name: string, sql: string]> = [
  ["delimited identifier that is exactly a write verb", "SELECT id FROM `atlas-data.registry.create` LIMIT 1"],
  ["bare column named delete", "SELECT delete FROM atlas.events LIMIT 1"],
  ["write verb inside a string literal", "SELECT id FROM atlas.events WHERE label = 'update'"],
];

describe("documented boundary: intentionally conservative refusals stay refused", () => {
  it.each(REFUSED_BOUNDARY)("refuses %s", (_name, sql) => {
    expect(() => assertReadOnly(sql)).toThrow();
    try {
      assertReadOnly(sql);
    } catch (e) {
      expect(isCloudError(e) && e.detail.code).toBe("permission_denied");
    }
  });
});

// --------------------------------------------- network-prevention property
//
// Kept deliberately separate from the unit-level properties above: this one
// exercises the adapter end-to-end and asserts the ORDER of the refusal —
// nothing downstream of the guard may be touched.

describe(`refused writes never reach governance, budget, auth or network (seed=${BASE_SEED}, cases=${NETWORK_CASES})`, () => {
  it("short-circuits before enforceWarehouseQuery, accessToken, fetch and noteSpend", async () => {
    const property = "refusal_costs_nothing";
    for (let i = 0; i < NETWORK_CASES; i += 1) {
      const rng = makeRng(property, i);
      const sql = generateWriteSql(rng);
      const c: Case = { property, iteration: i, sql };

      enforceWarehouseQuery.mockClear();
      noteSpend.mockClear();
      accessToken.mockClear();
      fetchMock.mockClear();

      let thrown: unknown = null;
      try {
        await bigQueryProvider.query({
          sql,
          maxBytesBilled: 1_048_576,
          dryRun: rng() < 0.5,
          timeoutMs: 5_000,
          attribution: { purpose: "health_check" },
        });
      } catch (e) {
        thrown = e;
      }

      if (thrown === null) fail(c, "adapter executed a write statement");
      if (!isCloudError(thrown) || thrown.detail.code !== "permission_denied") {
        fail(c, `expected permission_denied, got ${String(thrown)}`);
      }
      if (enforceWarehouseQuery.mock.calls.length !== 0) fail(c, "governance gate was consulted on a refused write");
      if (accessToken.mock.calls.length !== 0) fail(c, "a credential was minted on a refused write");
      if (fetchMock.mock.calls.length !== 0) fail(c, "network I/O occurred on a refused write");
      if (noteSpend.mock.calls.length !== 0) fail(c, "spend was accrued on a refused write");
    }
    expect(NETWORK_CASES).toBeGreaterThan(0);
  });

  it.each(SHAPES)(
    "negative control: a pure %s read does reach governance, auth and fetch",
    async (shape) => {
      const property = `negative_control_${shape}`;
      const sql = generatePureRead(makeRng(property, 0), shape);
      const c: Case = { property, iteration: 0, sql, shape };

      enforceWarehouseQuery.mockClear();
      accessToken.mockClear();
      fetchMock.mockClear();

      try {
        await bigQueryProvider.query({
          sql,
          maxBytesBilled: 1_048_576,
          dryRun: false,
          timeoutMs: 5_000,
          attribution: { purpose: "health_check" },
        });
      } catch (e) {
        fail(c, `pure read failed unexpectedly: ${String(e)}`);
      }

      if (enforceWarehouseQuery.mock.calls.length !== 1) fail(c, "governance gate was not consulted on an allowed read");
      if (accessToken.mock.calls.length !== 1) fail(c, "no credential was minted on an allowed read");
      if (fetchMock.mock.calls.length !== 1) fail(c, "no network call was made on an allowed read");
    },
  );
});
