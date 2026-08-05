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
// Determinism: fixed committed seed + deterministic PRNG. Override locally with
//   READ_ONLY_FUZZ_SEED=123 READ_ONLY_FUZZ_CASES=50000 bunx vitest run ...
// Every failure prints seed, iteration, property and the generated SQL.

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

// ---------------------------------------------------------------- reporting

interface Case {
  property: string;
  iteration: number;
  sql: string;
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

const READ_COLUMNS = ["id", "label", "occurred_at", "pillar", "cell_id", "payload", "COUNT(*)", "SUM(bytes)"];
const READ_TABLES = ["atlas.events", "atlas.jobs_view", "`atlas-data.registry.cells`", "atlas.telemetry"];
const READ_TAILS = [
  "",
  " LIMIT 100",
  " ORDER BY occurred_at DESC LIMIT 10",
  " GROUP BY pillar",
  " WHERE occurred_at >= @since",
  " WHERE id = ? AND pillar = @pillar LIMIT 50",
];
const SAFE_WORDS = ["alpha", "bravo", "steward", "cosmos", "registry", "atlas", "ledger", "probe", "kernel"];

const WHITESPACE = [" ", "\n", "\t", "\r\n", "  \n  ", "\n\n"];

/** A pure read with no forbidden token anywhere, verified by the oracle. */
function generatePureRead(rng: () => number): string {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const cols = Array.from({ length: intBetween(rng, 1, 3) }, () => pick(rng, READ_COLUMNS)).join(", ");
    const ws = pick(rng, WHITESPACE);
    const comment = rng() < 0.4 ? `${pick(rng, ["-- ", "# "])}${pick(rng, SAFE_WORDS)} ${pick(rng, SAFE_WORDS)}\n` : "";
    const literal = rng() < 0.4 ? ` AND label = '${pick(rng, SAFE_WORDS)}_${pick(rng, SAFE_WORDS)}'` : "";
    const sql = `${comment}SELECT${ws}${cols}${ws}FROM ${pick(rng, READ_TABLES)}${pick(rng, READ_TAILS)}${literal}`;
    // Independent oracle check: accidental concatenation must never be counted
    // as a legitimate pure-read case. Discard and regenerate instead.
    if (!containsWriteVerb(sql)) return sql;
  }
  // Deterministic fallback that cannot contain a verb.
  return "SELECT 1";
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

  it("accepts every generated pure read (oracle-validated, no accidental verbs)", () => {
    const property = "pure_read_always_accepted";
    for (let i = 0; i < CASES; i += 1) {
      const rng = makeRng(property, i);
      const sql = generatePureRead(rng);
      const c: Case = { property, iteration: i, sql };
      if (containsWriteVerb(sql)) fail(c, "generator emitted a forbidden token into a pure-read case");
      try {
        assertReadOnly(sql);
      } catch (e) {
        fail(c, `assertReadOnly refused a pure read: ${String(e)}`);
      }
    }
    expect(CASES).toBeGreaterThan(0);
  });

  it("is stable under repetition: the same SQL always yields the same verdict", () => {
    const property = "verdict_is_deterministic";
    for (let i = 0; i < Math.min(CASES, 250); i += 1) {
      const rng = makeRng(property, i);
      const sql = rng() < 0.5 ? generateWriteSql(rng) : generatePureRead(rng);
      const c: Case = { property, iteration: i, sql };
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

  it("negative control: a pure read does reach governance, auth and fetch", async () => {
    const property = "negative_control";
    const sql = generatePureRead(makeRng(property, 0));
    const c: Case = { property, iteration: 0, sql };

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
  });
});
