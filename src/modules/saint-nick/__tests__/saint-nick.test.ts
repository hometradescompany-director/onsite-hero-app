import { describe, expect, it } from "vitest";
import {
  planDistribution,
  reconcileDelivery,
  withheldByReason,
  type Development,
  type Recipient,
} from "..";

const development: Development = {
  id: "dev.provenance-required",
  title: "Provenance required on every observation",
  origin: "Ratified after C17 auditability review",
  acceptedAt: "2026-08-06T00:00:00.000Z",
  stage: "accepted",
  acceptance: {
    decidedBy: "Jarrod Cobb",
    decidedAt: "2026-08-06T00:00:00.000Z",
    basis: "Human ratifying decision actor; recorded in the acceptance review named in origin.",
    provenanceRef: "dev.provenance-required#acceptance",
  },
  consequences: [
    {
      facet: "provenance-column",
      giftKind: "schema",
      requiresCapability: "registry.schema.apply",
      payload: "Add source + observed_at to the observation contract.",
    },
    {
      facet: "unsourced-rejection",
      giftKind: "decision_rule",
      requiresCapability: "planning.rule.apply",
      payload: "Reject unsourced observations from live decisions.",
    },
    {
      facet: "change-announcement",
      giftKind: "notification",
      requiresCapability: "receive.notification",
      payload: "Provenance is now mandatory.",
    },
  ],
};

const registry: Recipient = {
  id: "registry.observations",
  name: "Observations Registry",
  kind: "registry",
  state: "awake",
  capabilities: ["registry.schema.apply", "receive.notification"],
  accepts: ["schema", "notification", "migration_marker"],
};

const planner: Recipient = {
  id: "organ.planning",
  name: "Planning Organ",
  kind: "organ",
  state: "awake",
  capabilities: ["planning.rule.apply", "receive.notification"],
  accepts: ["decision_rule", "notification"],
};

describe("Saint Nick — planDistribution", () => {
  it("gives each recipient only what it is permitted and capable of accepting", () => {
    const manifest = planDistribution(development, [registry, planner]);
    const forRegistry = manifest.gifts[0]!;
    const forPlanner = manifest.gifts[1]!;

    expect(forRegistry.granted.map((c) => c.facet)).toEqual([
      "provenance-column",
      "change-announcement",
    ]);
    expect(forPlanner.granted.map((c) => c.facet)).toEqual([
      "unsourced-rejection",
      "change-announcement",
    ]);
    expect(forRegistry.state).toBe("ready");
  });

  it("states a reason for every withheld facet — never silent", () => {
    const manifest = planDistribution(development, [registry, planner]);
    for (const gift of manifest.gifts) {
      const total = gift.granted.length + gift.withheld.length;
      expect(total).toBe(development.consequences.length);
      for (const w of gift.withheld) expect(w.reason).toBeTruthy();
    }
    expect(withheldByReason(manifest).lacks_capability).toContain(
      "registry.observations:unsourced-rejection",
    );
  });

  it("defers opening for sleeping and migrating systems", () => {
    const sleeping: Recipient = { ...registry, id: "r.sleep", name: "Sleeping", state: "sleeping" };
    const migrating: Recipient = { ...registry, id: "r.mig", name: "Migrating", state: "migrating" };
    const manifest = planDistribution(development, [sleeping, migrating]);
    expect(manifest.gifts.map((g) => g.state)).toEqual(["deferred", "deferred"]);
    expect(manifest.summary.deferred).toBe(2);
  });

  it("sends a slow arrival system a marker rather than the payload", () => {
    const slow: Recipient = { ...registry, id: "r.slow", name: "Slow", state: "slow_arrival" };
    const manifest = planDistribution(development, [slow]);
    expect(manifest.gifts[0]!.state).toBe("marker_only");
  });

  it("excludes quarantined recipients entirely and withholds every facet", () => {
    const quarantined: Recipient = { ...registry, id: "r.q", name: "Quarantined", state: "quarantined" };
    const manifest = planDistribution(development, [quarantined]);
    const gift = manifest.gifts[0]!;
    expect(gift.state).toBe("excluded");
    expect(gift.granted).toHaveLength(0);
    expect(gift.withheld.every((w) => w.reason === "recipient_quarantined")).toBe(true);
  });

  it("honours an explicit unsafe exclusion list even when capability exists", () => {
    const unsafe: Recipient = { ...registry, id: "r.u", name: "Unsafe", unsafeFacets: ["provenance-column"] };
    const manifest = planDistribution(development, [unsafe]);
    expect(withheldByReason(manifest).unsafe_for_recipient).toContain("r.u:provenance-column");
  });

  it("reports not_applicable rather than forcing an irrelevant gift", () => {
    const bystander: Recipient = {
      id: "r.b", name: "Bystander", kind: "module", state: "awake", capabilities: [], accepts: [],
    };
    const manifest = planDistribution(development, [bystander]);
    expect(manifest.gifts[0]!.state).toBe("not_applicable");
    expect(manifest.summary.notApplicable).toBe(1);
  });

  it("never invents a recipient or mutates the development", () => {
    const snapshot = JSON.stringify(development);
    const manifest = planDistribution(development, [registry, planner]);
    expect(manifest.summary.recipients).toBe(2);
    expect(JSON.stringify(development)).toBe(snapshot);
  });
});

describe("Saint Nick — reconcileDelivery", () => {
  const manifest = planDistribution(development, [
    registry,
    planner,
    { ...registry, id: "r.q", name: "Quarantined", state: "quarantined" },
  ]);

  it("treats declining as a first-class outcome, not a failure", () => {
    const ledger = reconcileDelivery(manifest, [
      { recipientId: "registry.observations", outcome: "accepted", at: "2026-08-06T01:00:00.000Z" },
      { recipientId: "organ.planning", outcome: "declined", at: "2026-08-06T01:05:00.000Z" },
    ]);
    expect(ledger.accepted).toEqual(["registry.observations"]);
    expect(ledger.declined).toEqual(["organ.planning"]);
    expect(ledger.failed).toEqual([]);
    expect(ledger.complete).toBe(true);
  });

  it("owes nothing from excluded recipients", () => {
    const ledger = reconcileDelivery(manifest, []);
    expect(ledger.outstanding).toEqual(["registry.observations", "organ.planning"]);
    expect(ledger.complete).toBe(false);
  });

  it("keeps a deferred opening out of acceptance until the recipient decides", () => {
    const ledger = reconcileDelivery(manifest, [
      { recipientId: "registry.observations", outcome: "opened_later", at: "2026-08-07T00:00:00.000Z" },
      { recipientId: "organ.planning", outcome: "failed", at: "2026-08-07T00:00:00.000Z" },
    ]);
    expect(ledger.accepted).toEqual([]);
    expect(ledger.openedNotAccepted).toEqual(["registry.observations"]);
    expect(ledger.failed).toEqual(["organ.planning"]);
    // Every recipient reported, so the round is complete — but not decided.
    expect(ledger.complete).toBe(true);
    expect(ledger.decided).toBe(false);
  });
});
