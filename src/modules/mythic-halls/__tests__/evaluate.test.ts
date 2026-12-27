import { describe, expect, it } from "vitest";
import {
  evaluateMythicHallsCandidate,
  projectMythicHallsAdmission,
  type MythicHallsCandidate,
} from "../index";

const eligibleCandidate = (): MythicHallsCandidate => ({
  subjectIdentityRef: "identity:example",
  sourceEventRefs: ["event:contribution"],
  evidenceRefs: ["evidence:source-near"],
  decisionRef: "decision:ratified",
  stewardRef: "identity:steward",
});

describe("Mythic Halls projection boundary", () => {
  it("projects a source-linked, stewarded admission without granting authority", () => {
    const projection = projectMythicHallsAdmission(eligibleCandidate());

    expect(projection).toMatchObject({
      standing: "governed_remembrance",
      metaphor: "elysium",
      authority: "projection_only",
    });
  });

  it("fails closed when identity, evidence, decision, or stewardship is absent", () => {
    const decision = evaluateMythicHallsCandidate({
      subjectIdentityRef: "",
      sourceEventRefs: [],
      evidenceRefs: [],
      decisionRef: "",
      stewardRef: "",
    });

    expect(decision.eligible).toBe(false);
    expect(decision.refusals.map(({ code }) => code)).toEqual([
      "missing_subject_identity",
      "missing_source_event",
      "missing_evidence",
      "missing_decision",
      "missing_steward",
    ]);
  });

  it.each([
    ["presence", "fabricated_presence"],
    ["invented_speech", "invented_speech"],
    ["afterlife_fact", "metaphysical_claim"],
    ["supernatural_authority", "metaphysical_claim"],
    ["automated_worth_ranking", "automated_worth_ranking"],
  ] as const)("refuses %s representations", (claim, refusal) => {
    const candidate = {
      ...eligibleCandidate(),
      representationClaims: [claim],
    };

    expect(projectMythicHallsAdmission(candidate)).toBeNull();
    expect(
      evaluateMythicHallsCandidate(candidate).refusals.map(({ code }) => code),
    ).toContain(refusal);
  });

  it("preserves unresolved contradiction as a refusal rather than erasing it", () => {
    const decision = evaluateMythicHallsCandidate({
      ...eligibleCandidate(),
      unresolvedContradictionRefs: ["contradiction:material"],
    });

    expect(decision.eligible).toBe(false);
    expect(decision.refusals).toContainEqual(
      expect.objectContaining({ code: "unresolved_contradiction" }),
    );
  });

  it("copies reference arrays so the projection cannot mutate the candidate", () => {
    const candidate = eligibleCandidate();
    const projection = projectMythicHallsAdmission(candidate);

    expect(projection?.sourceEventRefs).not.toBe(candidate.sourceEventRefs);
    expect(projection?.evidenceRefs).not.toBe(candidate.evidenceRefs);
  });
});
