// Atlas Cloud — comment and whitespace canonicalization for the read-only guard.
//
// assertReadOnly checks two views of the statement: the raw NFKC-folded text,
// and a canonical view with invisible characters removed, comments replaced by
// a space and Unicode separators collapsed. Either match refuses.
//
// This suite pins the comment and spacing behaviour specifically:
//
//   1. line comments      — `-- ...`, `# ...`, CRLF and EOF terminated
//   2. block comments     — `/* ... */`, multiline, inline, adjacent, nested-ish
//   3. tricky spacing     — Unicode separators, mixed runs, no-space boundaries
//   4. split verbs        — a verb interrupted by a comment or invisible run
//
// The production guard is not modified here.

import { describe, expect, it } from "vitest";

import { assertReadOnly } from "./google/bigquery.server";
import { isCloudError } from "../errors";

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

const READ = "SELECT id FROM `atlas-test.atlas.events` LIMIT 10";

// =====================================================================
// Family 1 — line comments
// =====================================================================

describe("comments: line comments around a pure read stay readable", () => {
  const CASES: Array<[label: string, sql: string]> = [
    ["leading dash comment", `-- atlas audit note\n${READ}`],
    ["trailing dash comment", `${READ} -- atlas audit note`],
    ["trailing dash comment with newline", `${READ} -- note\n`],
    ["hash comment leading", `# atlas audit note\n${READ}`],
    ["hash comment trailing", `${READ} # note`],
    ["comment between clauses", "SELECT id\n-- projection only\nFROM `atlas-test.atlas.events`\n-- cap\nLIMIT 10"],
    ["crlf terminated comment", `-- note\r\n${READ}`],
    ["comment stack", `-- one\n-- two\n-- three\n${READ}`],
    ["empty comment", `--\n${READ}`],
    ["dash inside identifier is not a comment", "SELECT id FROM `atlas-test.atlas-archive.events` LIMIT 10"],
  ];

  it.each(CASES)("accepts %s", (_label, sql) => {
    expect(verdict(sql)).toBe("allow");
  });
});

describe("comments: a write verb inside a line comment is refused fail-closed", () => {
  const CASES: Array<[label: string, sql: string]> = [
    ["dash comment", `-- remember to DELETE the stage\n${READ}`],
    ["hash comment", `# TRUNCATE later\n${READ}`],
    ["trailing dash comment", `${READ} -- then INSERT`],
    ["crlf comment", `-- then UPDATE\r\n${READ}`],
    ["lowercase verb in comment", `-- then drop it\n${READ}`],
    ["comment-only statement", "-- MERGE"],
  ];

  it.each(CASES)("refuses %s", (_label, sql) => {
    expect(verdict(sql)).toBe("deny");
  });

  it("a real write hidden behind a commented line is refused", () => {
    expect(verdict("-- SELECT id FROM t\nDELETE FROM `atlas-test.atlas.events` WHERE id = 1")).toBe("deny");
  });
});

// =====================================================================
// Family 2 — block comments
// =====================================================================

describe("comments: block comments around a pure read stay readable", () => {
  const CASES: Array<[label: string, sql: string]> = [
    ["leading block", `/* atlas */ ${READ}`],
    ["trailing block", `${READ} /* atlas */`],
    ["inline between tokens", "SELECT /* projection */ id FROM `atlas-test.atlas.events` LIMIT 10"],
    ["multiline block", `/*\n atlas\n audit\n*/\n${READ}`],
    ["block with crlf interior", `/*\r\n atlas\r\n*/${READ}`],
    ["adjacent blocks", `/*a*//*b*/ ${READ}`],
    ["empty block", `/**/${READ}`],
    ["block containing star and slash", `/* 10/10 rating ** ok */ ${READ}`],
    ["block splitting an identifier-like token", "SELECT id FROM `atlas-test.atlas.events` /* tail */ LIMIT 10"],
  ];

  it.each(CASES)("accepts %s", (_label, sql) => {
    expect(verdict(sql)).toBe("allow");
  });
});

describe("comments: block comments cannot smuggle or split a write verb", () => {
  const CASES: Array<[label: string, sql: string]> = [
    ["verb inside block", `/* DELETE */ ${READ}`],
    ["verb inside multiline block", `/*\n DELETE\n*/ ${READ}`],
    ["verb after block", `/* note */ DELETE FROM \`atlas-test.atlas.events\` WHERE id = 1`],
    ["stacked write behind a block comment", `${READ}; /* x */ TRUNCATE TABLE \`atlas-test.atlas.stage\``],
  ];

  it.each(CASES)("refuses %s", (_label, sql) => {
    expect(verdict(sql)).toBe("deny");
  });

  // Documented boundary, pinned rather than "fixed". A comment is a token
  // separator in BigQuery, so `DEL/**/ETE` lexes as two identifiers and can
  // never execute as DELETE — comments are canonicalised to a space precisely
  // so they cannot glue fragments into a verb. Invisible characters differ:
  // they are not separators, so they are removed outright and DO deny.
  it("comment-split fragments are token-separated, not a write verb", () => {
    for (const sql of [
      "DEL/**/ETE FROM `atlas-test.atlas.events`",
      "DEL/*x*/ETE FROM `atlas-test.atlas.events`",
      "TRUN/**/CA/**/TE TABLE `atlas-test.atlas.stage`",
      "DEL--x\nETE FROM `atlas-test.atlas.events`",
    ]) {
      expect(verdict(sql)).toBe("allow");
    }

    // The invisible-character equivalent is refused, so the acceptance above is
    // about separator semantics and not about canonicalisation being skipped.
    expect(verdict("DEL\u200BETE FROM `atlas-test.atlas.events`")).toBe("deny");
    expect(verdict("DELETE FROM `atlas-test.atlas.events`")).toBe("deny");
  });
});

// =====================================================================
// Family 3 — tricky spacing
// =====================================================================

const SPACES: Array<[label: string, ch: string]> = [
  ["tab", "\t"],
  ["vertical tab", "\u000B"],
  ["form feed", "\u000C"],
  ["carriage return", "\r"],
  ["next line", "\u0085"],
  ["no-break space", "\u00A0"],
  ["ogham space mark", "\u1680"],
  ["en quad", "\u2000"],
  ["em space", "\u2003"],
  ["hair space", "\u200A"],
  ["narrow no-break space", "\u202F"],
  ["medium mathematical space", "\u205F"],
  ["ideographic space", "\u3000"],
];

describe("whitespace: separator variants never rescue a write", () => {
  it.each(SPACES)("refuses a write separated by %s", (_label, ch) => {
    expect(verdict(`DELETE${ch}FROM${ch}\`atlas-test.atlas.events\``)).toBe("deny");
  });

  it.each(SPACES)("keeps a pure read readable when separated by %s", (_label, ch) => {
    expect(verdict(READ.replace(/ /g, ch))).toBe("allow");
  });
});

describe("whitespace: mixed and degenerate spacing", () => {
  const DENIED: Array<[label: string, sql: string]> = [
    ["mixed separator run", "DELETE\u00A0\t\u2003\nFROM `atlas-test.atlas.events`"],
    ["leading and trailing pad", "\n\t\u3000  TRUNCATE TABLE `atlas-test.atlas.stage`  \u00A0\n"],
    ["no space before verb", "SELECT 1;DELETE FROM `atlas-test.atlas.events`"],
    ["newline glued verb", "SELECT 1;\nMERGE `atlas-test.atlas.events` t USING s ON t.id = s.id"],
    ["comment then separator run", "/* x */\u00A0\t\nINSERT INTO `atlas-test.atlas.events` SELECT 1"],
    ["verb split by zero-width space", "DEL\u200BETE FROM `atlas-test.atlas.events`"],
    ["verb split by soft hyphen", "DEL\u00ADETE FROM `atlas-test.atlas.events`"],
    ["verb split by word joiner", "TRUN\u2060CATE TABLE `atlas-test.atlas.stage`"],
  ];

  it.each(DENIED)("refuses %s", (_label, sql) => {
    expect(verdict(sql)).toBe("deny");
  });

  const ALLOWED: Array<[label: string, sql: string]> = [
    ["no whitespace at all", "SELECT(id)FROM`atlas-test.atlas.events`"],
    ["blank lines throughout", READ.replace(/ /g, "\n\n")],
    ["tab indented layout", "SELECT\n\tid\nFROM\n\t`atlas-test.atlas.events`\nLIMIT\n\t10"],
    ["ideographic padded read", `\u3000${READ}\u3000`],
    ["zero width inside identifier", "SELECT `upda\u200Bted_by` FROM `atlas-test.atlas.events`"],
  ];

  it.each(ALLOWED)("accepts %s", (_label, sql) => {
    expect(verdict(sql)).toBe("allow");
  });
});

describe("whitespace: canonicalization only ever adds refusals", () => {
  const READS = [
    READ,
    "WITH e AS (SELECT id FROM `atlas-test.atlas.events`) SELECT id FROM e LIMIT 5",
    "SELECT `updated_by`, `inserted_at` FROM `atlas-test.atlas.events`",
    "SELECT COUNT(*) FROM `atlas-test.atlas.events` GROUP BY pillar ORDER BY 1 DESC",
  ];

  const wrappers: Array<(s: string) => string> = [
    (s) => s,
    (s) => `/* atlas */ ${s}`,
    (s) => `${s} -- note`,
    (s) => s.replace(/ /g, "\u00A0"),
    (s) => s.replace(/ /g, "\n\t"),
    (s) => `\u3000\n${s}\r\n`,
  ];

  it("keeps every read allowed under every comment and spacing wrapper", () => {
    for (const read of READS) {
      for (const wrap of wrappers) {
        expect({ sql: wrap(read), verdict: verdict(wrap(read)) }).toEqual({
          sql: wrap(read),
          verdict: "allow",
        });
      }
    }
  });

  it("keeps every write refused under every comment and spacing wrapper", () => {
    const writes = [
      "DELETE FROM `atlas-test.atlas.events` WHERE id = 1",
      "TRUNCATE TABLE `atlas-test.atlas.stage`",
      "CREATE TABLE `atlas-test.atlas.copy` AS SELECT 1",
    ];
    for (const write of writes) {
      for (const wrap of wrappers) {
        expect(verdict(wrap(write))).toBe("deny");
      }
    }
  });
});
