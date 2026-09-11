// Saint Nick Protocol — eligibility. Pure functions only.
//
// The sleigh is reserved. Exploratory ideas, speculative doctrine, half-tested
// code and exciting midnight revelations stay in incubation. Eligibility is a
// classification derived from declared reach, never a vibe and never a
// file-count: a one-line doctrine amendment qualifies if it alters identity,
// permissions, auditability or downstream interpretation everywhere.

import type {
  Consequence,
  Development,
  EligibilityVerdict,
  PromotionStage,
  ReachProfile,
  SystemSpeed,
} from "../types";

/** Promotion boundary, in order. The sleigh departs only from "accepted". */
export const PROMOTION_ORDER: PromotionStage[] = [
  "discovery",
  "candidate",
  "tested",
  "accepted",
  "saint_nick_eligible",
  "packaged",
  "distributed",
  "reconciled",
];

/**
 * Facets that alter how the organism understands itself. Any one of these
 * crossing an organ boundary is sufficient reach, regardless of size.
 */
const CONTINUITY_CRITICAL: ReadonlySet<string> = new Set([
  "identity",
  "permissions",
  "auditability",
  "provenance",
  "interpretation",
]);

function speedsTouched(consequences: Consequence[]): SystemSpeed[] {
  const seen = new Set<SystemSpeed>();
  for (const c of consequences) if (c.speed) seen.add(c.speed);
  return [...seen];
}

/** Derive the reach of an accepted development from its declared consequences. */
export function reachOf(development: Development): ReachProfile {
  const organs = [...new Set(development.consequences.map((c) => c.organ).filter(Boolean))] as string[];
  const speeds = speedsTouched(development.consequences);
  const continuityCritical = development.consequences.some((c) =>
    (c.continuityDimensions ?? []).some((d) => CONTINUITY_CRITICAL.has(d)),
  );
  return {
    organs,
    speeds,
    continuityCritical,
    facets: development.consequences.length,
  };
}

/**
 * Every reason the acceptance provenance of a development is insufficient.
 * Empty means the acceptance decision is complete and inspectable.
 */
export function acceptanceProvenanceBlockers(development: Development): string[] {
  const a = development.acceptance;
  if (!a) {
    return [
      `Development "${development.id}" claims stage "accepted" but carries no acceptance decision. Acceptance requires a named decider, a time, an authority basis and a provenance reference; without them the stage is an unsourced assertion and eligibility fails closed.`,
    ];
  }
  const missing: string[] = [];
  if (!a.decidedBy?.trim()) missing.push("decidedBy");
  if (!a.decidedAt?.trim()) missing.push("decidedAt");
  if (!a.basis?.trim()) missing.push("basis");
  if (!a.provenanceRef?.trim()) missing.push("provenanceRef");
  return missing.length === 0
    ? []
    : [
        `Acceptance decision for "${development.id}" is incomplete — missing ${missing.join(", ")}. An incomplete decision cannot evidence acceptance, so eligibility fails closed.`,
      ];
}

/**
 * A development becomes Saint Nick eligible when its accepted consequences
 * cross multiple Atlas organs, affect multiple speeds of system, or require
 * coordinated propagation to preserve continuity.
 */
export function assessEligibility(development: Development): EligibilityVerdict {
  const reach = reachOf(development);
  const reasons: string[] = [];
  const blockers: string[] = [];

  if (development.stage !== "accepted") {
    blockers.push(
      `Development is at stage "${development.stage}". Only accepted developments board the sleigh; everything earlier stays in incubation.`,
    );
  } else {
    // Fail closed: "accepted" without an acceptance decision is an unsourced
    // assertion, not provenance. Nothing may be sealed on it.
    blockers.push(...acceptanceProvenanceBlockers(development));
  }

  if (reach.organs.length > 1) {
    reasons.push(`Crosses ${reach.organs.length} organs: ${reach.organs.join(", ")}.`);
  }
  if (reach.speeds.length > 1) {
    reasons.push(`Affects ${reach.speeds.length} speeds of system: ${reach.speeds.join(", ")}.`);
  }
  if (reach.continuityCritical) {
    reasons.push(
      "Alters a continuity dimension (identity, permissions, auditability, provenance or interpretation), so coordinated propagation is required to keep readings comparable.",
    );
  }

  if (reasons.length === 0) {
    blockers.push(
      "Reach is local. A single organ at a single speed with no continuity consequence should be delivered by ordinary means, not a propagation event.",
    );
  }

  const eligible = blockers.length === 0;
  return {
    eligible,
    stage: eligible ? "saint_nick_eligible" : development.stage,
    reach,
    reasons,
    blockers,
  };
}

/** Advance a stage, refusing to skip the boundary. Returns null when refused. */
export function promote(from: PromotionStage, to: PromotionStage): PromotionStage | null {
  const a = PROMOTION_ORDER.indexOf(from);
  const b = PROMOTION_ORDER.indexOf(to);
  if (a < 0 || b < 0) return null;
  return b === a + 1 ? to : null;
}
