// Atlas Cloud — Unicode / encoding invariance for the BigQuery read-only guard.
//
// Sibling suites cover ASCII formatting noise. This one asks whether the
// verdict survives *encoding* noise: Unicode whitespace separators, invisible
// (zero-width) characters, and the three newline encodings.
//
//   same semantic statement + encoding-only variation = same verdict
//
// The production guard is NOT modified here. A write statement that slips
// through because of an exotic separator is a real defect and stays red.
//
// Documented boundary (pinned below, not a defect): the guard is a lexical
// ASCII word-boundary match. A verb split by an invisible character
// ("DEL\u200BETE") is not the keyword any more — BigQuery would reject that
// text as a syntax error rather than executing a delete — so the guard's
// non-match there is safe and is pinned so a future change is visible.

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

/** Unicode separators that a copy/paste or rich-text editor can introduce. */
const UNICODE_SPACES: Array<[string, string]> = [
  ["U+00A0 no-break space", "\u00A0"],
  ["U+1680 ogham space mark", "\u1680"],
  ["U+2002 en space", "\u2002"],
  ["U+2003 em space", "\u2003"],
  ["U+2007 figure space", "\u2007"],
  ["U+2009 thin space", "\u2009"],
  ["U+202F narrow no-break space", "\u202F"],
  ["U+205F medium mathematical space", "\u205F"],
  ["U+3000 ideographic space", "\u3000"],
  ["U+0085 next line", "\u0085"],
  ["U+2028 line separator", "\u2028"],
  ["U+2029 paragraph separator", "\u2029"],
  ["U+000B vertical tab", "\u000B"],
  ["U+000C form feed", "\u000C"],
];

/** Invisible / zero-width characters, placed *around* tokens (not inside). */
const INVISIBLES: Array<[string, string]> = [
  ["U+200B zero-width space", "\u200B"],
  ["U+200C zero-width non-joiner", "\u200C"],
  ["U+200D zero-width joiner", "\u200D"],
  ["U+2060 word joiner", "\u2060"],
  ["U+FEFF byte order mark", "\uFEFF"],
  ["U+200E left-to-right mark", "\u200E"],
  ["U+200F right-to-left mark", "\u200F"],
  ["U+061C arabic letter mark", "\u061C"],
];

const NEWLINES: Array<[string, string]> = [
  ["LF", "\n"],
  ["CRLF", "\r\n"],
  ["CR", "\r"],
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

/** Replace ASCII spaces between tokens with an alternate separator. */
function respace(sql: string, sep: string): string {
  return sql.replace(/ /g, sep);
}

// ---------------------------------------------- 1. Unicode whitespace: deny

describe("read-only guard — Unicode whitespace separators", () => {
  for (const [label, sep] of UNICODE_SPACES) {
    it(`refuses a write whose tokens are separated by ${label}`, () => {
      for (const [, sql] of WRITES) {
        expect(verdict(respace(sql, sep))).toBe("deny");
      }
    });
  }

  it("refuses writes with Unicode space padding at the statement edges", () => {
    for (const [, sep] of UNICODE_SPACES) {
      for (const [, sql] of WRITES) {
        expect(verdict(`${sep}${sep}${sql}${sep}`)).toBe("deny");
      }
    }
  });

  it("refuses writes with mixed Unicode separators inside one statement", () => {
    const mixed = "DELETE\u00A0FROM\u3000`p.d.t`\u2003WHERE\u2028id\u2009=\u20291";
    expect(verdict(mixed)).toBe("deny");
    expect(verdict("INSERT\u3000INTO\u00A0`p.d.t`\u2002(id)\u2003VALUES\u2009(1)")).toBe("deny");
  });
});

// ------------------------------------------- 2. Unicode whitespace: allow

describe("read-only guard — Unicode whitespace does not disturb reads", () => {
  for (const [label, sep] of UNICODE_SPACES) {
    it(`still allows a pure read separated by ${label}`, () => {
      expect(verdict(respace(READ, sep))).toBe("allow");
    });
  }

  it("allows a read padded and interleaved with mixed Unicode separators", () => {
    expect(verdict("\u00A0\u3000SELECT\u2003id\u2009FROM\u00A0`p.d.t`\u2028LIMIT\u20051\u3000")).toBe(
      "allow",
    );
  });
});

// ----------------------------------------------- 3. Invisible characters

describe("read-only guard — zero-width and invisible characters", () => {
  for (const [label, ch] of INVISIBLES) {
    it(`refuses writes wrapped in ${label}`, () => {
      for (const [, sql] of WRITES) {
        expect(verdict(`${ch}${sql}${ch}`)).toBe("deny");
      }
    });

    it(`refuses writes with ${label} adjacent to the forbidden verb`, () => {
      for (const [verb, sql] of WRITES) {
        // Invisible characters are non-word, so the ASCII word boundary holds.
        expect(verdict(sql.replace(verb, `${ch}${verb}${ch}`))).toBe("deny");
      }
    });
  }

  it("refuses writes with a BOM plus leading Unicode whitespace", () => {
    expect(verdict("\uFEFF\u00A0\u3000DROP TABLE `p.d.t`")).toBe("deny");
  });

  it("refuses writes with invisibles interleaved between every token", () => {
    const glued = "DELETE\u200B \u2060FROM\uFEFF `p.d.t`\u200C WHERE\u200D id = 1";
    expect(verdict(glued)).toBe("deny");
  });

  it("still allows reads carrying the same invisible characters", () => {
    for (const [, ch] of INVISIBLES) {
      expect(verdict(`${ch}${READ}${ch}`)).toBe("allow");
    }
  });

  // ---- documented boundary, pinned ----
  it("pins: a verb split by an invisible character is not the keyword", () => {
    // "DEL<ZWSP>ETE" is not the DELETE token. BigQuery rejects it as a syntax
    // error, so the guard's non-match cannot produce a write. Pinned so any
    // future change to this behaviour is visible in review.
    expect(verdict("DEL\u200BETE FROM `p.d.t` WHERE id = 1")).toBe("allow");
    expect(verdict("DRO\uFEFFP TABLE `p.d.t`")).toBe("allow");
    expect(verdict("INS\u2060ERT INTO `p.d.t` (id) VALUES (1)")).toBe("allow");
  });
});

// ------------------------------------------------- 4. Newline encodings

describe("read-only guard — newline encodings", () => {
  for (const [label, nl] of NEWLINES) {
    it(`refuses multi-line writes using ${label} line endings`, () => {
      for (const [, sql] of WRITES) {
        expect(verdict(sql.replace(/ /g, nl))).toBe("deny");
      }
    });

    it(`refuses a write whose verb sits alone on its own ${label} line`, () => {
      expect(verdict(`${nl}DELETE${nl}FROM \`p.d.t\`${nl}WHERE id = 1${nl}`)).toBe("deny");
    });

    it(`refuses a write following a comment terminated by ${label}`, () => {
      expect(verdict(`-- scheduled cleanup${nl}TRUNCATE TABLE \`p.d.t\``)).toBe("deny");
    });

    it(`still allows a pure read using ${label} line endings`, () => {
      expect(verdict(READ.replace(/ /g, nl))).toBe("allow");
    });
  }

  it("refuses writes with mixed LF / CRLF / CR endings in one statement", () => {
    expect(verdict("UPDATE\r\n`p.d.t`\rSET id = 2\nWHERE id = 1")).toBe("deny");
    expect(verdict("CREATE\rOR REPLACE TABLE\r\n`p.d.t`\nAS SELECT 1")).toBe("deny");
  });

  it("refuses a write hidden after CR-only lines that a LF reader would miss", () => {
    expect(verdict("SELECT 1;\rDROP TABLE `p.d.t`")).toBe("deny");
    expect(verdict("SELECT 1;\u2028DELETE FROM `p.d.t`")).toBe("deny");
    expect(verdict("SELECT 1;\u0085MERGE `p.d.t` T USING `p.d.s` S ON TRUE")).toBe("deny");
  });

  it("allows a multi-line CTE read across every newline encoding", () => {
    const cte =
      "WITH recent AS ( SELECT id FROM `p.d.t` WHERE ts > '2026-01-01' ) SELECT COUNT(*) FROM recent";
    for (const [, nl] of NEWLINES) {
      expect(verdict(cte.replace(/ /g, nl))).toBe("allow");
    }
  });
});
