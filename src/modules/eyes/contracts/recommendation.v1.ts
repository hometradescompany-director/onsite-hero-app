// Recommendation/v1 — a proposal, never an instruction, never an action.
//
// Eyes has no write authority over any source system. A recommendation is a
// record that says "here is something a human might choose to do, here is
// exactly why we think so, and here is what would prove us wrong".
//
// Every recommendation carries its own gate status. An unsolicited
// recommendation that has not passed the double-down gate is emitted as
// `locked` WITH its reason — it is not hidden, and it is not silently softened
// into advice. See ../maturity.ts.

import type { LensResultV1 } from "./lens-result.v1";
import type { EyesStanding } from "./standing";

export const RECOMMENDATION_CONTRACT = "Recommendation/v1" as const;

export type RecommendationGateState = "locked" | "eligible";

/**
 * Why the operator is seeing this at all.
 * - `unsolicited` — Eyes raised it. Subject to the double-down gate.
 * - `requested`   — the operator explicitly asked. Description is always
 *                   permitted; prescriptive framing still requires the gate.
 */
export type RecommendationTrigger = "unsolicited" | "requested";

export interface RecommendationAlternative {
  option: string;
  tradeoff: string;
}

export interface RecommendationV1 {
  readonly contract: typeof RECOMMENDATION_CONTRACT;
  id: string;
  title: string;
  /** The proposal itself. Phrased as an option, never an imperative. */
  proposal: string;
  trigger: RecommendationTrigger;

  /** Lens results this rests on. Recommendations never cite raw facts alone. */
  basedOnLensResultIds: readonly string[];
  evidenceSummary: string;
  standing: EyesStanding;
  confidence: number | null;

  observationWindow: { from: string; to: string };
  coverageState: string;
  affectedRoles: readonly string[];
  affectedWorkflows: readonly string[];
  affectedAccounts: readonly string[];

  alternatives: readonly RecommendationAlternative[];
  expectedBenefit: string;
  risks: readonly string[];
  costs: readonly string[];
  reversibility: "reversible" | "costly" | "irreversible" | "unknown";
  falsifiedBy: string;

  gate: {
    state: RecommendationGateState;
    reason: string;
    /** First moment evidence sufficiency was reached, ISO, or null. */
    sufficiencyAt: string | null;
    /** Earliest permissible unsolicited surfacing (>= 2T), ISO, or null. */
    eligibleAt: string | null;
  };

  synthetic: boolean;
  createdAt: string;
}

export interface RecommendationDraft {
  id: string;
  title: string;
  proposal: string;
  trigger: RecommendationTrigger;
  basedOn: readonly LensResultV1[];
  evidenceSummary: string;
  coverageState: string;
  affectedRoles: readonly string[];
  affectedWorkflows: readonly string[];
  affectedAccounts: readonly string[];
  alternatives: readonly RecommendationAlternative[];
  expectedBenefit: string;
  risks: readonly string[];
  costs: readonly string[];
  reversibility: RecommendationV1["reversibility"];
  falsifiedBy: string;
  observationWindow: { from: string; to: string };
}

const STANDING_RANK: Readonly<Record<EyesStanding, number>> = {
  unknown: 0, inferred: 1, asserted: 2, derived: 3, observed: 4,
};

/**
 * A recommendation can never stand stronger than the weakest lens result it
 * rests on, and can never be `observed` — nobody observed a recommendation.
 */
export function recommendationStanding(basedOn: readonly LensResultV1[]): EyesStanding {
  if (basedOn.length === 0) return "unknown";
  const floor = basedOn.reduce<EyesStanding>(
    (weakest, r) => (STANDING_RANK[r.standing] < STANDING_RANK[weakest] ? r.standing : weakest),
    "observed",
  );
  return floor === "observed" ? "derived" : floor;
}

/**
 * Confidence is the MINIMUM across supporting lens results, further ceilinged.
 * Deliberately not an average: one weak leg makes the whole proposal weak, and
 * a lens cannot raise the gate by asserting a high number (see maturity.ts —
 * the gate does not read confidence at all).
 */
export function recommendationConfidence(basedOn: readonly LensResultV1[]): number | null {
  const values = basedOn.map((r) => r.confidence).filter((c): c is number => c !== null);
  if (values.length === 0 || values.length !== basedOn.length) return null;
  return Math.min(0.9, Math.min(...values));
}
