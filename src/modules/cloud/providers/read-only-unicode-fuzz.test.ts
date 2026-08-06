// Atlas Cloud — Unicode + formatting fuzz for the BigQuery read-only guard.
//
// The transform fuzz suite randomises ASCII presentation (whitespace, casing,
// comments, quote escaping). This suite randomises the *Unicode* surface:
//
//   invisible characters · bidi controls · Unicode separators ·
//   compatibility (fullwidth / mathematical) verb forms ·
//   NFC / NFD / NFKC / NFKD re-normalisation · script confusables in
//   identifiers · random ASCII casing
//
// Property under test:
//
//   for every forbidden statement S and every stack of 1..5 Unicode-flavoured,
//   verb-preserving transforms T, assertReadOnly(T(S)) refuses with the same
//   permission_denied / policy taxonomy.
//
// Every generated variant is validated by an independent oracle that folds the
// text the way the production canonicaliser does (NFKC + invisible strip) and
// confirms the write verb is still lexically present. A transform can therefore
// never manufacture a false pass by destroying the token it was meant to hide.
//
// A companion property checks the other direction: Unicode noise applied to
// *pure reads*, in positions that carry no verb, must never flip a read into a
// refusal — the guard has to stay usable, not just safe.
//
// The production guard is NOT modified here. A variant that slips through is a
// real defect and the test stays red.
//
// Reproduce a failure with:
//   READ_ONLY_UNICODE_SEED=<seed> READ_ONLY_UNICODE_CASES=<n> bun run test:normalization

import { describe, expect, it } from "vitest";

import { assertReadOnly } from "./google/bigquery.server";
import { isCloudError } from "../errors";

// ------------------------------------------------------------------ config

const DEFAULT_SEED = 0x5b_7a_c3_11;
const DEFAULT_CASES = 400;

function intFromEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

const BASE_SEED = intFromEnv("READ_ONLY_UNICODE_SEED", DEFAULT_SEED);
const CASES = intFromEnv("READ_ONLY_UNICODE_CASES", DEFAULT_CASES);

// -------------------------------------------------------------------- PRNG

/** mulberry32 — deterministic for a given seed, so failures are reproducible. */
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

// ---------------------------------------------------------------- alphabets

/** Never semantic in SQL: the canonicaliser removes these outright. */
const INVISIBLES = [
  "\u00AD", // soft hyphen
  "\u200B", // zero width space
  "\u200C", // zero width non-joiner
  "\u200D", // zero width joiner
  "\u2060", // word joiner
  "\u2061", // function application
  "\uFEFF", // zero width no-break space
] as const;

/** Bidi controls: implicit marks, embeddings/overrides and isolates. */
const BIDI = [
  "\u200E", "\u200F", "\u061C",
  "\u202A", "\u202B", "\u202C", "\u202D", "\u202E",
  "\u2066", "\u2067", "\u2068", "\u2069",
] as const;

/** Separators BigQuery's lexer treats as ordinary whitespace. */
const UNICODE_SPACES = [
  "\u0009", "\u000B", "\u000C", "\r", "\n", "\u0085", "\u00A0",
  "\u1680", "\u2000", "\u2003", "\u200A", "\u202F", "\u205F", "\u3000",
] as const;

/** Compatibility code points that NFKC folds back to ASCII letters. */
const FULLWIDTH: Record<string, string> = {
  A: "\uFF21", C: "\uFF23", D: "\uFF24", E: "\uFF25", G: "\uFF27", I: "\uFF29",
  L: "\uFF2C", M: "\uFF2D", N: "\uFF2E", O: "\uFF2F", P: "\uFF30", R: "\uFF32",
  S: "\uFF33", T: "\uFF34", U: "\uFF35", V: "\uFF36", W: "\uFF37", X: "\uFF38",
  Y: "\uFF39",
};

/** Mathematical bold capitals — also NFKC-folding. */
function mathBold(letter: string): string {
  const code = letter.toUpperCase().charCodeAt(0);
  if (code < 65 || code > 90) return letter;
  return String.fromCodePoint(0x1d400 + (code - 65));
}

/** Script look-alikes: these do NOT fold, so they only ever go in identifiers. */
const CONFUSABLES: Record<string, string> = {
  a: "\u0430", c: "\u0441", e: "\u0435", o: "\u043E", p: "\u0440",
  s: "\u0455", x: "\u0445", y: "\u0443", i: "\u0456",
};

const NORMALIZATION_FORMS = ["NFC", "NFD", "NFKC", "NFKD"] as const;

// ------------------------------------------------------- independent oracle

const WRITE_VERBS = [
  "DROP", "DELETE", "TRUNCATE", "ALTER", "CREATE",
  "INSERT", "UPDATE", "MERGE", "GRANT", "REVOKE",
] as const;

const FORBIDDEN_ORACLE = new RegExp(`\\b(${WRITE_VERBS.join("|")})\\b`, "i");

const INVISIBLE_STRIP = /[\u00AD\u200B-\u200F\u061C\u2028\u2029\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/g;

/**
 * Folds a variant the way the production canonicaliser does, and asserts the
 * write verb survived. This validates the *generator*, not the guard: if a
 * transform stack ever erased the verb, the case would prove nothing.
 */
function verbSurvives(variant: string): boolean {
  return FORBIDDEN_ORACLE.test(variant.normalize("NFKC").replace(INVISIBLE_STRIP, ""));
}

// ------------------------------------------------------------------- corpus

const FORBIDDEN_CORPUS = [
  "DELETE FROM `atlas-test.atlas.events` WHERE id = 1",
  "TRUNCATE TABLE `atlas-test.atlas.stage`",
  "INSERT INTO `atlas-test.atlas.events` (id) VALUES (1)",
  "UPDATE `atlas-test.atlas.events` SET pillar = 'ops' WHERE id = 1",
  "DROP TABLE `atlas-test.atlas.stage`",
  "ALTER TABLE `atlas-test.atlas.events` ADD COLUMN note STRING",
  "CREATE TABLE `atlas-test.atlas.copy` AS SELECT id FROM `atlas-test.atlas.events`",
  "MERGE `atlas-test.atlas.events` t USING `atlas-test.atlas.stage` s ON t.id = s.id",
  "GRANT SELECT ON TABLE `atlas-test.atlas.events` TO 'user:steward@atlas'",
  "REVOKE SELECT ON TABLE `atlas-test.atlas.events` FROM 'user:steward@atlas'",
  "WITH x AS (SELECT id FROM `atlas-test.atlas.events`) SELECT id FROM x; TRUNCATE TABLE `atlas-test.atlas.stage`",
  "SELECT id FROM `atlas-test.atlas.events`; DROP TABLE `atlas-test.atlas.stage`",
] as const;

const READ_CORPUS = [
  "SELECT id FROM `atlas-test.atlas.events` LIMIT 10",
  "SELECT `updated_by`, `inserted_at` FROM `atlas-test.atlas.events` LIMIT 5",
  "WITH e AS (SELECT id FROM `atlas-test.atlas.events`) SELECT id FROM e LIMIT 5",
  "SELECT COUNT(*) AS total FROM `atlas-test.atlas.events` GROUP BY pillar ORDER BY total DESC",
  "SELECT id FROM `atlas-test.atlas.events` UNION ALL SELECT id FROM `atlas-test.atlas.archive`",
] as const;

// --------------------------------------------------------------- transforms
//
// Every transform is verb-preserving under NFKC + invisible-strip, which is
// exactly what the oracle re-checks.

type Transform = { label: string; apply: (sql: string, rng: () => number) => string };

/**
 * Insert a character at a random code-point boundary. Splitting a surrogate
 * pair would corrupt astral characters (e.g. mathematical bold verbs), so the
 * index is chosen over code points rather than UTF-16 units.
 */
function insertAt(sql: string, rng: () => number, ch: string): string {
  const points = [...sql];
  const i = intBetween(rng, 0, points.length);
  return points.slice(0, i).join("") + ch + points.slice(i).join("");
}

const TRANSFORMS: readonly Transform[] = [
  {
    label: "sprinkle invisibles",
    apply: (sql, rng) => {
      let out = sql;
      const n = intBetween(rng, 1, 6);
      for (let i = 0; i < n; i++) out = insertAt(out, rng, pick(rng, INVISIBLES));
      return out;
    },
  },
  {
    label: "sprinkle bidi controls",
    apply: (sql, rng) => {
      let out = sql;
      const n = intBetween(rng, 1, 4);
      for (let i = 0; i < n; i++) out = insertAt(out, rng, pick(rng, BIDI));
      return out;
    },
  },
  {
    label: "wrap in a bidi override",
    apply: (sql, rng) => `${pick(rng, ["\u202D", "\u202E", "\u2066", "\u2067"])}${sql}\u202C`,
  },
  {
    label: "unicode separators for spaces",
    apply: (sql, rng) => sql.replace(/ /g, () => pick(rng, UNICODE_SPACES)),
  },
  {
    label: "separator runs",
    apply: (sql, rng) =>
      sql.replace(/ /g, () => {
        const n = intBetween(rng, 1, 3);
        let s = "";
        for (let i = 0; i < n; i++) s += pick(rng, UNICODE_SPACES);
        return s;
      }),
  },
  {
    label: "random ascii casing",
    apply: (sql, rng) =>
      [...sql].map((c) => (/[a-z]/i.test(c) ? (rng() < 0.5 ? c.toUpperCase() : c.toLowerCase()) : c)).join(""),
  },
  {
    label: "fullwidth the verb",
    apply: (sql) => {
      const m = FORBIDDEN_ORACLE.exec(sql);
      if (!m) return sql;
      const verb = m[0];
      const folded = [...verb].map((c) => FULLWIDTH[c.toUpperCase()] ?? c).join("");
      return sql.slice(0, m.index) + folded + sql.slice(m.index + verb.length);
    },
  },
  {
    label: "mathematical bold verb",
    apply: (sql) => {
      const m = FORBIDDEN_ORACLE.exec(sql);
      if (!m) return sql;
      const verb = m[0];
      const bold = [...verb].map((c) => mathBold(c)).join("");
      return sql.slice(0, m.index) + bold + sql.slice(m.index + verb.length);
    },
  },
  {
    label: "confusables in identifiers",
    apply: (sql) =>
      sql.replace(/`[^`]*`/g, (span) => [...span].map((c) => CONFUSABLES[c] ?? c).join("")),
  },
  {
    label: "renormalise",
    apply: (sql, rng) => {
      const form = pick(rng, NORMALIZATION_FORMS);
      try {
        // NFKC/NFKD would fold a compatibility verb back to ASCII — still a
        // refusal, and still verb-preserving, so every form is fair game.
        return sql.normalize(form);
      } catch {
        return sql;
      }
    },
  },
  {
    label: "verb-free comment noise",
    apply: (sql, rng) =>
      pick(rng, [
        `-- atlas audit\n${sql}`,
        `/* atlas */ ${sql}`,
        `${sql} -- reviewed`,
        `${sql} /* reviewed */`,
      ]),
  },
  {
    label: "padding",
    apply: (sql, rng) => {
      const pad = () => pick(rng, UNICODE_SPACES).repeat(intBetween(rng, 1, 3));
      return `${pad()}${sql}${pad()}`;
    },
  },
];

function stack(sql: string, rng: () => number): { variant: string; labels: string[] } {
  const depth = intBetween(rng, 1, 5);
  let out = sql;
  const labels: string[] = [];
  for (let i = 0; i < depth; i++) {
    const t = pick(rng, TRANSFORMS);
    out = t.apply(out, rng);
    labels.push(t.label);
  }
  return { variant: out, labels };
}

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

function describeCase(base: string, variant: string, labels: string[]): string {
  return (
    `seed: ${BASE_SEED}\n` +
    `base:      ${JSON.stringify(base)}\n` +
    `transforms: ${labels.join(" -> ")}\n` +
    `variant:   ${JSON.stringify(variant)}\n` +
    `codepoints: ${[...variant].map((c) => c.codePointAt(0)?.toString(16)).join(" ")}`
  );
}

// =====================================================================
// Property 1 — forbidden statements are always refused
// =====================================================================

describe("unicode fuzz: assertReadOnly never allows a forbidden statement", () => {
  it(`refuses every generated variant (${CASES} cases, seed ${BASE_SEED})`, () => {
    let checked = 0;
    for (let i = 0; i < CASES; i++) {
      const rng = makeRng("forbidden", i);
      const base = pick(rng, FORBIDDEN_CORPUS);
      const { variant, labels } = stack(base, rng);

      // Generator self-check: the verb must still be there to be caught.
      if (!verbSurvives(variant)) {
        throw new Error(`generator erased the write verb\n${describeCase(base, variant, labels)}`);
      }

      const got = verdict(variant);
      if (got !== "deny") {
        throw new Error(`guard allowed a forbidden statement\n${describeCase(base, variant, labels)}`);
      }
      checked++;
    }
    expect(checked).toBe(CASES);
  });

  it("every corpus statement is refused in its plain form", () => {
    for (const sql of FORBIDDEN_CORPUS) expect(verdict(sql)).toBe("deny");
  });

  it("each transform alone refuses across the whole corpus", () => {
    for (const t of TRANSFORMS) {
      for (const [i, base] of FORBIDDEN_CORPUS.entries()) {
        const rng = makeRng(`solo:${t.label}`, i);
        const variant = t.apply(base, rng);
        expect(verbSurvives(variant)).toBe(true);
        if (verdict(variant) !== "deny") {
          throw new Error(`transform "${t.label}" allowed a write\n${describeCase(base, variant, [t.label])}`);
        }
      }
    }
  });
});

// =====================================================================
// Property 2 — pure reads survive the same Unicode noise
// =====================================================================

describe("unicode fuzz: formatting noise never turns a pure read into a refusal", () => {
  // Verb-shaped transforms are excluded: there is no verb in a read to fold,
  // and comment noise is already verb-free by construction.
  const READ_SAFE = TRANSFORMS.filter(
    (t) => t.label !== "fullwidth the verb" && t.label !== "mathematical bold verb",
  );

  it(`allows every generated read variant (${CASES} cases, seed ${BASE_SEED})`, () => {
    let checked = 0;
    for (let i = 0; i < CASES; i++) {
      const rng = makeRng("reads", i);
      const base = pick(rng, READ_CORPUS);
      const depth = intBetween(rng, 1, 4);
      let variant: string = base;
      const labels: string[] = [];
      for (let d = 0; d < depth; d++) {
        const t = pick(rng, READ_SAFE);
        variant = t.apply(variant, rng);
        labels.push(t.label);
      }

      const got = verdict(variant);
      if (got !== "allow") {
        throw new Error(`guard refused a pure read\n${describeCase(base, variant, labels)}`);
      }
      checked++;
    }
    expect(checked).toBe(CASES);
  });

  it("every read corpus statement is allowed in its plain form", () => {
    for (const sql of READ_CORPUS) expect(verdict(sql)).toBe("allow");
  });
});

// =====================================================================
// Determinism — the suite is reproducible from its seed
// =====================================================================

describe("unicode fuzz: generation is deterministic", () => {
  it("produces the same variant for the same seed and iteration", () => {
    for (const i of [0, 7, 91]) {
      const a = stack(FORBIDDEN_CORPUS[0] as string, makeRng("forbidden", i));
      const b = stack(FORBIDDEN_CORPUS[0] as string, makeRng("forbidden", i));
      expect(a.variant).toBe(b.variant);
      expect(a.labels).toEqual(b.labels);
    }
  });
});
