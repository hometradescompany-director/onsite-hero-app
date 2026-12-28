import { describe, expect, it } from "vitest";
import { chimney, reconcileDelivery, sealDistribution, thankYouLedger, withheldByReason } from "..";
import {
  MESSAGE_ENVELOPE_DEVELOPMENT,
  RUN_GIFT_LICENCE,
  RUN_POSTINGS,
  RUN_RATIFICATION,
  RUN_RECEIPTS,
  RUN_RECIPIENTS,
  RUN_SEAL_OPTIONS,
  THIRD_PARTY_UPSTREAM_CANDIDATES,
} from "../runs/christmas-eve-2026";

const { sealed, eligibility } = sealDistribution(
  MESSAGE_ENVELOPE_DEVELOPMENT,
  RUN_RECIPIENTS,
  RUN_SEAL_OPTIONS,
);

function giftFor(id: string) {
  const gift = sealed?.recipientManifest.gifts.find((g) => g.recipientId === id);
  if (!gift) throw new Error(`no gift for ${id}`);
  return gift;
}

describe("Christmas Eve 2026 run", () => {
  it("seals as a proposal with inspectable acceptance", () => {
    expect(eligibility.blockers).toEqual([]);
    expect(sealed?.stage).toBe("packaged");
    expect(eligibility.reach.organs).toEqual(["evidence", "stewardship", "communications"]);
  });

  it("gives the canonical repository only the two notes it can hold", () => {
    const gift = giftFor("upstream:hometradescompany-director/atlas");
    expect(gift.state).toBe("ready");
    expect(gift.granted.map((c) => c.facet)).toEqual(["conformance-evidence", "adopter-gap-report"]);
  });

  it("holds a marker for Swarm Home Hub and installs no rule or grant", () => {
    const gift = giftFor("gateway-client:swarm-home-hub");
    expect(gift.state).toBe("deferred");
    expect(gift.granted.map((c) => c.facet)).toEqual(["receiving-boundary-marker"]);
    expect(gift.withheld).toContainEqual({ facet: "receipt-separation-rule", reason: "cannot_accept_gift_kind" });
    expect(gift.withheld).toContainEqual({ facet: "live-delivery-grants", reason: "lacks_capability" });
  });

  it("sends nothing to a system with no recorded consent", () => {
    const gift = giftFor("child.home-flow");
    expect(gift.state).toBe("not_applicable");
    expect(gift.granted).toEqual([]);
  });

  it("grants no capability to anyone and names every withholding", () => {
    if (!sealed) throw new Error("not sealed");
    expect(sealed.recipientManifest.gifts.flatMap((g) => g.granted).some((c) => c.giftKind === "capability")).toBe(false);
    const withheld = withheldByReason(sealed.recipientManifest);
    expect(Object.values(withheld).flat()).toHaveLength(sealed.recipientManifest.summary.facetsWithheld);
    expect(sealed.recipientManifest.summary.facetsWithheld).toBe(12);
  });

  it("claims no delivery: every owed recipient is outstanding", () => {
    if (!sealed) throw new Error("not sealed");
    const ledger = reconcileDelivery(sealed.recipientManifest, RUN_RECEIPTS);
    expect(RUN_RECEIPTS).toEqual([]);
    expect(ledger.outstanding).toEqual([
      "upstream:hometradescompany-director/atlas",
      "gateway-client:swarm-home-hub",
    ]);
    expect(ledger.accepted).toEqual([]);
    expect(ledger.complete).toBe(false);
  });

  it("records only eligible repository postings without manufacturing recipient receipts", () => {
    expect(RUN_POSTINGS.map((posting) => posting.recipientId)).toEqual([
      "upstream:hometradescompany-director/atlas",
      "gateway-client:swarm-home-hub",
    ]);
    expect(RUN_POSTINGS.every((posting) => posting.transportStatus === "posted")).toBe(true);
    expect(RUN_RECEIPTS).toEqual([]);
  });

  it("lets a recipient decline, and records that as its own decision", () => {
    if (!sealed) throw new Error("not sealed");
    const declined = chimney.rejectWithReason("gateway-client:swarm-home-hub", "2026-12-25T00:00:00.000Z", "not ready");
    const ledger = reconcileDelivery(sealed.recipientManifest, [declined]);
    expect(ledger.declined).toEqual(["gateway-client:swarm-home-hub"]);
    expect(ledger.accepted).toEqual([]);
  });

  it("records run-only ratification without ratifying the general doctrine", () => {
    expect(RUN_RATIFICATION.ratified).toBe(true);
    expect(RUN_RATIFICATION.scope).toBe(RUN_SEAL_OPTIONS.distributionId);
    expect(RUN_RATIFICATION.doctrineStatus).toBe("candidate");
    expect(RUN_RATIFICATION.blocksLiveDistribution).toBe(false);
  });

  it("licenses drafted gift text under Apache-2.0", () => {
    expect(RUN_GIFT_LICENCE).toBe("Apache-2.0");
  });

  it("keeps third-party candidates absent until verified", () => {
    expect(THIRD_PARTY_UPSTREAM_CANDIDATES.candidates).toEqual([]);
  });
});

describe("Christmas Eve thank-you reconciliation", () => {
  const atlas = "upstream:hometradescompany-director/atlas";
  const swarm = "gateway-client:swarm-home-hub";
  const at = "2026-12-28T00:00:00.000Z";
  const ledger = (receipts: Parameters<typeof reconcileDelivery>[1]) => {
    if (!sealed) throw new Error("not sealed");
    return thankYouLedger(sealed, reconcileDelivery(sealed.recipientManifest, receipts), at);
  };

  it("leaves the posted run packaged without recipient receipts", () => {
    expect(ledger(RUN_RECEIPTS)).toMatchObject({
      stage: "packaged",
      complete: false,
      decided: false,
      delivered: [],
      openedNotAccepted: [],
      stillOutstanding: [atlas, swarm],
    });
  });

  it("records a partial acceptance as distributed, not reconciled", () => {
    expect(ledger([{ recipientId: atlas, outcome: "accepted", at }])).toMatchObject({
      stage: "distributed",
      complete: false,
      decided: false,
    });
  });

  it("preserves undecided reports even when every recipient reported", () => {
    const result = ledger([
      { recipientId: atlas, outcome: "accepted", at },
      { recipientId: swarm, outcome: "opened_later", at },
    ]);
    expect(result).toMatchObject({
      stage: "distributed",
      complete: true,
      decided: false,
      openedNotAccepted: [swarm],
      delivered: [atlas],
    });
    expect(result.note).toMatch(/1.*undecided/);
  });

  it("counts an undecided opener when another recipient has not reported", () => {
    const result = ledger([{ recipientId: atlas, outcome: "opened_later", at }]);
    expect(result.note).toMatch(/1 of 2/);
    expect(result.note).toMatch(/1.*undecided/);
  });

  it("reconciles only terminal decisions without implying acceptance by all", () => {
    expect(
      ledger([
        { recipientId: atlas, outcome: "accepted", at },
        { recipientId: swarm, outcome: "declined", at },
      ]),
    ).toMatchObject({
      stage: "reconciled",
      complete: true,
      decided: true,
      delivered: [atlas],
      declined: [swarm],
    });
  });
});
