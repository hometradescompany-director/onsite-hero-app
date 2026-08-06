// Atlas Cloud — audit trail for read-only guard refusals.
//
// A refusal must be observable after the fact. These tests pin the contract:
// every block writes exactly one audit record carrying a request id and the
// forbidden pattern that matched, the thrown CloudError carries the same
// request id, allowed reads write nothing, and no audit path can turn a
// refusal into an allow.

import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

import { assertReadOnly } from "./google/bigquery.server";
import {
  clearReadOnlyRefusalLog,
  onReadOnlyRefusal,
  recentReadOnlyRefusals,
  setReadOnlyRefusalLogging,
  type ReadOnlyRefusalRecord,
} from "./read-only-audit";
import { isCloudError } from "../errors";

function refuse(sql: string, context?: Parameters<typeof assertReadOnly>[1]) {
  try {
    assertReadOnly(sql, context);
  } catch (e) {
    if (!isCloudError(e)) throw e;
    return e;
  }
  throw new Error(`expected a refusal for ${JSON.stringify(sql)}`);
}

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  clearReadOnlyRefusalLog();
  setReadOnlyRefusalLogging(true);
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  setReadOnlyRefusalLogging(false);
  warn.mockRestore();
});

describe("read-only refusal audit — record contents", () => {
  it("logs exactly one record per blocked statement", () => {
    refuse("DELETE FROM `atlas-test.atlas.events` WHERE id = 1");
    expect(recentReadOnlyRefusals()).toHaveLength(1);
  });

  it("records the forbidden pattern that matched", () => {
    for (const [sql, verb] of [
      ["DELETE FROM `t` WHERE id = 1", "DELETE"],
      ["truncate table `t`", "TRUNCATE"],
      ["Insert Into `t` (id) VALUES (1)", "INSERT"],
      ["MERGE `t` a USING `s` b ON a.id = b.id", "MERGE"],
      ["REVOKE SELECT ON TABLE `t` FROM 'user:x'", "REVOKE"],
    ] as const) {
      clearReadOnlyRefusalLog();
      refuse(sql);
      const [record] = recentReadOnlyRefusals();
      expect(record?.matchedPattern).toBe(verb);
    }
  });

  it("preserves the original casing alongside the normalised pattern", () => {
    refuse("dRoP TABLE `t`");
    const [record] = recentReadOnlyRefusals();
    expect(record?.matchedText).toBe("dRoP");
    expect(record?.matchedPattern).toBe("DROP");
  });

  it("records the match offset and which view condemned the statement", () => {
    refuse("SELECT 1; DROP TABLE `t`");
    const [record] = recentReadOnlyRefusals();
    expect(record?.matchedIn).toBe("raw");
    expect(record?.matchIndex).toBe("SELECT 1; ".length);
  });

  it("attributes a canonicalisation-only catch to the canonical view", () => {
    // Split by a zero-width space: only the canonical view reassembles the verb.
    refuse("DEL\u200BETE FROM `t` WHERE id = 1");
    const [record] = recentReadOnlyRefusals();
    expect(record?.matchedIn).toBe("canonical");
    expect(record?.matchedPattern).toBe("DELETE");
  });

  it("carries the guard's own pattern source so the audit is self-describing", () => {
    refuse("DROP TABLE `t`");
    const [record] = recentReadOnlyRefusals();
    expect(record?.patternSource).toContain("DROP");
    expect(record?.patternSource).toContain("REVOKE");
  });

  it("stamps service, timestamp, length and a stable fingerprint", () => {
    const sql = "DROP TABLE `atlas-test.atlas.stage`";
    refuse(sql);
    refuse(sql);
    const [a, b] = recentReadOnlyRefusals();
    expect(a?.service).toBe("bigquery");
    expect(a?.sqlLength).toBe(sql.length);
    expect(Number.isNaN(Date.parse(a?.occurredAt ?? ""))).toBe(false);
    expect(a?.sqlFingerprint).toBe(b?.sqlFingerprint);
  });

  it("gives different statements different fingerprints", () => {
    refuse("DROP TABLE `a`");
    refuse("DROP TABLE `b`");
    const [a, b] = recentReadOnlyRefusals();
    expect(a?.sqlFingerprint).not.toBe(b?.sqlFingerprint);
  });
});

describe("read-only refusal audit — request id correlation", () => {
  it("mints a request id when the caller supplies none", () => {
    refuse("DROP TABLE `t`");
    const [record] = recentReadOnlyRefusals();
    expect(record?.requestId).toBeTruthy();
  });

  it("uses the caller's request id when supplied", () => {
    refuse("DROP TABLE `t`", { requestId: "req-atlas-001" });
    expect(recentReadOnlyRefusals()[0]?.requestId).toBe("req-atlas-001");
  });

  it("gives distinct attempts distinct ids", () => {
    refuse("DROP TABLE `t`");
    refuse("DROP TABLE `t`");
    const [a, b] = recentReadOnlyRefusals();
    expect(a?.requestId).not.toBe(b?.requestId);
  });

  it("puts the same request id and pattern on the thrown CloudError", () => {
    const err = refuse("DELETE FROM `t` WHERE id = 1", { requestId: "req-42" });
    expect(err.detail.code).toBe("permission_denied");
    expect(err.detail.stage).toBe("policy");
    expect(err.detail.refusal).toMatchObject({
      requestId: "req-42",
      matchedPattern: "DELETE",
      matchedIn: "raw",
    });
    expect(err.detail.refusal?.sqlFingerprint).toBe(recentReadOnlyRefusals()[0]?.sqlFingerprint);
  });

  it("carries actor attribution through to record and error", () => {
    const actor = "11111111-1111-4111-8111-111111111111";
    const err = refuse("DROP TABLE `t`", { actorUserId: actor, purpose: "console_query" });
    expect(err.detail.refusal?.actorUserId).toBe(actor);
    const [record] = recentReadOnlyRefusals();
    expect(record?.actorUserId).toBe(actor);
    expect(record?.purpose).toBe("console_query");
  });

  it("omits actor fields entirely when unattributed", () => {
    const err = refuse("DROP TABLE `t`");
    expect(err.detail.refusal?.actorUserId).toBeUndefined();
    expect(recentReadOnlyRefusals()[0]).not.toHaveProperty("purpose");
  });
});

describe("read-only refusal audit — sinks and logging", () => {
  it("writes one structured warn line naming the pattern and request id", () => {
    refuse("DROP TABLE `t`", { requestId: "req-log" });
    expect(warn).toHaveBeenCalledTimes(1);
    const [tag, payload] = warn.mock.calls[0] as [string, string];
    expect(tag).toBe("[cloud.readonly.refused]");
    const parsed = JSON.parse(payload) as Record<string, unknown>;
    expect(parsed).toMatchObject({ requestId: "req-log", matchedPattern: "DROP", service: "bigquery" });
  });

  it("never logs the raw statement text in the warn line", () => {
    refuse("DELETE FROM `atlas-test.atlas.secret_table` WHERE id = 1");
    const [, payload] = warn.mock.calls[0] as [string, string];
    expect(payload).not.toContain("secret_table");
  });

  it("redacts credentials out of the stored excerpt", () => {
    refuse("DELETE FROM `t` WHERE token = 'ya29.aVeryLongLookingAccessToken123'");
    expect(recentReadOnlyRefusals()[0]?.sqlExcerpt).not.toContain("ya29.");
  });

  it("fans out to registered sinks and stops after unsubscribe", () => {
    const seen: ReadOnlyRefusalRecord[] = [];
    const off = onReadOnlyRefusal((r) => seen.push(r));
    refuse("DROP TABLE `t`");
    off();
    refuse("DROP TABLE `t`");
    expect(seen).toHaveLength(1);
    expect(recentReadOnlyRefusals()).toHaveLength(2);
  });

  it("still refuses when a sink throws", () => {
    const off = onReadOnlyRefusal(() => {
      throw new Error("sink exploded");
    });
    try {
      const err = refuse("DROP TABLE `t`");
      expect(err.detail.code).toBe("permission_denied");
    } finally {
      off();
    }
  });

  it("bounds the ring buffer", () => {
    for (let i = 0; i < 130; i++) refuse(`DROP TABLE \`t${i}\``);
    const log = recentReadOnlyRefusals();
    expect(log).toHaveLength(100);
    expect(log[log.length - 1]?.sqlExcerpt).toContain("t129");
  });
});

describe("read-only refusal audit — allowed reads stay silent", () => {
  const READS = [
    "SELECT id FROM `atlas-test.atlas.events` LIMIT 10",
    "WITH e AS (SELECT id FROM `atlas-test.atlas.events`) SELECT id FROM e",
    "SELECT COUNT(*) FROM `atlas-test.atlas.events` GROUP BY pillar ORDER BY 1 DESC",
  ] as const;

  it("writes no record and no log line for pure reads", () => {
    for (const sql of READS) expect(() => assertReadOnly(sql)).not.toThrow();
    expect(recentReadOnlyRefusals()).toHaveLength(0);
    expect(warn).not.toHaveBeenCalled();
  });

  it("does not invoke sinks for allowed reads", () => {
    const seen: ReadOnlyRefusalRecord[] = [];
    const off = onReadOnlyRefusal((r) => seen.push(r));
    for (const sql of READS) assertReadOnly(sql);
    off();
    expect(seen).toHaveLength(0);
  });
});
