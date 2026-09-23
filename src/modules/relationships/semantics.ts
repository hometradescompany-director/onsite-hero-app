// Semantic relationship epistemics.
//
// Meaning-bearing edges are real relationships without automatically being
// causal claims. This module gives the universal relationship substrate a
// controlled vocabulary and a promotion ladder while reusing the existing
// entity_relationships table, metadata JSON and event-trigger history.

import type { JsonObject } from "./types";

export const SEMANTIC_STANDINGS = [
  "association",
  "interpretation",
  "hypothesis",
  "evidence",
  "causality",
] as const;

export type SemanticStanding = (typeof SEMANTIC_STANDINGS)[number];

export type SemanticRelationFamily =
  | "resonance"
  | "interpretation"
  | "hypothesis"
  | "evidence"
  | "causal";

export interface SemanticRelationSpec {
  family: SemanticRelationFamily;
  defaultStanding: SemanticStanding;
  causalClaim: boolean;
}

/**
 * Controlled names for meaning-bearing edges.
 *
 * These sit beside ordinary domain relations such as supplier_of or installed_at.
 * They do not replace the open relation string used by the graph.
 */
export const SEMANTIC_RELATIONS = {
  resembles: { family: "resonance", defaultStanding: "association", causalClaim: false },
  echoes: { family: "resonance", defaultStanding: "association", causalClaim: false },
  reminds_of: { family: "resonance", defaultStanding: "association", causalClaim: false },
  contrasts_with: { family: "resonance", defaultStanding: "association", causalClaim: false },
  symbolically_associated_with: {
    family: "resonance",
    defaultStanding: "association",
    causalClaim: false,
  },
  triggered_reflection_on: {
    family: "interpretation",
    defaultStanding: "interpretation",
    causalClaim: false,
  },
  felt_significant_to: {
    family: "interpretation",
    defaultStanding: "interpretation",
    causalClaim: false,
  },
  hypothesizes_causal_link: {
    family: "hypothesis",
    defaultStanding: "hypothesis",
    causalClaim: false,
  },
  evidence_for: { family: "evidence", defaultStanding: "evidence", causalClaim: false },
  evidence_against: { family: "evidence", defaultStanding: "evidence", causalClaim: false },
  causes: { family: "causal", defaultStanding: "causality", causalClaim: true },
} as const satisfies Record<string, SemanticRelationSpec>;

export type SemanticRelation = keyof typeof SEMANTIC_RELATIONS;

const STANDING_RANK: Record<SemanticStanding, number> = {
  association: 0,
  interpretation: 1,
  hypothesis: 2,
  evidence: 3,
  causality: 4,
};

export interface SemanticEdgeInput {
  relation: SemanticRelation;
  standing?: SemanticStanding;
  provenanceRefs?: readonly string[];
  evidenceRefs?: readonly string[];
  interpretation?: string;
  hypothesis?: string;
  causalBasis?: string;
  confidence?: number | null;
}

export interface SemanticValidation {
  valid: boolean;
  issues: string[];
}

function nonEmpty(value: string | undefined): boolean {
  return Boolean(value?.trim());
}

/**
 * Validate one meaning-bearing edge without deciding whether its claim is true.
 * The function checks epistemic shape only; domain evidence still governs truth.
 */
export function validateSemanticEdge(input: SemanticEdgeInput): SemanticValidation {
  const spec = SEMANTIC_RELATIONS[input.relation];
  const standing = input.standing ?? spec.defaultStanding;
  const issues: string[] = [];

  if (spec.family === "resonance" && STANDING_RANK[standing] > STANDING_RANK.interpretation) {
    issues.push("Resonance edges cannot be promoted directly into hypothesis, evidence or causality.");
  }

  if (spec.family === "interpretation" && standing !== "interpretation") {
    issues.push("Interpretive relations must carry interpretation standing.");
  }

  if (spec.family === "hypothesis" && standing !== "hypothesis") {
    issues.push("A hypothesizes_causal_link edge must carry hypothesis standing.");
  }

  if (spec.family === "evidence" && standing !== "evidence") {
    issues.push("Evidence relations must carry evidence standing.");
  }

  if (spec.family === "causal" && standing !== "causality") {
    issues.push("A causes edge must carry causality standing.");
  }

  if (standing === "interpretation" && !nonEmpty(input.interpretation)) {
    issues.push("Interpretation standing requires an explicit interpretation.");
  }

  if (standing === "hypothesis" && !nonEmpty(input.hypothesis)) {
    issues.push("Hypothesis standing requires a falsifiable hypothesis statement.");
  }

  if (standing === "evidence" && (input.evidenceRefs?.length ?? 0) === 0) {
    issues.push("Evidence standing requires at least one evidence reference.");
  }

  if (standing === "causality") {
    if ((input.evidenceRefs?.length ?? 0) === 0) {
      issues.push("Causality standing requires at least one evidence reference.");
    }
    if (!nonEmpty(input.causalBasis)) {
      issues.push("Causality standing requires an explicit causal basis.");
    }
  }

  if ((input.provenanceRefs?.length ?? 0) === 0) {
    issues.push("Meaning-bearing edges require provenance; an unprovenanced resonance is not durable topology.");
  }

  return { valid: issues.length === 0, issues };
}

export interface SemanticPromotionInput {
  from: SemanticStanding;
  to: SemanticStanding;
  provenanceRefs?: readonly string[];
  evidenceRefs?: readonly string[];
  interpretation?: string;
  hypothesis?: string;
  causalBasis?: string;
}

/**
 * Promotion is deliberately rung-by-rung:
 * association -> interpretation -> hypothesis -> evidence -> causality.
 *
 * This does not establish truth. It only says the transition has the minimum
 * evidence shape required to be reviewed at the next standing.
 */
export function evaluateSemanticPromotion(input: SemanticPromotionInput): SemanticValidation {
  const issues: string[] = [];
  const delta = STANDING_RANK[input.to] - STANDING_RANK[input.from];

  if (delta !== 1) {
    issues.push("Semantic standing may only advance one rung at a time.");
  }

  if ((input.provenanceRefs?.length ?? 0) === 0) {
    issues.push("Promotion requires provenance for the transition.");
  }

  if (input.to === "interpretation" && !nonEmpty(input.interpretation)) {
    issues.push("Promotion to interpretation requires the interpretation to be stated.");
  }

  if (input.to === "hypothesis" && !nonEmpty(input.hypothesis)) {
    issues.push("Promotion to hypothesis requires a falsifiable hypothesis statement.");
  }

  if (input.to === "evidence" && (input.evidenceRefs?.length ?? 0) === 0) {
    issues.push("Promotion to evidence requires at least one evidence reference.");
  }

  if (input.to === "causality") {
    if ((input.evidenceRefs?.length ?? 0) === 0) {
      issues.push("Promotion to causality requires evidence references.");
    }
    if (!nonEmpty(input.causalBasis)) {
      issues.push("Promotion to causality requires an explicit causal basis.");
    }
  }

  return { valid: issues.length === 0, issues };
}

/** Build metadata accepted by the existing linkEntities API. */
export function semanticRelationMetadata(input: SemanticEdgeInput): JsonObject {
  const validation = validateSemanticEdge(input);
  if (!validation.valid) {
    throw new Error(`Invalid semantic edge: ${validation.issues.join(" ")}`);
  }

  const spec = SEMANTIC_RELATIONS[input.relation];
  const standing = input.standing ?? spec.defaultStanding;

  return {
    semantic_version: "v1",
    semantic_family: spec.family,
    semantic_standing: standing,
    causal_claim: spec.causalClaim,
    provenance_refs: [...(input.provenanceRefs ?? [])],
    evidence_refs: [...(input.evidenceRefs ?? [])],
    interpretation: input.interpretation ?? null,
    hypothesis: input.hypothesis ?? null,
    causal_basis: input.causalBasis ?? null,
    confidence: input.confidence ?? null,
  };
}

/**
 * Convenience shape for linkEntities:
 * linkEntities({ ...from/to ids, ...semanticLink({ relation: "echoes", ... }) })
 */
export function semanticLink(input: SemanticEdgeInput): {
  relation: SemanticRelation;
  metadata: JsonObject;
} {
  return {
    relation: input.relation,
    metadata: semanticRelationMetadata(input),
  };
}
