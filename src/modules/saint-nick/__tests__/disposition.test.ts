import { describe, expect, it } from "vitest";
import {
  acceptanceProvenanceBlockers,
  assessEligibility,
  byActivation,
  byDisposition,
  planDistribution,
  recipientStandings,
  type ChimneyState,
  type DeliveryReceipt,
  type Development,
  type Recipient,
} from "..";

const acceptance = {
  decidedBy: "Jarrod Cobb",
  decidedAt: "2026-09-01T00:00:00.000Z",
  basis: "Human ratifying decision actor.",
  provenanceRef: "dev.disposition-fixture#acceptance",
};

const development: Development = {
  id: "dev.disposition-fixture",
  title: "Provenance envelope amendment",
  origin: "Accepted after continuity review",
  acceptedAt: "2026-09-01T00:00:00.000Z",
  stage: "accepted",
  acceptance,
  consequences: [
    {
      facet: "provenance-envelope",
      giftKind: "schema",
      requiresCapability: "registry.schema.apply",
      payload: "envelope columns",
      organ: "operations",
      speed: "operational",
      continuityDimensions: ["provenance"],
    },
    {
      facet: "reading-note",
      giftKind: "notification",
      requiresCapability: "notice.receive",
      payload: "how to read the envelope",
      organ: "communication",
      speed: "slow",
    },
  ],
};

const recipients: Recipient[] = [
  { id: "r.accepter", name: "Accepter", kind: "registry", capabilities: ["registry.schema.apply", "notice.receive"], accepts: ["schema", "notification"], state: "awake" },
  { id: "r.deferrer", name: "Deferrer", kind: "registry", capabilities: ["notice.receive"], accepts: ["notification"], state: "awake" },
  { id: "r.rejecter", name: "Rejecter", kind: "registry", capabilities: ["notice.receive"], accepts: ["notification"], state: "awake" },
  { id: "r.silent", name: "Silent", kind: "registry", capabilities: ["notice.receive"], accepts: ["notification"], state: "awake" },
];

const manifest = planDistribution(development, recipients);

describe("acceptance provenance gates eligibility", () => {
  it("admits an accepted development that carries an acceptance decision", () => {
    expect(acceptanceProvenanceBlockers(development)).toEqual([]);
    expect(assessEligibility(development).eligible).toBe(true);
  });

  it("fails closed when stage is accepted but no acceptance decision exists", () => {
    const { acceptance: _drop, ...bare } = development;
    const verdict = assessEligibility(bare as Development);
    expect(verdict.eligible).toBe(false);
    expect(verdict.blockers.join(" ")).toMatch(/no acceptance decision/i);
  });

  it("fails closed on an incomplete acceptance decision", () => {
    const partial: Development = {
      ...development,
      acceptance: { ...acceptance, provenanceRef: "  " },
    };
    expect(acceptanceProvenanceBlockers(partial)[0]).toMatch(/provenanceRef/);
    expect(assessEligibility(partial).eligible).toBe(false);
  });
});

describe("disposition is separate from delivery and from activation", () => {
  const receipts: DeliveryReceipt[] = [
    { recipientId: "r.accepter", outcome: "accepted", at: "2026-09-02T00:00:00.000Z" },
    { recipientId: "r.deferrer", outcome: "opened_later", at: "2026-09-02T00:00:00.000Z" },
    { recipientId: "r.rejecter", outcome: "declined", at: "2026-09-02T00:00:00.000Z", note: "conflicts with a local rule" },
  ];

  it("reports all five dispositions without inventing a decision", () => {
    const s = recipientStandings(manifest, receipts);
    const d = byDisposition(s);
    expect(d.accepted).toContain("r.accepter");
    expect(d.deferred).toContain("r.deferrer");
    expect(d.rejected_with_reason).toContain("r.rejecter");
    expect(d.outstanding).toContain("r.silent");
    expect(s.find((x) => x.recipientId === "r.rejecter")!.rejectionReason).toBe(
      "conflicts with a local rule",
    );
  });

  it("never infers activation from acceptance", () => {
    const s = recipientStandings(manifest, receipts);
    const accepter = s.find((x) => x.recipientId === "r.accepter")!;
    expect(accepter.disposition).toBe("accepted");
    expect(accepter.activation).toBe("pending");
    expect(accepter.activationBasis).toMatch(/never inferred/i);
  });

  it("reads activation only from the recipient's own chimney report", () => {
    const chimneys: ChimneyState[] = [
      {
        distributionId: "d1",
        recipientId: "r.accepter",
        localVersion: "1",
        hasGift: true,
        giftState: "ready",
        grantedFacets: ["provenance-envelope"],
        withheldFacets: [],
        valid: true,
        problems: [],
        activated: true,
        reportedAt: "2026-09-03T00:00:00.000Z",
      },
    ];
    const s = recipientStandings(manifest, receipts, chimneys);
    expect(byActivation(s).activated).toEqual(["r.accepter"]);
    expect(s.find((x) => x.recipientId === "r.deferrer")!.activation).toBe("pending");
  });

  it("keeps delivery state visible alongside the decision", () => {
    const s = recipientStandings(manifest, receipts);
    for (const standing of s) {
      expect(standing.delivery).toBeTruthy();
      expect(standing.dispositionBasis.length).toBeGreaterThan(10);
    }
  });
});
