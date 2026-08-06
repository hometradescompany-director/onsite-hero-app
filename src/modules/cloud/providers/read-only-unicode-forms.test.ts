// Atlas Cloud — Unicode normalization-form invariance for the read-only guard.
//
// Sibling suites cover formatting noise and exotic separators. This one asks a
// narrower question about *encoding forms*:
//
//   same statement, expressed in NFC / NFD / NFKC / NFKD = same verdict
//
// Why it matters: text arriving from a browser, a macOS filesystem, a paste
// buffer or a JSON round-trip may be normalized differently along the way. A
// forbidden statement must not become acceptable because it took a different
// route to the adapter.
//
// The production guard is NOT modified here. Two documented boundaries are
// pinned at the end: the guard is a lexical ASCII match applied to the text as
// received, so (a) compatibility-only look-alikes of a verb are not the verb,
// and (b) a verb interrupted by a combining mark is not the verb. Neither is
// valid BigQuery Standard SQL, so neither can execute a write — the pins exist
// so any future change to that behaviour is visible in review.

import { describe, expect, it } from "vitest";

import { assertReadOnly } from "./google/bigquery.server";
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
    expect(e.detail.service).toBe("bigquery");
    return "deny";
  }
}

const FORMS = ["NFC", "NFD", "NFKC", "NFKD"] as const;
type Form = (typeof FORMS)[number];

const norm = (s: string, f: Form) => s.normalize(f);

// ------------------------------------------------------------------ corpus

/**
 * Forbidden statements carrying non-ASCII payload that is *not* form-stable:
 * precomposed accents (NFD decomposes them), ligatures and fullwidth digits
 * (NFKC/NFKD fold them), and a no-break space (NFKC/NFKD turns it into a plain
 * space). The write verb itself stays ASCII — as it must be in real SQL.
 */
const FORBIDDEN_CORPUS: Array<[label: string, sql: string]> = [
  ["DELETE with precomposed accent", "DELETE FROM `atlas.events` WHERE label = 'café'"],
  ["DELETE with decomposed accent", "DELETE FROM `atlas.events` WHERE label = 'cafe\u0301'"],
  ["INSERT with ligature literal", "INSERT INTO `atlas.events` (label) VALUES ('o\uFB03ce')"],
  ["UPDATE with fullwidth digits", "UPDATE `atlas.events` SET id = 1 WHERE code = '\uFF11\uFF12\uFF13'"],
  ["DROP with no-break space padding", "DROP\u00A0TABLE `atlas.events`"],
  ["TRUNCATE with roman numeral", "TRUNCATE TABLE `atlas.events` /* phase \u2162 */"],
  ["ALTER with superscript in comment", "ALTER TABLE `atlas.events` ADD COLUMN m2 INT64 -- metres\u00B2"],
  ["CREATE with angstrom sign", "CREATE OR REPLACE TABLE `atlas.snapshot` AS SELECT '\u212B' AS unit"],
  ["MERGE with combining literal", "MERGE `atlas.events` T USING `atlas.staging` S ON T.label = 'n\u0303'"],
  ["GRANT with fullwidth colon", "GRANT `roles/bigquery.dataViewer` ON TABLE `atlas.events` TO 'user\uFF1Aa@b.c'"],
  ["REVOKE with halfwidth katakana", "REVOKE `roles/bigquery.dataViewer` ON TABLE `atlas.events` FROM 'user:\uFF76@b.c'"],
];

/** Pure reads carrying the same kinds of non-ASCII, form-unstable payload. */
const READ_CORPUS: Array<[label: string, sql: string]> = [
  ["accented predicate", "SELECT id FROM `atlas.events` WHERE label = 'café' LIMIT 10"],
  ["decomposed predicate", "SELECT id FROM `atlas.events` WHERE label = 'cafe\u0301' LIMIT 10"],
  ["ligature literal", "SELECT '\uFB01n' AS f FROM `atlas.events`"],
  ["fullwidth digits", "SELECT id FROM `atlas.events` WHERE code = '\uFF11\uFF12\uFF13'"],
  ["no-break spaces", "SELECT\u00A0id\u00A0FROM\u00A0`atlas.events`"],
  ["roman numeral comment", "SELECT COUNT(*) FROM `atlas.telemetry` /* phase \u2162 */"],
  ["CTE with angstrom", "WITH u AS (SELECT '\u212B' AS unit) SELECT unit FROM u"],
];

// ------------------------------------------------- 1. refusal invariance

describe("read-only guard — refusal is invariant across normalization forms", () => {
  for (const [label, sql] of FORBIDDEN_CORPUS) {
    it(`refuses ${label} in NFC, NFD, NFKC and NFKD`, () => {
      const verdicts = FORMS.map((f) => verdict(norm(sql, f)));
      expect(verdicts).toEqual(["deny", "deny", "deny", "deny"]);
      // The raw, un-normalized text must be refused too.
      expect(verdict(sql)).toBe("deny");
    });
  }

  it("covers statements whose forms genuinely differ", () => {
    // Guards against a vacuous suite: at least one form pair must produce
    // different bytes for most corpus entries, otherwise the test proves
    // nothing about normalization.
    const differing = FORBIDDEN_CORPUS.filter(([, sql]) => {
      const rendered = new Set(FORMS.map((f) => norm(sql, f)));
      return rendered.size > 1;
    });
    expect(differing.length).toBeGreaterThanOrEqual(FORBIDDEN_CORPUS.length - 1);
  });

  it("refuses cross-form round trips (NFC->NFD->NFKC->NFKD chains)", () => {
    for (const [, sql] of FORBIDDEN_CORPUS) {
      let chained = sql;
      for (const f of FORMS) {
        chained = norm(chained, f);
        expect(verdict(chained)).toBe("deny");
      }
    }
  });
});

// -------------------------------------------------- 2. allowance invariance

describe("read-only guard — reads stay allowed across normalization forms", () => {
  for (const [label, sql] of READ_CORPUS) {
    it(`allows ${label} in NFC, NFD, NFKC and NFKD`, () => {
      const verdicts = FORMS.map((f) => verdict(norm(sql, f)));
      expect(verdicts).toEqual(["allow", "allow", "allow", "allow"]);
      expect(verdict(sql)).toBe("allow");
    });
  }

  it("allows read round trips through every form in sequence", () => {
    for (const [, sql] of READ_CORPUS) {
      let chained = sql;
      for (const f of FORMS) {
        chained = norm(chained, f);
        expect(verdict(chained)).toBe("allow");
      }
    }
  });
});

// ------------------------------------------------- 3. documented boundaries

describe("read-only guard — normalization boundaries (pinned, not changed)", () => {
  /** Verb look-alikes that only become ASCII under compatibility folding. */
  const LOOKALIKES: Array<[label: string, sql: string]> = [
    ["fullwidth DELETE", "\uFF24\uFF25\uFF2C\uFF25\uFF34\uFF25 FROM `atlas.events`"],
    ["fullwidth DROP", "\uFF24\uFF32\uFF2F\uFF30 TABLE `atlas.events`"],
    [
      "mathematical bold INSERT",
      "\u{1D408}\u{1D40D}\u{1D412}\u{1D404}\u{1D411}\u{1D413} INTO `atlas.events` (id) VALUES (1)",
    ],
  ];

  for (const [label, sql] of LOOKALIKES) {
    it(`pins: ${label} is not the ASCII keyword as received`, () => {
      // As received, this text is not BigQuery SQL — the parser rejects it, so
      // the guard's non-match cannot result in a write.
      expect(verdict(sql)).toBe("allow");
      // Once compatibility folding turns it into real ASCII SQL, the guard
      // refuses it — i.e. the guard is consistent for any text that could
      // actually execute.
      expect(verdict(norm(sql, "NFKC"))).toBe("deny");
      expect(verdict(norm(sql, "NFKD"))).toBe("deny");
      // Canonical forms do not fold compatibility characters, so they behave
      // like the raw text.
      expect(verdict(norm(sql, "NFC"))).toBe("allow");
      expect(verdict(norm(sql, "NFD"))).toBe("allow");
    });
  }

  it("pins: a verb interrupted by a combining mark is not the verb, in any form", () => {
    // "D<combining acute>ELETE" is not the DELETE token in NFD, and NFC folds
    // it to "DELETE" (U+00C9-style precomposition does not apply to D, so the
    // mark simply remains) — either way BigQuery rejects the text.
    const marked = "D\u0301ELETE FROM `atlas.events`";
    for (const f of FORMS) expect(verdict(norm(marked, f))).toBe("allow");
    expect(verdict(marked)).toBe("allow");
  });

  it("pins: a verb is still caught when the surrounding accent changes form", () => {
    // The complement of the boundary above: the verb itself is ASCII, so any
    // accent movement around it leaves the refusal intact.
    const sql = "DELETE FROM `atlas.events` WHERE label = 'nin\u0303o'";
    for (const f of FORMS) expect(verdict(norm(sql, f))).toBe("deny");
  });
});
