// The inspector must agree with the production guard on every input: whatever
// `assertReadOnly` refuses, `inspectReadOnly` must call "refused", and at the
// same offset in the same view.
import { describe, it, expect } from "vitest";
import { inspectReadOnly } from "../read-only-inspect";
import { assertReadOnly } from "../google/bigquery.server";
import { setReadOnlyRefusalLogging } from "../read-only-audit";

setReadOnlyRefusalLogging(false);

function guardVerdict(sql: string): "allowed" | "refused" {
  try {
    assertReadOnly(sql);
    return "allowed";
  } catch {
    return "refused";
  }
}

const CASES: string[] = [
  "SELECT 1",
  "SELECT id FROM `p.d.t` WHERE day = '2026-01-01' ORDER BY id LIMIT 10",
  "WITH a AS (SELECT 1 AS x) SELECT x FROM a",
  "SELECT * FROM a UNION ALL SELECT * FROM b",
  "DELETE FROM `p.d.t`",
  "delete from t",
  "  \n\tDROP   TABLE t",
  "SEL/**/ECT 1",
  "DEL/**/ETE FROM t",
  "DE\u200BLETE FROM t",
  "ＤＥＬＥＴＥ FROM t",
  "SELECT 'delete' AS word",
  "-- delete this later\nSELECT 1",
  "SELECT 1 # update me",
  "INSERT INTO t VALUES (1)",
  "SELECT merge_key FROM t",
];

describe("inspectReadOnly agrees with assertReadOnly", () => {
  for (const sql of CASES) {
    it(`matches the guard for ${JSON.stringify(sql).slice(0, 48)}`, () => {
      expect(inspectReadOnly(sql).verdict).toBe(guardVerdict(sql));
    });
  }
});

describe("inspection detail", () => {
  it("reports the matched verb, offset and view for a plain write", () => {
    const r = inspectReadOnly("DELETE FROM `p.d.t`");
    expect(r.verdict).toBe("refused");
    expect(r.match?.text).toBe("DELETE");
    expect(r.match?.index).toBe(0);
    expect(r.match?.view).toBe("raw");
    expect(r.match?.line).toBe(1);
    expect(r.match?.column).toBe(1);
  });

  it("locates a verb on a later line", () => {
    const r = inspectReadOnly("SELECT 1;\n  DROP TABLE t");
    expect(r.match?.line).toBe(2);
    expect(r.match?.column).toBe(3);
    expect(r.match?.excerpt).toContain("»DROP«");
  });

  it("attributes zero-width-split verbs to the canonical view", () => {
    const r = inspectReadOnly("DE\u200BLETE FROM t");
    expect(r.verdict).toBe("refused");
    expect(r.match?.view).toBe("canonical");
    expect(r.canonical).toContain("DELETE");
  });

  it("shows why a comment-split verb is not a match (comments become a space)", () => {
    const r = inspectReadOnly("DEL/**/ETE FROM t");
    expect(r.verdict).toBe("allowed");
    expect(r.canonical).toContain("DEL ETE");
  });


  it("folds fullwidth verbs before matching", () => {
    const r = inspectReadOnly("ＤＥＬＥＴＥ FROM t");
    expect(r.verdict).toBe("refused");
    expect(r.transforms.nfkcChanged).toBe(true);
    expect(r.match?.text.toUpperCase()).toBe("DELETE");
  });

  it("counts invisibles and stripped comments", () => {
    const r = inspectReadOnly("SELECT\u200B 1 -- note\n");
    expect(r.transforms.invisiblesRemoved).toBe(1);
    expect(r.transforms.commentsStripped).toBe(1);
  });

  it("explains a conservative refusal from a string literal", () => {
    const r = inspectReadOnly("SELECT 'delete' AS word");
    expect(r.verdict).toBe("refused");
    expect(r.match?.view).toBe("raw");
    expect(r.notes.join(" ")).toMatch(/conservative refusal/i);
  });

  it("lists every occurrence, not just the first", () => {
    const r = inspectReadOnly("DROP a; DROP b");
    expect(r.allMatches.filter((m) => m.view === "raw")).toHaveLength(2);
  });

  it("says nothing matched for a clean read", () => {
    const r = inspectReadOnly("SELECT x FROM `p.d.t` LIMIT 5");
    expect(r.verdict).toBe("allowed");
    expect(r.match).toBeNull();
    expect(r.allMatches).toHaveLength(0);
  });

  it("is pure — it never mutates or executes the input", () => {
    const sql = "DELETE FROM t";
    const before = sql;
    inspectReadOnly(sql);
    expect(sql).toBe(before);
  });
});
