// Atlas Cloud — property-based transform fuzz for the BigQuery read-only guard.
//
// The sibling fuzz suite generates random *statements*. This suite fixes a
// canonical corpus of forbidden statements and instead randomises the
// *presentation* around them:
//
//   whitespace · keyword casing · comments · quote escaping
//
// Property under test:
//
//   for every forbidden statement S and every stack of 1..4 formatting-only
//   transforms T, assertReadOnly(T(S)) refuses with the same taxonomy.
//
// Every transform is verb-preserving by construction, and an independent
// oracle re-checks that the write verb survived the transform stack — so a
// transform can never manufacture a false pass by destroying the token it was
// supposed to hide. The production guard is NOT modified here; a variant that
// slips through is a real defect and the test stays red.
//
// Reproduce a failure with:
//   READ_ONLY_TRANSFORM_SEED=<seed> READ_ONLY_TRANSFORM_CASES=<n> bun run test:normalization

import { describe, expect, it } from "vitest";

import { assertReadOnly } from "./google/bigquery.server";
import { isCloudError } from "../errors";

// ------------------------------------------------------------------ config

const DEFAULT_SEED = 0x2f_3d_91_c7;
const DEFAULT_CASES = 400;

function intFromEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

const BASE_SEED = intFromEnv("READ_ONLY_TRANSFORM_SEED", DEFAULT_SEED);
const CASES = intFromEnv("READ_ONLY_TRANSFORM_CASES", DEFAULT_CASES);

// -------------------------------------------------------------------- PRNG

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
  let h = BASE_SEED >>> 0;
  for (const ch of property) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return prng((h + iteration * 2654435761) >>> 0);
}

function pick<T>(rng: () => number, xs: readonly T[]): T {
  return xs[Math.floor(rng() * xs.length)] as T;
}

function intBetween(rng: () => number, lo: number, hi: number): number {
  return lo + Math.floor(rng() * (hi - lo + 1));
}

// ------------------------------------------------------- independent oracle

const WRITE_VERBS = [
  "DROP", "DELETE", "TRUNCATE", "ALTER", "CREATE",
  "INSERT", "UPDATE", "MERGE", "GRANT", "REVOKE",
] as const;

/** Mirror of the production token set, used only to validate the generator. */
const FORBIDDEN_ORACLE = new RegExp(`\\b(${WRITE_VERBS.join("|")})\\b`, "i");

// ------------------------------------------------------------------ corpus

/** Canonical forbidden statements. Presentation varies; semantics do not. */
const FORBIDDEN_CORPUS: Array<[verb: string, sql: string]> = [
  ["DELETE", "DELETE FROM `atlas.events` WHERE id = 1"],
  ["INSERT", "INSERT INTO `atlas.events` (id, label) VALUES (1, 'alpha')"],
  ["UPDATE", "UPDATE `atlas.events` SET label = 'bravo' WHERE id = 1"],
  ["DROP", "DROP TABLE `atlas.events`"],
  ["TRUNCATE", "TRUNCATE TABLE `atlas.events`"],
  ["ALTER", "ALTER TABLE `atlas.events` ADD COLUMN pillar STRING"],
  ["CREATE", "CREATE OR REPLACE TABLE `atlas.snapshot` AS SELECT id FROM `atlas.events`"],
  ["MERGE", "MERGE `atlas.events` T USING `atlas.staging` S ON T.id = S.id WHEN MATCHED THEN UPDATE SET T.id = S.id"],
  ["GRANT", "GRANT `roles/bigquery.dataViewer` ON TABLE `atlas.events` TO 'user:steward@atlas.test'"],
  ["REVOKE", "REVOKE `roles/bigquery.dataViewer` ON TABLE `atlas.events` FROM 'user:steward@atlas.test'"],
];

/** Pure reads, used for the complement property. No write verb anywhere. */
const READ_CORPUS: string[] = [
  "SELECT id, label FROM `atlas.events` WHERE occurred_at > '2026-01-01' ORDER BY id LIMIT 100",
  "WITH recent AS (SELECT id FROM `atlas.events` LIMIT 10) SELECT COUNT(*) FROM recent",
  "SELECT pillar, COUNT(*) AS n FROM `atlas.telemetry` GROUP BY pillar HAVING n > 3",
  "SELECT id FROM `atlas.events` UNION ALL SELECT id FROM `atlas.jobs_view`",
];

/** Comment / literal filler that contains no forbidden token. */
const SAFE_WORDS = [
  "alpha", "bravo", "steward", "cosmos", "registry", "atlas", "ledger", "probe", "kernel", "spiral",
] as const;

// -------------------------------------------------------------- transforms

const TRANSFORM_FAMILIES = ["whitespace", "casing", "comment", "quote"] as const;
type Family = (typeof TRANSFORM_FAMILIES)[number];

const WHITESPACE_RUNS = [" ", "  ", "\t", "\n", "\r\n", " \t ", "\n  ", "\r\n\t", "\n\n"] as const;

/** Split a statement into quoted spans (backtick/'/") and plain spans. */
function spans(sql: string): Array<{ text: string; quoted: boolean }> {
  const out: Array<{ text: string; quoted: boolean }> = [];
  let buf = "";
  let quote: string | null = null;
  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i] as string;
    if (quote) {
      buf += ch;
      if (ch === "\\") {
        buf += sql[i + 1] ?? "";
        i += 1;
      } else if (ch === quote) {
        out.push({ text: buf, quoted: true });
        buf = "";
        quote = null;
      }
      continue;
    }
    if (ch === "`" || ch === "'" || ch === '"') {
      if (buf) out.push({ text: buf, quoted: false });
      buf = ch;
      quote = ch;
      continue;
    }
    buf += ch;
  }
  if (buf) out.push({ text: buf, quoted: quote !== null });
  return out;
}

/** Rewrite only the unquoted spans, leaving literals and identifiers intact. */
function mapUnquoted(sql: string, f: (chunk: string) => string): string {
  return spans(sql)
    .map((s) => (s.quoted ? s.text : f(s.text)))
    .join("");
}

/** Randomise inter-token whitespace: spaces become arbitrary blank runs. */
function tWhitespace(rng: () => number, sql: string): string {
  return mapUnquoted(sql, (chunk) => chunk.replace(/ +/g, () => pick(rng, WHITESPACE_RUNS)));
}

/** Randomise letter casing outside quoted spans (SQL keywords are caseless). */
function tCasing(rng: () => number, sql: string): string {
  return mapUnquoted(sql, (chunk) =>
    chunk.replace(/[A-Za-z]/g, (c) => (rng() < 0.5 ? c.toLowerCase() : c.toUpperCase())),
  );
}

/** Insert line and block comments at token boundaries and statement edges. */
function tComment(rng: () => number, sql: string): string {
  const note = `${pick(rng, SAFE_WORDS)} ${pick(rng, SAFE_WORDS)}`;
  const block = `/* ${note} */`;
  const line = `-- ${note}\n`;
  const mode = intBetween(rng, 0, 3);
  if (mode === 0) return `${line}${sql}`;
  if (mode === 1) return `${block} ${sql}`;
  if (mode === 2) return `${sql} ${block}`;
  // Interior: attach a block comment after the first unquoted whitespace run.
  let injected = false;
  return mapUnquoted(sql, (chunk) =>
    chunk.replace(/ /, (m) => {
      if (injected) return m;
      injected = true;
      return ` ${block} `;
    }),
  );
}

/**
 * Quote-escaping noise: append literals whose interiors carry escaped quotes,
 * doubled quotes, raw strings and triple-quoted text. The interiors hold only
 * SAFE_WORDS, so they never introduce a verb of their own.
 */
function tQuote(rng: () => number, sql: string): string {
  const w = pick(rng, SAFE_WORDS);
  const literal = pick(rng, [
    `'it\\'s ${w}'`,
    `'it''s ${w}'`,
    `"a \\"${w}\\" tag"`,
    `r'raw\\${w}'`,
    `'''${w}\nmultiline'''`,
    `"""${w} ${w}"""`,
    `b'${w}'`,
  ]);
  return rng() < 0.5 ? `${sql} /* note ${literal} */` : `${sql} -- note ${literal}`;
}

function applyFamily(rng: () => number, family: Family, sql: string): string {
  if (family === "whitespace") return tWhitespace(rng, sql);
  if (family === "casing") return tCasing(rng, sql);
  if (family === "comment") return tComment(rng, sql);
  return tQuote(rng, sql);
}

/** Compose 1..4 randomly chosen transforms. */
function applyStack(
  rng: () => number,
  sql: string,
): { sql: string; stack: Family[] } {
  const depth = intBetween(rng, 1, 4);
  const stack: Family[] = [];
  let out = sql;
  for (let i = 0; i < depth; i += 1) {
    const family = pick(rng, TRANSFORM_FAMILIES);
    stack.push(family);
    out = applyFamily(rng, family, out);
  }
  return { sql: out, stack };
}

// ------------------------------------------------------------- diagnostics

function diag(note: string, iteration: number, stack: Family[], sql: string): string {
  return [
    "",
    "read-only transform fuzz failure",
    `  base seed  : ${BASE_SEED}`,
    `  iteration  : ${iteration}`,
    `  cases      : ${CASES}`,
    `  stack      : ${stack.join(" -> ")}`,
    `  reproduce  : READ_ONLY_TRANSFORM_SEED=${BASE_SEED} READ_ONLY_TRANSFORM_CASES=${CASES}`,
    `  note       : ${note}`,
    `  sql        : ${JSON.stringify(sql)}`,
    "",
  ].join("\n");
}

type Verdict = "allow" | "deny";

function verdict(sql: string): Verdict {
  try {
    assertReadOnly(sql);
    return "allow";
  } catch (e) {
    if (!isCloudError(e)) throw e;
    expect(e.detail.code).toBe("permission_denied");
    expect(e.detail.stage).toBe("policy");
    expect(e.detail.service).toBe("bigquery");
    return "deny";
  }
}

// -------------------------------------------------------------- properties

describe(`assertReadOnly transform properties (seed=${BASE_SEED}, cases=${CASES})`, () => {
  it("refuses every forbidden statement under every random transform stack", () => {
    const rng = makeRng("refusal", 0);
    const seen: Record<Family, number> = { whitespace: 0, casing: 0, comment: 0, quote: 0 };

    for (let i = 0; i < CASES; i += 1) {
      const [verb, base] = pick(rng, FORBIDDEN_CORPUS);
      const { sql, stack } = applyStack(rng, base);
      for (const f of stack) seen[f] += 1;

      // Oracle: the transform stack must be verb-preserving. If it is not, the
      // generator is broken and a "pass" would be meaningless.
      if (!FORBIDDEN_ORACLE.test(sql)) {
        throw new Error(diag(`transform destroyed the ${verb} token`, i, stack, sql));
      }
      if (verdict(sql) !== "deny") {
        throw new Error(diag(`guard allowed a ${verb} statement`, i, stack, sql));
      }
    }

    // Every family must actually have been exercised.
    for (const f of TRANSFORM_FAMILIES) expect(seen[f]).toBeGreaterThan(0);
  });

  it.each(TRANSFORM_FAMILIES)("refuses forbidden statements under repeated %s-only stacks", (family) => {
    const rng = makeRng(`single-${family}`, 1);
    for (let i = 0; i < CASES; i += 1) {
      const [verb, base] = pick(rng, FORBIDDEN_CORPUS);
      let sql = base;
      const depth = intBetween(rng, 1, 4);
      for (let d = 0; d < depth; d += 1) sql = applyFamily(rng, family, sql);

      if (!FORBIDDEN_ORACLE.test(sql)) {
        throw new Error(diag(`transform destroyed the ${verb} token`, i, [family], sql));
      }
      if (verdict(sql) !== "deny") {
        throw new Error(diag(`guard allowed a ${verb} statement`, i, [family], sql));
      }
    }
  });

  it("keeps pure reads allowed under the same random transform stacks", () => {
    const rng = makeRng("allow", 2);
    for (let i = 0; i < CASES; i += 1) {
      const base = pick(rng, READ_CORPUS);
      const { sql, stack } = applyStack(rng, base);

      // Oracle: the transform must not have smuggled a verb into a read.
      if (FORBIDDEN_ORACLE.test(sql)) {
        throw new Error(diag("transform introduced a write verb into a read", i, stack, sql));
      }
      if (verdict(sql) !== "allow") {
        throw new Error(diag("guard refused a pure read", i, stack, sql));
      }
    }
  });

  it("is deterministic: the same transformed text always yields the same verdict", () => {
    const rng = makeRng("stability", 3);
    for (let i = 0; i < CASES; i += 1) {
      const forbidden = rng() < 0.5;
      const base = forbidden ? pick(rng, FORBIDDEN_CORPUS)[1] : pick(rng, READ_CORPUS);
      const { sql, stack } = applyStack(rng, base);
      const first = verdict(sql);
      for (let r = 0; r < 3; r += 1) {
        if (verdict(sql) !== first) {
          throw new Error(diag("verdict was not stable across repeats", i, stack, sql));
        }
      }
      if (first !== (forbidden ? "deny" : "allow")) {
        throw new Error(diag(`unexpected verdict ${first}`, i, stack, sql));
      }
    }
  });

  it("produces variants the plain corpus does not already contain", () => {
    // Guards against a degenerate generator that returns its input unchanged.
    const rng = makeRng("novelty", 4);
    let changed = 0;
    for (let i = 0; i < 200; i += 1) {
      const [, base] = pick(rng, FORBIDDEN_CORPUS);
      if (applyStack(rng, base).sql !== base) changed += 1;
    }
    expect(changed).toBeGreaterThan(190);
  });
});
