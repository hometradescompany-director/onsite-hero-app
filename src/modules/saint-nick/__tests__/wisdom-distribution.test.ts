import { describe, expect, it } from "vitest";

import { HOLON_TEMPLATES, HOLON_TEMPLATE_BY_KEY } from "@/modules/holons/taxonomy";
import { canAct, canAdvise, canConverse } from "@/modules/holons/stages";
import {
  assertNoAuthorityGranted,
  holonRecipient,
  planWisdomDistribution,
  sectorCapability,
  standingAfterDelivery,
  toDevelopment,
  WISDOM_GIFT_KIND,
  type WisdomPackage,
} from "../lib/wisdom";
import { accept, defer, rejectWithReason } from "../lib/chimney";
import { reconcileDelivery, withheldByReason } from "../lib/distribution";

function templateOf(key: string) {
  const t = HOLON_TEMPLATE_BY_KEY[key];
  if (!t) throw new Error(`missing template ${key}`);
  return t;
}

const painter = templateOf("painter-and-decorator");
const plumber = templateOf("plumber");
const bookkeeper = templateOf("bookkeeper");

const pkg: WisdomPackage = {
  id: "wp-1",
  title: "Wet-area callback pattern",
  origin: "Accepted after cross-domain review.",
  acceptedAt: "2026-08-20T00:00:00.000Z",
  stage: "accepted",
  acceptance: {
    decidedBy: "Jarrod Cobb",
    decidedAt: "2026-08-20T00:00:00.000Z",
    basis: "Human ratifying decision actor; recorded in the acceptance review named in origin.",
    provenanceRef: "wp-1#acceptance",
  },
  facets: [
    {
      facet: "site-projection",
      form: "projection",
      requiresCapability: sectorCapability("building-services"),
      body: "Callbacks cluster within 14 days of wet-area completion.",
      standing: "inference",
      sources: [{ id: "obs-1", kind: "observation", observedAt: "2026-08-01T00:00:00.000Z" }],
      uncertainties: ["Sample covers one climate zone."],
      contradictions: ["A second dataset shows no clustering."],
      organ: "operations",
      speed: "operational",
      continuityDimensions: ["provenance"],
    },
    {
      facet: "ledger-questions",
      form: "question_set",
      requiresCapability: sectorCapability("trade-business-operations"),
      body: "Which callbacks were re-invoiced and which were absorbed?",
      standing: "unresolved",
      sources: [{ id: "obs-2", kind: "observation", observedAt: "2026-08-02T00:00:00.000Z" }],
      uncertainties: ["Absorption is not consistently recorded."],
      contradictions: [],
      organ: "finance",
      speed: "slow",
    },
  ],
};

describe("wisdom distribution over Saint Nick", () => {
  it("refuses non-accepted candidate knowledge", () => {
    const { plan, refusal } = planWisdomDistribution(
      { ...pkg, stage: "candidate" },
      [holonRecipient(painter)],
    );
    expect(plan).toBeNull();
    expect(refusal).toContain("incubation");
  });

  it("routes role-specific payloads that are not identical", () => {
    const { plan } = planWisdomDistribution(pkg, [
      holonRecipient(plumber),
      holonRecipient(bookkeeper),
      holonRecipient(painter),
    ]);
    expect(plan).not.toBeNull();
    const gifts = plan!.manifest.gifts;
    const plumberGift = gifts.find((g) => g.recipientId === plumber.identityKey)!;
    const bookkeeperGift = gifts.find((g) => g.recipientId === bookkeeper.identityKey)!;
    const painterGift = gifts.find((g) => g.recipientId === painter.identityKey)!;

    expect(plumberGift.granted.map((g) => g.facet)).toEqual(["site-projection"]);
    expect(bookkeeperGift.granted.map((g) => g.facet)).toEqual(["ledger-questions"]);
    expect(plumberGift.granted[0]!.payload).not.toEqual(bookkeeperGift.granted[0]!.payload);
    // Painter sits in a different sector: nothing applies, and that is stated.
    expect(painterGift.state).toBe("not_applicable");
    expect(painterGift.withheld).toHaveLength(2);
  });

  it("preserves provenance, standing, uncertainty and contradictions through projection", () => {
    const { plan } = planWisdomDistribution(pkg, [holonRecipient(plumber)]);
    const payload = plan!.manifest.gifts[0]!.granted[0]!.payload;
    expect(payload).toContain("standing: inference");
    expect(payload).toContain("observation:obs-1");
    expect(payload).toContain("Sample covers one climate zone");
    expect(payload).toContain("A second dataset shows no clustering");
    expect(plan!.provenanceIndex["site-projection"]!.sources).toHaveLength(1);
  });

  it("records every withheld facet with a reason", () => {
    const { plan } = planWisdomDistribution(pkg, [holonRecipient(painter)]);
    const reasons = withheldByReason(plan!.manifest);
    expect(reasons.lacks_capability).toEqual([
      `${painter.identityKey}:site-projection`,
      `${painter.identityKey}:ledger-questions`,
    ]);
  });

  it("cannot grant advise / act / converse through delivery", () => {
    const { plan } = planWisdomDistribution(pkg, [holonRecipient(plumber), holonRecipient(bookkeeper)]);
    expect(assertNoAuthorityGranted(plan!.manifest.gifts)).toEqual([]);
    for (const consequence of toDevelopment(pkg).consequences) {
      expect(consequence.giftKind).toBe(WISDOM_GIFT_KIND);
    }
    expect(plan!.standingAfterDelivery).toBe("template");
    const stage = standingAfterDelivery(plumber);
    expect(canAdvise(stage)).toBe(false);
    expect(canAct(stage)).toBe(false);
    expect(canConverse(stage)).toBe(false);
  });

  it("refuses an identity skin that smuggles capability", () => {
    expect(() => holonRecipient(plumber, { extraCapabilities: ["advise:wet-areas"] })).toThrow(/authority/i);
    expect(() => holonRecipient(plumber, { extraCapabilities: ["role:site-lead"] })).not.toThrow();
  });

  it("records accepted, deferred and rejected outcomes explicitly", () => {
    const { plan } = planWisdomDistribution(pkg, [
      holonRecipient(plumber),
      holonRecipient(bookkeeper),
      holonRecipient(painter, { state: "sleeping" }),
    ]);
    const manifest = plan!.manifest;
    const ledger = reconcileDelivery(manifest, [
      accept(plumber.identityKey, "2026-08-21T00:00:00.000Z"),
    ]);
    expect(ledger.accepted).toEqual([plumber.identityKey]);
    expect(ledger.outstanding).toEqual([bookkeeper.identityKey]);
    expect(ledger.complete).toBe(false);

    const full = reconcileDelivery(manifest, [
      accept(plumber.identityKey, "2026-08-21T00:00:00.000Z"),
      rejectWithReason(bookkeeper.identityKey, "2026-08-21T00:00:00.000Z", "Ledger questions need a human reviewer first."),
      defer(painter.identityKey, "2026-08-21T00:00:00.000Z", "Sector not applicable yet."),
    ]);
    expect(full.declined).toEqual([bookkeeper.identityKey]);
    // Painter is not_applicable and owes nothing, so the ledger completes.
    expect(full.complete).toBe(true);
  });

  it("keeps all 187 identities at template standing", () => {
    expect(HOLON_TEMPLATES).toHaveLength(187);
    for (const template of HOLON_TEMPLATES) {
      expect(template.maturityState).toBe("template");
      expect(standingAfterDelivery(template)).toBe("template");
      const recipient = holonRecipient(template);
      expect(recipient.accepts).toEqual([WISDOM_GIFT_KIND]);
      expect(recipient.capabilities.some((c) => /^(advise|act|converse|delegate|authority)[:.]/i.test(c))).toBe(false);
    }
  });
});
