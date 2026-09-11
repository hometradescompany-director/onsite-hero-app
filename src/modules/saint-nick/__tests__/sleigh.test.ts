import { describe, expect, it } from "vitest";
import {
  assessEligibility,
  chimney,
  promote,
  sealDistribution,
  thankYouLedger,
  windowState,
  reconcileDelivery,
  type Development,
  type Recipient,
} from "..";

const crossOrgan: Development = {
  id: "dev.material-provenance",
  title: "Every installed material must preserve provenance",
  origin: "Accepted after C17 auditability review",
  acceptedAt: "2026-08-06T00:00:00.000Z",
  stage: "accepted",
  acceptance: {
    decidedBy: "Jarrod Cobb",
    decidedAt: "2026-08-06T00:00:00.000Z",
    basis: "Human ratifying decision actor; recorded in the acceptance review named in origin.",
    provenanceRef: "dev.material-provenance#acceptance",
  },
  consequences: [
    {
      facet: "provenance-schema",
      giftKind: "schema",
      requiresCapability: "registry.schema.apply",
      payload: "material_provenance columns",
      organ: "operations",
      speed: "operational",
      continuityDimensions: ["provenance"],
    },
    {
      facet: "missing-provenance-check",
      giftKind: "decision_rule",
      requiresCapability: "audit.rule.install",
      payload: "flag materials without a recorded source",
      organ: "steward",
      speed: "slow",
      continuityDimensions: ["auditability"],
    },
    {
      facet: "historical-uncertainty-marker",
      giftKind: "migration_marker",
      requiresCapability: "archive.marker.write",
      payload: "mark pre-change records as uncertain",
      organ: "intelligence",
      speed: "archival",
    },
  ],
};

const recipients: Recipient[] = [
  {
    id: "registry.materials",
    name: "Material Registry",
    kind: "registry",
    state: "awake",
    capabilities: ["registry.schema.apply"],
    accepts: ["schema", "notification"],
  },
  {
    id: "child.home-flow",
    name: "Home Flow",
    kind: "child",
    state: "awake",
    capabilities: ["registry.schema.apply", "audit.rule.install"],
    accepts: ["schema", "decision_rule", "notification"],
  },
  {
    id: "archive.cold",
    name: "Cold Archive",
    kind: "archive",
    state: "slow_arrival",
    capabilities: ["archive.marker.write"],
    accepts: ["migration_marker"],
  },
  {
    id: "svc.quarantined",
    name: "Quarantined Service",
    kind: "service",
    state: "quarantined",
    capabilities: ["registry.schema.apply"],
    accepts: ["schema"],
  },
];

const sealOptions = {
  distributionId: "sn.2026.08.06",
  acceptanceAuthority: "Steward Council",
  doctrineBasis: ["C17 recursive auditability"],
  deliveryWindow: { opensAt: "2026-08-06T10:00:00.000Z", closesAt: "2026-08-06T14:00:00.000Z" },
  dependencyRequirements: ["version>=2.0.0"],
  activationConditions: ["local backup taken"],
  verificationRules: ["provenance present on all new material rows"],
  rollbackPackage: ["drop provenance columns; retain marker"],
};

describe("eligibility", () => {
  it("admits a development crossing organs, speeds and continuity", () => {
    const verdict = assessEligibility(crossOrgan);
    expect(verdict.eligible).toBe(true);
    expect(verdict.stage).toBe("saint_nick_eligible");
    expect(verdict.reach.organs.length).toBe(3);
    expect(verdict.reach.continuityCritical).toBe(true);
    expect(verdict.blockers).toHaveLength(0);
  });

  it("refuses anything not yet accepted, however wide its reach", () => {
    const verdict = assessEligibility({ ...crossOrgan, stage: "tested" });
    expect(verdict.eligible).toBe(false);
    expect(verdict.blockers.join(" ")).toMatch(/incubation/);
  });

  it("refuses a purely local change", () => {
    const verdict = assessEligibility({
      ...crossOrgan,
      consequences: [{ ...crossOrgan.consequences[0]!, continuityDimensions: [] }],
    });
    expect(verdict.eligible).toBe(false);
    expect(verdict.blockers.join(" ")).toMatch(/Reach is local/);
  });

  it("admits a tiny amendment that alters identity everywhere", () => {
    const verdict = assessEligibility({
      ...crossOrgan,
      consequences: [
        { ...crossOrgan.consequences[0]!, continuityDimensions: ["identity"] },
      ],
    });
    expect(verdict.eligible).toBe(true);
  });

  it("refuses to skip a promotion step", () => {
    expect(promote("tested", "accepted")).toBe("accepted");
    expect(promote("candidate", "distributed")).toBeNull();
  });
});

describe("sleigh manifest", () => {
  it("seals an eligible development with a derived exception registry", () => {
    const { sealed } = sealDistribution(crossOrgan, recipients, sealOptions);
    expect(sealed).not.toBeNull();
    expect(sealed!.stage).toBe("packaged");
    expect(sealed!.giftVariants).toEqual(["schema", "decision_rule", "migration_marker"]);
    const quarantined = sealed!.exceptionRegistry.filter((e) => e.recipientId === "svc.quarantined");
    expect(quarantined).toHaveLength(1);
    expect(quarantined[0]!.scope).toBe("recipient");
    expect(sealed!.exceptionRegistry.some((e) => e.reason === "lacks_capability")).toBe(true);
  });

  it("refuses to seal an ineligible development and says why", () => {
    const { sealed, eligibility } = sealDistribution(
      { ...crossOrgan, stage: "candidate" },
      recipients,
      sealOptions,
    );
    expect(sealed).toBeNull();
    expect(eligibility.blockers.length).toBeGreaterThan(0);
  });

  it("bounds the passage to its window", () => {
    const { sealed } = sealDistribution(crossOrgan, recipients, sealOptions);
    expect(windowState(sealed!, "2026-08-06T09:00:00.000Z")).toBe("before");
    expect(windowState(sealed!, "2026-08-06T11:00:00.000Z")).toBe("open");
    expect(windowState(sealed!, "2026-08-06T20:00:00.000Z")).toBe("closed");
  });

  it("records divergence in the thank-you ledger rather than hiding it", () => {
    const { sealed } = sealDistribution(crossOrgan, recipients, sealOptions);
    const delivery = reconcileDelivery(sealed!.recipientManifest, [
      { recipientId: "registry.materials", outcome: "accepted", at: "2026-08-06T11:00:00.000Z" },
      { recipientId: "child.home-flow", outcome: "declined", at: "2026-08-06T11:05:00.000Z" },
    ]);
    const ledger = thankYouLedger(sealed!, delivery, "2026-08-06T15:00:00.000Z");
    expect(ledger.declined).toContain("child.home-flow");
    expect(ledger.complete).toBe(false);
    expect(ledger.stage).toBe("distributed");
    expect(ledger.exceptions.length).toBeGreaterThan(0);
  });
});

describe("chimney", () => {
  const { sealed } = sealDistribution(crossOrgan, recipients, sealOptions);
  const local = {
    version: "2.1.0",
    capabilities: ["registry.schema.apply", "audit.rule.install"],
    now: "2026-08-06T11:00:00.000Z",
  };

  it("lets a child inspect only what is addressed to it", () => {
    expect(chimney.inspectManifest(sealed!, "child.home-flow")?.recipientName).toBe("Home Flow");
    expect(chimney.inspectManifest(sealed!, "unknown.system")).toBeNull();
  });

  it("validates the gift against local version and window", () => {
    expect(chimney.validateGift(sealed!, "child.home-flow", local).valid).toBe(true);
    expect(
      chimney.validateGift(sealed!, "child.home-flow", { ...local, version: "1.0.0" }).problems.join(" "),
    ).toMatch(/does not satisfy/);
    expect(
      chimney.validateGift(sealed!, "child.home-flow", { ...local, now: "2026-08-07T00:00:00.000Z" })
        .problems.join(" "),
    ).toMatch(/window has closed/);
  });

  it("requires a stated reason when declining", () => {
    expect(chimney.rejectWithReason("child.home-flow", local.now, "  ").note).toMatch(/unexplained/);
    expect(chimney.rejectWithReason("child.home-flow", local.now, "conflicts with local schema").outcome).toBe(
      "declined",
    );
  });

  it("holds activation until every condition is locally satisfied", () => {
    const held = chimney.activate(sealed!, "child.home-flow", [], local.now);
    expect(held.activated).toBe(false);
    expect(held.unmet).toEqual(["local backup taken"]);
    const done = chimney.activate(sealed!, "child.home-flow", ["local backup taken"], local.now);
    expect(done.activated).toBe(true);
    expect(done.receipt.outcome).toBe("accepted");
  });

  it("reports its own state, including what was withheld", () => {
    const state = chimney.reportState(sealed!, "child.home-flow", { ...local, activated: false });
    expect(state.grantedFacets).toEqual(["provenance-schema", "missing-provenance-check"]);
    expect(state.withheldFacets).toEqual(["historical-uncertainty-marker"]);
    expect(state.activated).toBe(false);
  });

  it("accepts and defers as first-class outcomes", () => {
    expect(chimney.accept("archive.cold", local.now).outcome).toBe("accepted");
    expect(chimney.defer("archive.cold", local.now, "cold storage wakes weekly").outcome).toBe("opened_later");
  });
});
