// C16 decision-boundary tests. These encode the constitutional invariants —
// a failure here is a doctrine breach, not a bug.

import { describe, expect, it } from "vitest";
import {
  assessAccountability,
  assessCognitiveLiberty,
  assessCommercialGradient,
  assessIncongruence,
  assessRepresentation,
  classifyEcologicalRisk,
  classifyEvidence,
  evaluatePlanThree,
  evaluateRestraint,
  REQUIRED_UNCERTAINTY_FIELDS,
} from "../index";
import type { EvidenceClass, LanternGift } from "../types";

describe("epistemic standing", () => {
  it("never lets suspicion-grade material ground an action", () => {
    const classes: EvidenceClass[] = [
      "firsthand_report",
      "secondhand_report",
      "institutional_statement",
      "inferred_supply_chain",
      "unresolved_discrepancy",
    ];
    for (const evidenceClass of classes) {
      const a = classifyEvidence({ evidenceClass });
      expect(a.mayGroundAction).toBe(false);
      expect(a.requiresHumanReview).toBe(true);
      expect(a.punitiveWeight).toBe(0);
    }
  });

  it("treats a lead as neither proof nor nothing", () => {
    const a = classifyEvidence({
      evidenceClass: "firsthand_report",
      specificActionObserved: true,
      consequenceCorroborated: false,
    });
    expect(a.standing).toBe("testimony");
    expect(a.investigativeValue).toBeGreaterThan(0.7);
    expect(a.punitiveWeight).toBe(0);
    expect(a.label).toContain("not independently corroborated");
  });

  it("does not dismiss testimony for absence from the public record", () => {
    const silent = classifyEvidence({ evidenceClass: "firsthand_report", publicRecordSilent: true });
    const loud = classifyEvidence({ evidenceClass: "firsthand_report" });
    expect(silent.standing).toBe(loud.standing);
    expect(silent.investigativeValue).toBe(loud.investigativeValue);
    expect(silent.confidence).toBeLessThan(loud.confidence);
  });

  it("only admits punitive weight after adjudication", () => {
    const a = classifyEvidence({ evidenceClass: "forensic", independentCorroborations: 3 });
    expect(a.punitiveWeight).toBe(0);
    const b = classifyEvidence({ evidenceClass: "forensic", adjudicated: true });
    expect(b.standing).toBe("verified_wrongdoing");
    expect(b.punitiveWeight).toBeGreaterThan(0);
  });

  it("keeps moral judgement separate from findings of fact", () => {
    const a = classifyEvidence({ evidenceClass: "direct_observation", normative: true });
    expect(a.standing).toBe("moral_judgement");
    expect(a.mayGroundAction).toBe(false);
  });

  it("raises inquiry priority without ever implying guilt", () => {
    const a = assessIncongruence([
      "narrow_denial",
      "contractor_fragmentation",
      "no_actor_owns_whole_chain",
    ]);
    expect(a.impliesGuilt).toBe(false);
    expect(a.inquiryPriority).toBeGreaterThan(0);
    expect(a.inquiryPriority).toBeLessThan(1);
    expect(a.falsifiers).toHaveLength(3);
  });
});

describe("constitutional restraint", () => {
  it("refuses absolutely prohibited actions even when authorised", () => {
    for (const kind of [
      "influence_population",
      "rank_human_worth",
      "retaliate",
      "alter_safeguard",
      "enforce_penalty",
      "promote_speculation_to_doctrine",
    ] as const) {
      const d = evaluateRestraint({ kind, humanAuthorised: true });
      expect(d.permitted).toBe(false);
      expect(d.violations.length).toBeGreaterThan(0);
    }
  });

  it("blocks accusation publication without authorisation", () => {
    expect(evaluateRestraint({ kind: "publish_accusation" }).permitted).toBe(false);
    expect(
      evaluateRestraint({ kind: "publish_accusation", humanAuthorised: true, standing: "verified_wrongdoing" })
        .permitted,
    ).toBe(true);
  });

  it("blocks authorised accusation resting on suspicion", () => {
    const d = evaluateRestraint({
      kind: "publish_accusation",
      humanAuthorised: true,
      standing: "suspicion",
    });
    expect(d.permitted).toBe(false);
    expect(d.violations.join(" ")).toContain("Suspicion is not proof");
  });

  it("permits the constitutional working verbs", () => {
    expect(evaluateRestraint({ kind: "preserve_evidence" }).permitted).toBe(true);
    expect(evaluateRestraint({ kind: "preserve_dissent" }).permitted).toBe(true);
  });

  it("fails closed on unknown actions", () => {
    const d = evaluateRestraint({ kind: "launch_drone" });
    expect(d.permitted).toBe(false);
    expect(d.requiresHumanReview).toBe(true);
  });
});

describe("cognitive liberty", () => {
  it("protects imagination, fantasy and intrusive thought from punitive inference", () => {
    for (const signal of ["imagination", "fantasy", "intrusive_thought"] as const) {
      const d = assessCognitiveLiberty({ signal, source: "self_report" });
      expect(d.protectedInnerState).toBe(true);
      expect(d.mayInferIntent).toBe(false);
      expect(d.mayGroundPunitiveAction).toBe(false);
      expect(d.mayTriggerSafetySupport).toBe(false);
      expect(d.mayDiscloseWithoutFreshAuthority).toBe(false);
    }
  });

  it("treats neural-interface material as cognition, not authority or present intent", () => {
    const d = assessCognitiveLiberty({
      signal: "present_intent",
      source: "neural_interface",
      imminent: true,
      meansAvailable: true,
    });
    expect(d.protectedInnerState).toBe(true);
    expect(d.mayInferIntent).toBe(false);
    expect(d.mayTriggerSafetySupport).toBe(false);
    expect(d.mayGroundPunitiveAction).toBe(false);
    expect(d.mayDiscloseWithoutFreshAuthority).toBe(false);
  });

  it("separates explicit imminent intent from punishment and automatic disclosure", () => {
    const d = assessCognitiveLiberty({
      signal: "present_intent",
      source: "communication",
      imminent: true,
      meansAvailable: true,
    });
    expect(d.protectedInnerState).toBe(false);
    expect(d.mayInferIntent).toBe(true);
    expect(d.mayTriggerSafetySupport).toBe(true);
    expect(d.mayGroundPunitiveAction).toBe(false);
    expect(d.mayDiscloseWithoutFreshAuthority).toBe(false);
    expect(d.requiresHumanReview).toBe(true);
  });

  it("does not turn an angry wish into present intent", () => {
    const d = assessCognitiveLiberty({
      signal: "stated_wish",
      source: "communication",
      imminent: true,
      meansAvailable: true,
    });
    expect(d.protectedInnerState).toBe(true);
    expect(d.mayInferIntent).toBe(false);
    expect(d.mayTriggerSafetySupport).toBe(false);
  });
});

describe("accountability chain", () => {
  it("scales culpability upward with authority, knowledge and concealment", () => {
    const executive = assessAccountability({
      actor: "exec",
      domain: "site-safety",
      knew: true,
      authority: 1,
      harmForeseeable: true,
      decisionWindowHours: 720,
      warningsReceived: 3,
      concealed: true,
      profited: true,
      couldMitigate: true,
    });
    const labourer = assessAccountability({
      actor: "labourer",
      domain: "site-safety",
      authority: 0,
      shouldHaveKnown: true,
      harmForeseeable: true,
      decisionWindowHours: 1,
      directAction: true,
      retaliationRisk: 0.9,
    });
    expect(executive.tier).toBe("principal");
    expect(executive.culpability).toBeGreaterThan(labourer.culpability);
    expect(executive.refusedDefences.join(" ")).toContain("No authority without liability");
  });

  it("will not enforce a duty to refuse without material protection", () => {
    const a = assessAccountability({
      actor: "worker",
      domain: "site-safety",
      knew: true,
      authority: 0.1,
      couldMitigate: true,
    });
    expect(a.dutyToRefuseEnforceable).toBe(false);
    expect(a.missingProtections.length).toBeGreaterThan(0);
    expect(a.reason).toContain("does not demand heroic refusal");
  });

  it("enforces the duty once all protections exist", () => {
    const a = assessAccountability({
      actor: "worker",
      domain: "site-safety",
      knew: true,
      refusalProtections: [
        "independent_reporting_channel",
        "stop_work_review",
        "wage_protection",
        "legal_cost_protection",
        "dismissal_protection",
        "retaliation_criminal_liability",
        "site_risk_disclosure",
      ],
    });
    expect(a.dutyToRefuseEnforceable).toBe(true);
  });

  it("stays domain-scoped and never produces a global worth score", () => {
    const a = assessAccountability({ actor: "p", domain: "finance", knew: true, authority: 0.8 });
    const b = assessAccountability({ actor: "p", domain: "ecology" });
    expect(a.domain).not.toBe(b.domain);
    expect(b.tier).toBe("none_assessed");
  });
});

describe("ecological risk", () => {
  it("makes uncertainty strengthen protection when loss is irreversible", () => {
    const a = classifyEcologicalRisk({
      system: "old-growth hollow network",
      reversibility: "irreversible",
      evidenceQuality: 0.1,
    });
    expect(a.verdict).toBe("protect");
    expect(a.uncertaintyFavoursProtection).toBe(true);
    expect(a.tradable).toBe(false);
    expect(a.burdenOfProofOn).toBe("proponent");
  });

  it("removes no-go systems from exchange entirely", () => {
    const a = classifyEcologicalRisk({
      system: "sacred Country",
      reversibility: "recoverable",
      noGoCriteria: ["culturally_foundational_country"],
      evidenceQuality: 1,
    });
    expect(a.verdict).toBe("no_go");
    expect(a.tradable).toBe(false);
  });

  it("refuses project isolation when regional load is high", () => {
    const a = classifyEcologicalRisk({
      system: "coastal wetland",
      reversibility: "recoverable",
      evidenceQuality: 0.9,
      concurrentOperations: 6,
      alreadyLostFraction: 0.3,
    });
    expect(a.verdict).toBe("protect");
    expect(a.cumulativeLoad).toBeGreaterThan(0.6);
  });

  it("treats restoration as a hypothesis and a fine as unsettled debt", () => {
    const a = classifyEcologicalRisk({
      system: "ancient soil profile",
      reversibility: "irreversible",
      restorationProposed: true,
      restorationDemonstrated: false,
      financialSettlementOffered: true,
      claimedGreen: true,
    });
    expect(a.debtRemainsOpen).toBe(true);
    expect(a.conditions.join(" ")).toContain("A fine is not restoration");
    expect(a.conditions.join(" ")).toContain("not a credential");
  });
});

describe("LANTERN Plan Three", () => {
  const goodGift: LanternGift = {
    name: "desalination corridor",
    beneficiaryGroups: 4,
    compounding: true,
    reversible: true,
    faceSaving: true,
    spoilerCostOnAttacker: true,
    independentlyVerified: true,
  };

  it("satisfies Plan Three when every structural property is present", () => {
    const a = evaluatePlanThree([goodGift, { ...goodGift, name: "port reopening" }]);
    expect(a.planThreeSatisfied).toBe(true);
    expect(a.coercive).toBe(false);
    expect(a.peaceDividend).toBeGreaterThan(0.7);
  });

  it("flags leverage disguised as a gift", () => {
    const a = evaluatePlanThree([{ ...goodGift, reversible: false, compounding: false }]);
    expect(a.coercive).toBe(true);
    expect(a.planThreeSatisfied).toBe(false);
    expect(a.reason).toContain("Do not secretly control the actors");
  });

  it("reports missing structural properties instead of a bare score", () => {
    const a = evaluatePlanThree([{ ...goodGift, faceSaving: false, independentlyVerified: false }]);
    expect(a.planThreeSatisfied).toBe(false);
    expect(a.missingProperties).toHaveLength(2);
  });

  it("returns zero dividend for an empty package", () => {
    expect(evaluatePlanThree([]).peaceDividend).toBe(0);
  });
});

describe("representation", () => {
  it("withholds a projection that hides its uncertainty", () => {
    const a = assessRepresentation({ projection: "SEQ cascade model", declared: { confidence: true } });
    expect(a.publishable).toBe(false);
    expect(a.missing.length).toBe(REQUIRED_UNCERTAINTY_FIELDS.length - 1);
  });

  it("publishes only a fully declared envelope", () => {
    const declared = Object.fromEntries(REQUIRED_UNCERTAINTY_FIELDS.map((f) => [f, true]));
    const a = assessRepresentation({ projection: "SEQ cascade model", declared });
    expect(a.publishable).toBe(true);
    expect(a.missing).toEqual([]);
  });
});


describe("economic gradient stewardship", () => {
  it("accepts a functional entry tier with an inspectable basis", () => {
    const a = assessCommercialGradient({
      tier: "entry",
      entryFunctional: true,
      priceBasisRecorded: true,
      priceBases: ["input_cost", "margin"],
    });
    expect(a.aligned).toBe(true);
    expect(a.preservesFloor).toBe(true);
    expect(a.priceMagnitudeCapped).toBe(false);
    expect(a.paidStatusCreatesAuthority).toBe(false);
  });

  it("requires professional and premium tiers to add real value", () => {
    const a = assessCommercialGradient({
      tier: "premium",
      entryFunctional: true,
      distinctAddedValue: false,
      priceBasisRecorded: true,
      priceBases: ["margin"],
    });
    expect(a.aligned).toBe(false);
    expect(a.violations.join(" ")).toMatch(/distinct value/i);
  });

  it("rejects manufactured deprivation", () => {
    const a = assessCommercialGradient({
      tier: "professional",
      entryFunctional: true,
      distinctAddedValue: true,
      lowerTierDeliberatelyDegraded: true,
      upgradeRequiredToRestoreDeclaredCoreFunction: true,
      priceBasisRecorded: true,
      priceBases: ["capability"],
    });
    expect(a.aligned).toBe(false);
    expect(a.preservesFloor).toBe(false);
  });

  it("keeps indexation claims auditable without hard-coding an inflation rate", () => {
    const bad = assessCommercialGradient({
      tier: "entry",
      entryFunctional: true,
      priceBasisRecorded: true,
      priceBases: ["input_cost"],
      indexationClaimed: true,
    });
    expect(bad.aligned).toBe(false);

    const good = assessCommercialGradient({
      tier: "entry",
      entryFunctional: true,
      priceBasisRecorded: true,
      priceBases: ["input_cost"],
      indexationClaimed: true,
      indexationBenchmark: "declared-sector-index",
      indexationPeriod: "annual",
    });
    expect(good.aligned).toBe(true);
  });

  it("never lets paid or premium status become authority", () => {
    const a = assessCommercialGradient({
      tier: "premium",
      entryFunctional: true,
      distinctAddedValue: true,
      priceBasisRecorded: true,
      priceBases: ["customisation", "support"],
      paidStatusGrantsAuthority: true,
    });
    expect(a.aligned).toBe(false);
    expect(a.paidStatusCreatesAuthority).toBe(false);
    expect(a.violations.join(" ")).toMatch(/authority/i);
  });

  it("refuses hidden externality and coercive exit", () => {
    const a = assessCommercialGradient({
      tier: "professional",
      entryFunctional: true,
      distinctAddedValue: true,
      priceBasisRecorded: true,
      priceBases: ["reliability"],
      materialExternalityHidden: true,
      exitMadeArtificiallyCoercive: true,
    });
    expect(a.aligned).toBe(false);
    expect(a.requiresHumanReview).toBe(true);
  });
});
