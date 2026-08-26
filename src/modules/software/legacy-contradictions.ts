// Legacy ontology contradictions.
//
// The separated ontology (identity · parentage · stewardship · legal ownership)
// arrived after the Software Hub had already declared relations using a single
// `owned-by` kind. Those legacy edges are RETAINED rather than silently
// rewritten: reclassifying one would assert a relationship type that nobody has
// declared, which is exactly the inference the ontology forbids.
//
// This module names each surviving contradiction, states which candidate kinds
// it could become, explains why it cannot be reclassified without a re-ontology
// decision, and links it back to the ownership-versus-stewardship question so
// the open state stays reachable from the contradiction.

import { QUESTIONS, RELATIONS, nodeLabel } from "./registry";
import type { OpenQuestion, RelationKind, SoftwareRelation } from "./types";

/** Relation kinds that predate the separated ontology and are now ambiguous. */
export const LEGACY_KINDS: readonly RelationKind[] = ["owned-by"];

export type ContradictionSeverity = "blocking" | "attention" | "advisory";

export interface LegacyContradiction {
  id: string;
  relation: SoftwareRelation;
  /** Human sentence naming the contradiction. */
  statement: string;
  /** Kinds this edge could legitimately become, none of which is established. */
  candidateKinds: RelationKind[];
  /** Why picking one now would be fabrication rather than clarification. */
  cannotReclassifyBecause: string;
  /** What would have to be decided or observed for reclassification to be legal. */
  wouldNeed: string[];
  /** Consequence of leaving it as-is. */
  riskIfLeft: string;
  severity: ContradictionSeverity;
  /** Question whose state history governs this contradiction. */
  questionId: string;
}

const OWNERSHIP_QUESTION_ID = "q.ownership-stewardship";

/** Declared explanations per legacy edge, keyed `from->to:kind`. */
const EXPLANATIONS: Record<
  string,
  Pick<
    LegacyContradiction,
    "statement" | "candidateKinds" | "cannotReclassifyBecause" | "wouldNeed" | "riskIfLeft" | "severity"
  >
> = {
  "repo.atlas->agent.lovable:owned-by": {
    statement:
      "`owned-by` links the Atlas repository to the Lovable agent, but the separated ontology has no `owned-by` role: the edge is doing an unknown one of four different jobs.",
    candidateKinds: ["legal-owner-of-asset", "parent-provenance", "governed-by", "depends-on"],
    cannotReclassifyBecause:
      "The original assertion never recorded which sense of ownership it meant. Choosing `legal-owner-of-asset` would assert a legal fact about a build agent; choosing `parent-provenance` would assert that Atlas's origin chain runs through its toolchain. Both are inferences the ontology forbids, and the edge's own provenance cannot settle which was intended.",
    wouldNeed: [
      "A declared statement of what the original `owned-by` edge was asserting (asset ownership, provenance, governance, or dependency).",
      "A re-ontology decision on whether `owned-by` is retired, split, or retained as an explicitly ambiguous legacy kind.",
      "If legal ownership is intended: an assertion record naming the asset, the owner, and the evidence.",
    ],
    riskIfLeft:
      "Readers may take `owned-by` as ownership of Atlas's identity by its build tooling — precisely the inference ONTOLOGY_WITHHELD refuses.",
    severity: "attention",
  },
};

export function legacyContradictions(
  relations: SoftwareRelation[] = RELATIONS,
): LegacyContradiction[] {
  return relations
    .filter((r) => LEGACY_KINDS.includes(r.kind))
    .map((relation) => {
      const key = `${relation.from}->${relation.to}:${relation.kind}`;
      const declared = EXPLANATIONS[key];
      return {
        id: key,
        relation,
        questionId: OWNERSHIP_QUESTION_ID,
        ...(declared ?? {
          statement: `\`${relation.kind}\` links ${nodeLabel(relation.from)} to ${nodeLabel(
            relation.to,
          )} using a kind the separated ontology does not define.`,
          candidateKinds: [],
          cannotReclassifyBecause:
            "No explanation has been declared for this legacy edge, so its intended meaning is unknown rather than assumed.",
          wouldNeed: [
            "A declared statement of what this edge was originally asserting.",
            "A re-ontology decision covering the legacy kind.",
          ],
          riskIfLeft:
            "An undocumented legacy kind can be misread as any of the four separated relationships.",
          severity: "attention" as ContradictionSeverity,
        }),
      };
    });
}

/** The question whose append-only state history governs these contradictions. */
export function governingQuestion(
  questions: OpenQuestion[] = QUESTIONS,
  id: string = OWNERSHIP_QUESTION_ID,
): OpenQuestion | undefined {
  return questions.find((q) => q.id === id);
}

export interface ContradictionSummary {
  total: number;
  bySeverity: Record<ContradictionSeverity, number>;
  /** Legacy kinds still present in the register. */
  kinds: RelationKind[];
  /** Current status of the governing question. */
  questionStatus: OpenQuestion["status"] | "unknown";
  /** Number of recorded states on that question. */
  questionStates: number;
}

export function contradictionSummary(
  contradictions: LegacyContradiction[] = legacyContradictions(),
  question: OpenQuestion | undefined = governingQuestion(),
): ContradictionSummary {
  const bySeverity: Record<ContradictionSeverity, number> = {
    blocking: 0,
    attention: 0,
    advisory: 0,
  };
  for (const c of contradictions) bySeverity[c.severity] += 1;
  return {
    total: contradictions.length,
    bySeverity,
    kinds: [...new Set(contradictions.map((c) => c.relation.kind))],
    questionStatus: question?.status ?? "unknown",
    questionStates: question?.stateHistory?.length ?? 0,
  };
}

export const CONTRADICTION_LIMITS: string[] = [
  "A contradiction listed here is retained deliberately; it is not a defect awaiting a quick fix.",
  "Reclassifying a legacy edge requires a declared statement of original intent, not a best guess.",
  "The governing question stays OPEN in its history even after an answer candidate is recorded.",
];
