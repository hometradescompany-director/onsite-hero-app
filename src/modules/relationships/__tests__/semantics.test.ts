import { describe, expect, it } from "vitest";

import {
  evaluateSemanticPromotion,
  semanticLink,
  semanticRelationMetadata,
  validateSemanticEdge,
} from "../semantics";

describe("semantic relationship epistemics", () => {
  it("accepts a provenanced resonance without pretending it is causal", () => {
    const result = validateSemanticEdge({
      relation: "echoes",
      provenanceRefs: ["evt.community.howie-schwartz"],
    });

    expect(result.valid).toBe(true);
    expect(semanticRelationMetadata({
      relation: "echoes",
      provenanceRefs: ["evt.community.howie-schwartz"],
    })).toMatchObject({
      semantic_family: "resonance",
      semantic_standing: "association",
      causal_claim: false,
    });
  });

  it("rejects direct resonance-to-causality promotion", () => {
    const result = validateSemanticEdge({
      relation: "echoes",
      standing: "causality",
      provenanceRefs: ["evt.a", "evt.b"],
      evidenceRefs: ["evidence.x"],
      causalBasis: "Timing alone.",
    });

    expect(result.valid).toBe(false);
    expect(result.issues.join(" ")).toMatch(/cannot be promoted directly/i);
  });

  it("requires a falsifiable statement before hypothesis standing", () => {
    const result = validateSemanticEdge({
      relation: "hypothesizes_causal_link",
      provenanceRefs: ["evt.a", "evt.b"],
    });

    expect(result.valid).toBe(false);
    expect(result.issues.join(" ")).toMatch(/falsifiable hypothesis/i);
  });

  it("requires evidence and causal basis before causality standing", () => {
    const result = validateSemanticEdge({
      relation: "causes",
      provenanceRefs: ["evt.a", "evt.b"],
    });

    expect(result.valid).toBe(false);
    expect(result.issues.join(" ")).toMatch(/evidence reference/i);
    expect(result.issues.join(" ")).toMatch(/causal basis/i);
  });

  it("permits only rung-by-rung promotion", () => {
    expect(evaluateSemanticPromotion({
      from: "association",
      to: "hypothesis",
      provenanceRefs: ["evt.a"],
      hypothesis: "If A recurs before B under controlled comparison, test mediation.",
    }).valid).toBe(false);

    expect(evaluateSemanticPromotion({
      from: "association",
      to: "interpretation",
      provenanceRefs: ["evt.a"],
      interpretation: "The later event echoed an earlier personally salient event.",
    }).valid).toBe(true);
  });

  it("builds a linkEntities-compatible shape", () => {
    expect(semanticLink({
      relation: "triggered_reflection_on",
      provenanceRefs: ["evt.a", "evt.b"],
      interpretation: "B prompted a reinterpretation of A.",
    })).toEqual({
      relation: "triggered_reflection_on",
      metadata: expect.objectContaining({
        semantic_version: "v1",
        semantic_family: "interpretation",
        semantic_standing: "interpretation",
        causal_claim: false,
      }),
    });
  });
});
