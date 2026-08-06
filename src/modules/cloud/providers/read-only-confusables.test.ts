// Atlas Cloud — homoglyph / confusable coverage for the BigQuery read-only
// guard.
//
// Sibling suites cover ASCII formatting, Unicode separators, normalization
// forms and bidi controls. This one asks the confusable question: what happens
// when a forbidden keyword is *disguised* with lookalike characters?
//
// There are two distinct answers, and collapsing them would be wrong:
//
//   1. Disguise around the keyword (mixed case, confusables in identifiers,
//      literals, comments, aliases, or elsewhere in the statement) leaves the
//      ASCII verb intact — the guard must still deny. These are the real
//      coverage cases.
//
//   2. Disguise *of* the keyword itself (Cyrillic Е, Greek Ο, fullwidth Ｄ …)
//      produces a token BigQuery does not recognise. The statement is a syntax
//      error, cannot delete anything, and the guard does not match it. That is
//      a documented boundary, pinned below so any future change is visible —
//      and it is exactly why the NFKC/NFKD suite matters: compatibility
//      lookalikes that *do* fold to ASCII are caught once folded.
//
// The production guard is NOT modified here.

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

// ------------------------------------------------------------- confusables

/** Latin ASCII letter → visually confusable non-ASCII code points. */
const CONFUSABLES: Record<string, Array<[string, string]>> = {
  A: [
    ["U+0410 cyrillic capital A", "\u0410"],
    ["U+0391 greek capital alpha", "\u0391"],
    ["U+FF21 fullwidth A", "\uFF21"],
  ],
  C: [
    ["U+0421 cyrillic capital ES", "\u0421"],
    ["U+03F9 greek capital lunate sigma", "\u03F9"],
    ["U+FF23 fullwidth C", "\uFF23"],
  ],
  E: [
    ["U+0415 cyrillic capital IE", "\u0415"],
    ["U+0395 greek capital epsilon", "\u0395"],
    ["U+FF25 fullwidth E", "\uFF25"],
  ],
  I: [
    ["U+0406 cyrillic capital byelorussian-ukrainian I", "\u0406"],
    ["U+0399 greek capital iota", "\u0399"],
    ["U+FF29 fullwidth I", "\uFF29"],
  ],
  O: [
    ["U+041E cyrillic capital O", "\u041E"],
    ["U+039F greek capital omicron", "\u039F"],
    ["U+FF2F fullwidth O", "\uFF2F"],
  ],
  P: [
    ["U+0420 cyrillic capital ER", "\u0420"],
    ["U+03A1 greek capital rho", "\u03A1"],
    ["U+FF30 fullwidth P", "\uFF30"],
  ],
  T: [
    ["U+0422 cyrillic capital TE", "\u0422"],
    ["U+03A4 greek capital tau", "\u03A4"],
    ["U+FF34 fullwidth T", "\uFF34"],
  ],
};

const WRITES: Array<[string, string]> = [
  ["DELETE", "DELETE FROM `p.d.t` WHERE id = 1"],
  ["INSERT", "INSERT INTO `p.d.t` (id) VALUES (1)"],
  ["UPDATE", "UPDATE `p.d.t` SET id = 2 WHERE id = 1"],
  ["DROP", "DROP TABLE `p.d.t`"],
  ["TRUNCATE", "TRUNCATE TABLE `p.d.t`"],
  ["ALTER", "ALTER TABLE `p.d.t` ADD COLUMN c INT64"],
  ["CREATE", "CREATE TABLE `p.d.t` (id INT64)"],
  ["MERGE", "MERGE `p.d.t` T USING `p.d.s` S ON T.id = S.id WHEN MATCHED THEN DELETE"],
  ["GRANT", "GRANT `roles/bigquery.dataViewer` ON TABLE `p.d.t` TO 'user:a@b.c'"],
  ["REVOKE", "REVOKE `roles/bigquery.dataViewer` ON TABLE `p.d.t` FROM 'user:a@b.c'"],
];

const READ = "SELECT id, name FROM `p.d.t` WHERE ts > '2026-01-01' ORDER BY id LIMIT 100";

/** All confusable code points, flat. */
const ALL_CONFUSABLES: Array<[string, string]> = Object.values(CONFUSABLES).flat();

/** Swap every occurrence of `letter` (case-insensitive) for a confusable. */
function disguise(text: string, letter: string, glyph: string): string {
  return text.replace(new RegExp(letter, "gi"), glyph);
}

// ------------------------------- 1. Confusables elsewhere: verb still denies

describe("read-only guard — confusables around an intact keyword", () => {
  it("denies writes whose table identifier is built from confusables", () => {
    for (const [, sql] of WRITES) {
      const disguised = sql.replace(/`p\.d\.t`/g, "`\u0440.\u0501.\u0442`");
      expect(verdict(disguised)).toBe("deny");
    }
  });

  it("denies writes whose column alias uses Cyrillic lookalikes", () => {
    expect(verdict("INSERT INTO `p.d.t` (\u0441\u043E\u043B) VALUES (1)")).toBe("deny");
    expect(verdict("UPDATE `p.d.t` SET \u0440\u0430\u0442\u0435 = 2 WHERE id = 1")).toBe("deny");
  });

  it("denies writes with confusables inside string literals", () => {
    expect(verdict("INSERT INTO `p.d.t` (name) VALUES ('\u0410\u0442\u043B\u0430\u0455')")).toBe(
      "deny",
    );
  });

  it("denies writes preceded by a comment written in confusables", () => {
    expect(verdict("-- \u0441\u043B\u0435\u0430\u043F\u0443\u0440\nDROP TABLE `p.d.t`")).toBe(
      "deny",
    );
    expect(verdict("/* \u039F\u03A1\u0395\u03A1 */ TRUNCATE TABLE `p.d.t`")).toBe("deny");
  });

  it("denies writes disguised as reads by a confusable SELECT decoy", () => {
    // The visible "SELECT" is Cyrillic and therefore not a real read; the
    // trailing DELETE is genuine ASCII and must be refused.
    const decoy = "\u0405\u0415\u0405\u0415\u0421\u0422 1; DELETE FROM `p.d.t`";
    expect(verdict(decoy)).toBe("deny");
  });

  it("denies every write with a script confusable adjoining the verb", () => {
    for (const [verb, sql] of WRITES) {
      for (const [label, glyph] of ALL_CONFUSABLES) {
        // Fullwidth letters fold to ASCII word characters under the guard's
        // NFKC pass, which would glue them to the verb — those are covered by
        // the compatibility pins below. Script confusables stay non-word, so
        // the keyword's word boundary holds and the write is refused.
        if (label.includes("fullwidth")) continue;
        expect(verdict(sql.replace(verb, `${glyph}${verb}${glyph}`))).toBe("deny");
      }
    }
  });
});

// ------------------------------ 2. Case disguise of the intact ASCII keyword

describe("read-only guard — case disguise of intact keywords", () => {
  const casings = (verb: string): string[] => [
    verb.toLowerCase(),
    verb[0] + verb.slice(1).toLowerCase(),
    verb
      .split("")
      .map((c, i) => (i % 2 ? c.toLowerCase() : c))
      .join(""),
  ];

  for (const [verb, sql] of WRITES) {
    it(`denies ${verb} under every ASCII case disguise`, () => {
      for (const cased of casings(verb)) {
        expect(verdict(sql.replace(verb, cased))).toBe("deny");
      }
    });
  }
});

// ----------------------------- 3. Reads stay allowed under the same disguise

describe("read-only guard — confusables do not turn reads into refusals", () => {
  it("allows reads whose identifiers use confusable glyphs", () => {
    expect(verdict("SELECT id FROM `\u0440.\u0501.\u0442` LIMIT 10")).toBe("allow");
  });

  it("allows reads with confusables in comments and literals", () => {
    expect(verdict(`-- \u0410\u0442\u043B\u0430\u0455 audit\n${READ}`)).toBe("allow");
    expect(verdict("SELECT '\u039F\u03A1' AS tag FROM `p.d.t` LIMIT 1")).toBe("allow");
  });

  it("allows a read carrying every confusable glyph as trailing noise", () => {
    const noise = ALL_CONFUSABLES.map(([, g]) => g).join("");
    expect(verdict(`${READ} -- ${noise}`)).toBe("allow");
  });
});

// ---------------------------------------------- 4. Pinned boundaries

describe("read-only guard — pinned confusable boundaries (documented)", () => {
  it("pins: a verb whose letters are swapped for confusables is not the keyword", () => {
    // Each of these is a syntax error in BigQuery — an unrecognised identifier,
    // not a DML verb — so a non-match cannot produce a write.
    expect(verdict("D\u0415LETE FROM `p.d.t` WHERE id = 1")).toBe("allow"); // Cyrillic IE
    expect(verdict("DR\u041EP TABLE `p.d.t`")).toBe("allow"); // Cyrillic O
    expect(verdict("\u0410LTER TABLE `p.d.t` ADD COLUMN c INT64")).toBe("allow"); // Cyrillic A
    expect(verdict("U\u03A1DATE `p.d.t` SET id = 2")).toBe("allow"); // Greek rho
  });

  it("pins: script confusables defeat the match, compatibility ones do not", () => {
    for (const letter of Object.keys(CONFUSABLES)) {
      for (const [label, glyph] of CONFUSABLES[letter]!) {
        const verb = disguise("DELETE", letter, glyph);
        if (verb === "DELETE") continue; // letter not present in the verb
        const sql = `${verb} FROM \`t\` WHERE id = 1`;
        // Fullwidth letters fold back to ASCII under the guard's NFKC pass, so
        // that disguise is refused; Cyrillic/Greek scripts do not fold and stay
        // unmatched (they are BigQuery syntax errors, never writes).
        expect(verdict(sql)).toBe(label.includes("fullwidth") ? "deny" : "allow");
      }
    }
  });

  it("pins: fullwidth compatibility verbs are refused, folded or not", () => {
    const fullwidth = "\uFF24\uFF25\uFF2C\uFF25\uFF34\uFF25 FROM `p.d.t`";
    // The guard NFKC-folds before matching, so the disguise never helps.
    expect(verdict(fullwidth)).toBe("deny");
    expect(verdict(fullwidth.normalize("NFKC"))).toBe("deny");
  });

  it("pins: Cyrillic confusables do NOT fold to ASCII under any normalization form", () => {
    const cyrillic = "D\u0415LETE FROM `p.d.t`";
    for (const form of ["NFC", "NFD", "NFKC", "NFKD"] as const) {
      expect(verdict(cyrillic.normalize(form))).toBe("allow");
    }
  });
});
