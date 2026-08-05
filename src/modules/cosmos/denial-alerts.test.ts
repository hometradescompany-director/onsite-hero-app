import { describe, expect, it } from "vitest";
import type { AuditDenialEntry } from "@/lib/cosmos-audit.server";
import {
  planDenialAlert,
  rowToSubscription,
  validateDenialAlert,
  type DenialAlertSubscription,
} from "./denial-alerts";

const NOW = new Date("2026-08-05T00:00:00.000Z");
const OPERATOR = "11111111-2222-3333-4444-555555555555";

function denial(minutesAgo: number, over: Partial<AuditDenialEntry> = {}): AuditDenialEntry {
  return {
    id: `gw:${minutesAgo}`,
    label: "GET /api/public/v1/quotes",
    reason: "capability_missing",
    stage: "gateway",
    source: "gateway",
    at: new Date(NOW.getTime() - minutesAgo * 60_000).toISOString(),
    ...over,
  };
}

const base: DenialAlertSubscription = {
  id: "sub-1",
  name: "Refusals · Quotes",
  enabled: true,
  nodeId: "registry:quote",
  nodeLabel: "Quotes",
  scope: { subjects: ["quote"], prefixes: ["quote."], domains: ["operations"] },
  source: null,
  stage: null,
  thresholdCount: 2,
  windowMinutes: 15,
  subscriberUserIds: [OPERATOR],
  lastRaisedAt: null,
  lastDedupKey: null,
};

describe("validateDenialAlert", () => {
  it("accepts a well-formed draft", () => {
    expect(
      validateDenialAlert({
        name: "x",
        nodeId: "registry:quote",
        source: null,
        stage: null,
        thresholdCount: 1,
        windowMinutes: 15,
        subscriberUserIds: [OPERATOR],
      }),
    ).toEqual({});
  });

  it("requires at least one operator", () => {
    const errors = validateDenialAlert({
      name: "x",
      nodeId: "registry:quote",
      thresholdCount: 1,
      windowMinutes: 15,
      subscriberUserIds: [],
    });
    expect(errors.subscriberUserIds).toBeDefined();
  });

  it("rejects windows outside the stored bounds", () => {
    expect(
      validateDenialAlert({
        name: "x",
        nodeId: "n",
        thresholdCount: 1,
        windowMinutes: 0,
        subscriberUserIds: [OPERATOR],
      }).windowMinutes,
    ).toBeDefined();
  });
});

describe("planDenialAlert", () => {
  it("stays silent under the threshold", () => {
    expect(planDenialAlert(base, [denial(1)], { now: NOW })).toBeNull();
  });

  it("raises once the burst crosses the threshold", () => {
    const alert = planDenialAlert(base, [denial(1), denial(3)], { now: NOW });
    expect(alert?.matchedCount).toBe(2);
    expect(alert?.subscriberUserIds).toEqual([OPERATOR]);
  });

  it("ignores refusals outside the window", () => {
    expect(planDenialAlert(base, [denial(1), denial(60)], { now: NOW })).toBeNull();
  });

  it("honours the source filter", () => {
    const sub = { ...base, source: "permission" as const };
    expect(planDenialAlert(sub, [denial(1), denial(2)], { now: NOW })).toBeNull();
    const alert = planDenialAlert(
      sub,
      [denial(1, { source: "permission" }), denial(2, { source: "permission" })],
      { now: NOW },
    );
    expect(alert?.matchedCount).toBe(2);
  });

  it("honours the stage filter", () => {
    const sub = { ...base, stage: "dns" };
    expect(planDenialAlert(sub, [denial(1), denial(2)], { now: NOW })).toBeNull();
  });

  it("never raises twice for the same burst", () => {
    const first = planDenialAlert(base, [denial(1), denial(3)], { now: NOW })!;
    const again = planDenialAlert(
      { ...base, lastDedupKey: first.dedupKey },
      [denial(1), denial(3)],
      { now: NOW },
    );
    expect(again).toBeNull();
  });

  it("raises again when the burst grows", () => {
    const first = planDenialAlert(base, [denial(1), denial(3)], { now: NOW })!;
    const grown = planDenialAlert(
      { ...base, lastDedupKey: first.dedupKey },
      [denial(0), denial(1), denial(3)],
      { now: NOW },
    );
    expect(grown?.matchedCount).toBe(3);
  });

  it("stays silent when paused or unattended", () => {
    expect(planDenialAlert({ ...base, enabled: false }, [denial(1), denial(2)], { now: NOW })).toBeNull();
    expect(
      planDenialAlert({ ...base, subscriberUserIds: [] }, [denial(1), denial(2)], { now: NOW }),
    ).toBeNull();
  });
});

describe("rowToSubscription", () => {
  it("refuses a row that could not have been stored validly", () => {
    expect(
      rowToSubscription({
        id: "x",
        name: "n",
        enabled: true,
        node_id: "registry:quote",
        node_label: null,
        subjects: null,
        prefixes: null,
        domains: null,
        source: null,
        stage: null,
        threshold_count: 1,
        window_minutes: 15,
        subscriber_user_ids: [],
      }),
    ).toBeNull();
  });

  it("folds a valid row", () => {
    const sub = rowToSubscription({
      id: "x",
      name: "n",
      enabled: false,
      node_id: "registry:quote",
      node_label: "Quotes",
      subjects: ["quote"],
      prefixes: ["quote."],
      domains: ["operations"],
      source: "gateway",
      stage: "gateway",
      threshold_count: 3,
      window_minutes: 30,
      subscriber_user_ids: [OPERATOR],
    });
    expect(sub?.enabled).toBe(false);
    expect(sub?.source).toBe("gateway");
    expect(sub?.scope.subjects).toEqual(["quote"]);
  });
});
