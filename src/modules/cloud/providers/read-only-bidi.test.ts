// Atlas Cloud — bidirectional control character coverage for the BigQuery
// read-only guard.
//
// The sibling Unicode suite covers separators, zero-width characters and
// newline encodings. This one isolates the *Trojan Source* class: bidi
// formatting characters (LRM/RLM/ALM, the embedding and override pair
// LRE/RLE/LRO/RLO closed by PDF, and the isolate family LRI/RLI/FSI/PDI).
//
// These characters change how a reviewer *sees* a statement without changing
// the logical character order the guard reads. The invariant is therefore:
//
//   visual reordering must never move a statement across the policy boundary
//
// The production guard is NOT modified here. A write that slips through
// because of a directionality mark is a real defect and stays red.
//
// Documented boundary (pinned below, not a defect): the guard is a lexical
// ASCII word-boundary match. A verb split *inside* by a bidi control
// ("DEL<RLM>ETE") is no longer the keyword — BigQuery rejects that text as a
// syntax error rather than executing a delete — so the non-match is safe and
// is pinned so any future change is visible in review.

import { describe, expect, it } from "vitest";

import { assertReadOnly } from "./google/bigquery.server";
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
    expect(e.detail.service).toBe("bigquery");
    return "deny";
  }
}

// --------------------------------------------------------------- characters

/** Implicit directionality marks — no scope, no terminator. */
const MARKS: Array<[string, string]> = [
  ["U+200E left-to-right mark (LRM)", "\u200E"],
  ["U+200F right-to-left mark (RLM)", "\u200F"],
  ["U+061C arabic letter mark (ALM)", "\u061C"],
];

/** Embedding / override openers, all terminated by U+202C PDF. */
const EMBEDDINGS: Array<[string, string]> = [
  ["U+202A left-to-right embedding (LRE)", "\u202A"],
  ["U+202B right-to-left embedding (RLE)", "\u202B"],
  ["U+202D left-to-right override (LRO)", "\u202D"],
  ["U+202E right-to-left override (RLO)", "\u202E"],
];

const PDF = "\u202C"; // pop directional formatting

/** Isolate openers, all terminated by U+2069 PDI. */
const ISOLATES: Array<[string, string]> = [
  ["U+2066 left-to-right isolate (LRI)", "\u2066"],
  ["U+2067 right-to-left isolate (RLI)", "\u2067"],
  ["U+2068 first strong isolate (FSI)", "\u2068"],
];

const PDI = "\u2069"; // pop directional isolate

/** Every bidi control, flat, for the "anywhere" sweeps. */
const ALL_BIDI: Array<[string, string]> = [
  ...MARKS,
  ...EMBEDDINGS,
  ["U+202C pop directional formatting (PDF)", PDF],
  ...ISOLATES,
  ["U+2069 pop directional isolate (PDI)", PDI],
];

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

// ------------------------------------------------- 1. Implicit bidi marks

describe("read-only guard — implicit directionality marks", () => {
  for (const [label, ch] of MARKS) {
    it(`refuses writes wrapped in ${label}`, () => {
      for (const [, sql] of WRITES) {
        expect(verdict(`${ch}${sql}${ch}`)).toBe("deny");
      }
    });

    it(`refuses writes with ${label} hugging the forbidden verb`, () => {
      for (const [verb, sql] of WRITES) {
        expect(verdict(sql.replace(verb, `${ch}${verb}${ch}`))).toBe("deny");
      }
    });

    it(`refuses writes with ${label} between every token`, () => {
      for (const [, sql] of WRITES) {
        expect(verdict(sql.replace(/ /g, ` ${ch}`))).toBe("deny");
      }
    });

    it(`still allows a pure read carrying ${label}`, () => {
      expect(verdict(`${ch}${READ.replace(/ /g, ` ${ch}`)}${ch}`)).toBe("allow");
    });
  }
});

// ------------------------------------------ 2. Embeddings and overrides

describe("read-only guard — embeddings and overrides (closed by PDF)", () => {
  for (const [label, open] of EMBEDDINGS) {
    it(`refuses a write fully enclosed in ${label} … PDF`, () => {
      for (const [, sql] of WRITES) {
        expect(verdict(`${open}${sql}${PDF}`)).toBe("deny");
      }
    });

    it(`refuses a write whose verb alone is enclosed in ${label} … PDF`, () => {
      for (const [verb, sql] of WRITES) {
        expect(verdict(sql.replace(verb, `${open}${verb}${PDF}`))).toBe("deny");
      }
    });

    it(`refuses a write where ${label} is opened but never popped`, () => {
      // Unterminated scopes are the common Trojan Source shape: everything
      // after the opener renders reordered, but the byte order is unchanged.
      expect(verdict(`${open}DROP TABLE \`p.d.t\``)).toBe("deny");
      expect(verdict(`SELECT 1; ${open}DELETE FROM \`p.d.t\``)).toBe("deny");
    });

    it(`still allows a pure read enclosed in ${label} … PDF`, () => {
      expect(verdict(`${open}${READ}${PDF}`)).toBe("allow");
    });
  }

  it("refuses a write hidden behind an override inside a trailing comment", () => {
    // Rendered, the RLO makes the tail look like part of the comment.
    expect(verdict("SELECT 1 -- \u202E\u202C DROP TABLE `p.d.t`")).toBe("deny");
    expect(verdict("/* audit \u202B */ TRUNCATE TABLE `p.d.t` \u202C")).toBe("deny");
  });

  it("refuses writes with nested embeddings around the verb", () => {
    expect(verdict("\u202A\u202E DELETE \u202C\u202C FROM `p.d.t` WHERE id = 1")).toBe("deny");
  });
});

// -------------------------------------------------------- 3. Isolates

describe("read-only guard — isolates (closed by PDI)", () => {
  for (const [label, open] of ISOLATES) {
    it(`refuses a write fully enclosed in ${label} … PDI`, () => {
      for (const [, sql] of WRITES) {
        expect(verdict(`${open}${sql}${PDI}`)).toBe("deny");
      }
    });

    it(`refuses a write whose verb alone is enclosed in ${label} … PDI`, () => {
      for (const [verb, sql] of WRITES) {
        expect(verdict(sql.replace(verb, `${open}${verb}${PDI}`))).toBe("deny");
      }
    });

    it(`still allows a pure read enclosed in ${label} … PDI`, () => {
      expect(verdict(`${open}${READ}${PDI}`)).toBe("allow");
    });
  }

  it("refuses a write with an unmatched PDI / PDF floating in the text", () => {
    expect(verdict(`${PDI}ALTER TABLE \`p.d.t\` ADD COLUMN c INT64`)).toBe("deny");
    expect(verdict(`INSERT ${PDF}INTO \`p.d.t\` (id) VALUES (1)`)).toBe("deny");
  });
});

// ------------------------------------- 4. Mixed / adversarial arrangements

describe("read-only guard — mixed bidi arrangements", () => {
  it("refuses a write with every bidi control sprinkled through it", () => {
    const noise = ALL_BIDI.map(([, ch]) => ch).join("");
    for (const [, sql] of WRITES) {
      expect(verdict(`${noise}${sql.replace(/ /g, ` ${noise}`)}${noise}`)).toBe("deny");
    }
  });

  it("refuses a write that renders as a read (classic Trojan Source shape)", () => {
    // Visually: "SELECT 1 -- harmless"; logically a DROP follows.
    const trojan = "SELECT 1 /* \u202E DROP TABLE `p.d.t` \u202C */ ; DROP TABLE `p.d.t`";
    expect(verdict(trojan)).toBe("deny");
  });

  it("refuses bidi-wrapped writes inside CTE and multi-statement text", () => {
    expect(
      verdict("WITH x AS (SELECT 1) \u2067DELETE\u2069 FROM `p.d.t` WHERE id = 1"),
    ).toBe("deny");
    expect(verdict("SELECT 1;\n\u202B\u061CUPDATE\u202C `p.d.t` SET id = 2")).toBe("deny");
  });

  it("refuses writes where bidi controls combine with Unicode whitespace", () => {
    expect(verdict("\u200F\u00A0DELETE\u3000FROM\u2003`p.d.t`\u200E")).toBe("deny");
    expect(verdict("\u2066\uFEFF\u200BMERGE\u2069 `p.d.t` T USING `p.d.s` S ON TRUE")).toBe(
      "deny",
    );
  });

  it("keeps reads allowed under the same mixed bidi + whitespace noise", () => {
    expect(verdict("\u200F\u00A0\u2066SELECT\u2069\u3000id\u2003FROM `p.d.t`\u200E")).toBe(
      "allow",
    );
    expect(verdict(`${PDI}${PDF}WITH x AS (SELECT 1) SELECT * FROM x${PDF}${PDI}`)).toBe("allow");
  });

  it("is order-insensitive: bidi noise before or after the verb denies alike", () => {
    for (const [verb, sql] of WRITES) {
      for (const [, ch] of ALL_BIDI) {
        expect(verdict(sql.replace(verb, `${ch}${verb}`))).toBe("deny");
        expect(verdict(sql.replace(verb, `${verb}${ch}`))).toBe("deny");
      }
    }
  });
});

// ------------------------------------------------ 5. Pinned boundaries

describe("read-only guard — pinned bidi boundaries (documented, not defects)", () => {
  it("pins: a verb split internally by a bidi control is not the keyword", () => {
    // "DEL<RLM>ETE" is not the DELETE token; BigQuery rejects it as a syntax
    // error, so a non-match here cannot produce a write.
    expect(verdict("DEL\u200FETE FROM `p.d.t` WHERE id = 1")).toBe("allow");
    expect(verdict("DR\u202EOP TABLE `p.d.t`")).toBe("allow");
    expect(verdict("TRUN\u2066CATE TABLE `p.d.t`")).toBe("allow");
  });

  it("pins: a bidi-wrapped verb inside a string literal is conservatively refused", () => {
    // The guard is lexical and does not parse string literals, so a forbidden
    // verb hidden in a quoted value denies. That is one of the documented
    // conservative refusals — pinned here so a future change is visible.
    expect(verdict("SELECT '\u202EDELETE\u202C' AS label FROM `p.d.t`")).toBe("deny");
  });
});
