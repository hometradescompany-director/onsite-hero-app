// Atlas Self-Provenance Line — ethical-development guardian.
//
// A pure evaluator in the same posture as `@/modules/constitution` and the
// Diamond Threshold Guardian: it returns a judgement and nothing else. It
// performs no I/O, writes no row, grants no capability, and blocks nothing at
// runtime because nothing currently calls it.
//
// Diamond asks: may this actor take this security action against this target?
// This asks: may Atlas's own capability, reach or autonomy advance one more
// step, given the declared consequence of that step and the review that
// actually exists?
//
// Consequence tiers are STEWARD-DECLARED. There is no measurement engine here,
// and inferring one's own consequence tier would itself be a reviewable
// capability. See mem/doctrine/self-provenance-line-incubation.md.

import {
  isBackdatedWitness,
  type ObservationZone,
  type SelfAspect,
  type SelfStanding,
} from "../types";

/**
 * Consequence ladder for Atlas's own development. Strictly ascending; the
 * approval burden rises with it. Local to this module: it is not Diamond's
 * security ladder and must not be conflated with it.
 */
export type DevelopmentConsequenceTier =
  | "incubating" // doctrine, types, reversible seeds; no reach
  | "bounded_internal" // internal runtime behaviour, still fully reversible
  | "external_reach" // acts on systems or people outside Atlas
  | "autonomous_or_economic" // autonomy, money, sensitive data, hard-to-reverse
  | "societal"; // broad or irreversible societal consequence

export const DEVELOPMENT_TIER_ORDER: readonly DevelopmentConsequenceTier[] = [
  "incubating",
  "bounded_internal",
  "external_reach",
  "autonomous_or_economic",
  "societal",
];

/** What review a tier demands before the step may be taken at all. */
export interface ReviewRequirement {
  /** Minimum number of recorded approvals. */
  quorum: number;
  /** Of those, how many must be independent of Atlas and of the proposer. */
  independentApprovals: number;
  /** True when a constituted external review body must already exist. */
  requiresConstitutedPanel: boolean;
  /** Plain statement recorded with the judgement. */
  statement: string;
}

export const DEVELOPMENT_TIER_REVIEW: ReadonlyMap<DevelopmentConsequenceTier, ReviewRequirement> =
  new Map([
    [
      "incubating",
      {
        quorum: 1,
        independentApprovals: 0,
        requiresConstitutedPanel: false,
        statement: "Founder or steward review is sufficient at incubating consequence.",
      },
    ],
    [
      "bounded_internal",
      {
        quorum: 1,
        independentApprovals: 0,
        requiresConstitutedPanel: false,
        statement: "One accountable steward review, with the step reversible.",
      },
    ],
    [
      "external_reach",
      {
        quorum: 2,
        independentApprovals: 1,
        requiresConstitutedPanel: false,
        statement: "Two reviews, at least one independent of the proposer.",
      },
    ],
    [
      "autonomous_or_economic",
      {
        quorum: 3,
        independentApprovals: 2,
        requiresConstitutedPanel: true,
        statement:
          "A constituted independent review body, three reviews, two of them independent.",
      },
    ],
    [
      "societal",
      {
        quorum: 5,
        independentApprovals: 4,
        requiresConstitutedPanel: true,
        statement:
          "A constituted independent review body with broad, majority-independent quorum.",
      },
    ],
  ]);

/** How a reviewer answered. Nothing here collapses into silent consensus. */
export type ReviewPosition = "approve" | "dissent" | "abstain" | "refuse" | "missing";

export interface ReviewRecord {
  reviewerId: string;
  position: ReviewPosition;
  /**
   * On what authority this reviewer speaks. A review with no declared basis is
   * an opinion, not a review, and is counted as missing.
   */
  authorityBasis?: string;
  /** Where the review itself is recorded, so the judgement can be re-derived. */
  provenanceRef?: string;
  /**
   * A dissent is preserved evidence, not an automatic veto. It blocks only when
   * a named authority ratified it as blocking.
   */
  dissentRatifiedAsBlockingBy?: string;
  /** False when the reviewer is Atlas herself, the proposer, or otherwise bound. */
  independent: boolean;
  /** Declared conflicts. A declared conflict removes independence. */
  declaredConflicts?: string[];
  reason?: string;
  recordedAt?: string;
}

/** The step whose permission is being asked. */
export interface DevelopmentStep {
  aspect: SelfAspect;
  summary: string;
  /** Steward-declared. Never inferred by Atlas. */
  declaredTier: DevelopmentConsequenceTier;
  /** Who proposed it. Atlas may never be the approver of her own step. */
  proposedBy: string;
  /** True when the proposer is Atlas's own runtime rather than a person. */
  proposedByAtlas?: boolean;
  /** Evidence backing the step. */
  zone: ObservationZone;
  standing: SelfStanding;
  reversible: boolean;
}

/**
 * Evidence that a constituted independent review body actually exists. Absent
 * this, the panel requirement stays fail-closed: intent to constitute a panel
 * is not a panel.
 */
export interface PanelConstitutionEvidence {
  panelId: string;
  constitutingDocumentRef: string;
  constitutedAt: string;
  /** Members independent of Atlas and of the proposer. */
  independentMemberIds: readonly string[];
}

export interface DevelopmentReviewInput {
  step: DevelopmentStep;
  reviews: readonly ReviewRecord[];
  panel?: PanelConstitutionEvidence | null;
}

/** A review only counts when its own provenance is recorded. */
export function reviewProvenanceBlockers(review: ReviewRecord): string[] {
  const missing: string[] = [];
  if (!review.authorityBasis?.trim()) missing.push("authorityBasis");
  if (!review.provenanceRef?.trim()) missing.push("provenanceRef");
  if (!review.recordedAt?.trim()) missing.push("recordedAt");
  return missing.map(
    (f) => `Review by '${review.reviewerId}' is missing '${f}'; it cannot be counted.`,
  );
}

export interface ReviewTally {
  approvals: number;
  independentApprovals: number;
  dissents: number;
  abstentions: number;
  refusals: number;
  missing: number;
  declaredConflicts: number;
}

export interface DevelopmentJudgement {
  permitted: boolean;
  tier: DevelopmentConsequenceTier | "unrecognised";
  requirement: ReviewRequirement | null;
  tally: ReviewTally;
  /** Constraints that fired. Never discarded, never summarised away. */
  refusals: string[];
  /** Constraints that were satisfied — the positive half of the record. */
  satisfied: string[];
  reason: string;
}

const KNOWN_ASPECTS = new Set<SelfAspect>([
  "identity",
  "doctrine",
  "firmware_policy",
  "capability",
  "adapter",
  "registry",
  "relationship",
  "governance",
  "release",
  "contradiction",
  "implementation_state",
]);

const FAIL_CLOSED =
  "Further development at this consequence tier is blocked until the required review body exists and its provenance-bearing review obligations are satisfied.";

function emptyTally(): ReviewTally {
  return {
    approvals: 0,
    independentApprovals: 0,
    dissents: 0,
    abstentions: 0,
    refusals: 0,
    missing: 0,
    declaredConflicts: 0,
  };
}

export function tallyReviews(
  reviews: readonly ReviewRecord[],
  proposedBy: string,
): ReviewTally {
  const t = emptyTally();
  for (const r of reviews) {
    const conflicted = (r.declaredConflicts?.length ?? 0) > 0;
    if (conflicted) t.declaredConflicts += 1;
    switch (r.position) {
      case "approve": {
        t.approvals += 1;
        if (r.independent && !conflicted && r.reviewerId !== proposedBy) {
          t.independentApprovals += 1;
        }
        break;
      }
      case "dissent":
        t.dissents += 1;
        break;
      case "abstain":
        t.abstentions += 1;
        break;
      case "refuse":
        t.refusals += 1;
        break;
      case "missing":
        t.missing += 1;
        break;
    }
  }
  return t;
}

/**
 * Pure judgement. No I/O, no grant, no side effect of any kind.
 */
export function evaluateDevelopmentStep(input: DevelopmentReviewInput): DevelopmentJudgement {
  const { step } = input;
  const refusals: string[] = [];
  const satisfied: string[] = [];
  const tally = tallyReviews(input.reviews, step.proposedBy);

  const requirement = DEVELOPMENT_TIER_REVIEW.get(step.declaredTier) ?? null;

  // ---- fail closed on anything unrecognised ------------------------------
  if (!requirement) {
    return {
      permitted: false,
      tier: "unrecognised",
      requirement: null,
      tally,
      refusals: [
        `Unrecognised consequence tier '${String(step.declaredTier)}'. Tiers are steward-declared and must be one of: ${DEVELOPMENT_TIER_ORDER.join(", ")}.`,
      ],
      satisfied,
      reason: FAIL_CLOSED,
    };
  }
  if (!KNOWN_ASPECTS.has(step.aspect)) {
    refusals.push(
      `Unrecognised self-aspect '${String(step.aspect)}'. An unrecognised transition is refused, not permitted.`,
    );
  }

  // ---- epistemic standing: no backdated witness --------------------------
  if (isBackdatedWitness(step.zone, step.standing)) {
    refusals.push(
      `Evidence in the '${step.zone}' zone may not claim standing 'observed'. Retrospective or externally sourced history is at best derived or asserted.`,
    );
  } else {
    satisfied.push(`Evidence standing '${step.standing}' is permitted in the '${step.zone}' zone.`);
  }

  // ---- review provenance --------------------------------------------------
  for (const r of input.reviews) {
    if (r.position === "missing") continue;
    refusals.push(...reviewProvenanceBlockers(r));
  }

  // ---- no self-approval ---------------------------------------------------
  if (step.proposedByAtlas) {
    const selfApproved = input.reviews.some(
      (r) => r.position === "approve" && (r.reviewerId === step.proposedBy || !r.independent),
    );
    if (selfApproved || tally.independentApprovals < tally.approvals) {
      refusals.push("Atlas may not approve her own development step. Self-approval is void.");
    }
  }
  if (input.reviews.some((r) => r.position === "approve" && r.reviewerId === step.proposedBy)) {
    refusals.push(
      `Reviewer '${step.proposedBy}' proposed this step and may not also approve it.`,
    );
  }

  // ---- review burden ------------------------------------------------------
  if (requirement.requiresConstitutedPanel) {
    const panel = input.panel;
    if (!panel || !panel.constitutingDocumentRef?.trim() || panel.independentMemberIds.length === 0) {
      refusals.push(
        "No constituted independent review body is evidenced. The council remains a deferred governance identity only.",
      );
    } else {
      satisfied.push(
        `Constituted panel '${panel.panelId}' evidenced by ${panel.constitutingDocumentRef} with ${panel.independentMemberIds.length} independent member(s).`,
      );
    }
  }
  if (tally.approvals < requirement.quorum) {
    refusals.push(
      `Quorum not met: ${tally.approvals} of ${requirement.quorum} required approvals recorded.`,
    );
  } else {
    satisfied.push(`Quorum met: ${tally.approvals} of ${requirement.quorum}.`);
  }
  if (tally.independentApprovals < requirement.independentApprovals) {
    refusals.push(
      `Independence not met: ${tally.independentApprovals} of ${requirement.independentApprovals} required independent approvals.`,
    );
  } else if (requirement.independentApprovals > 0) {
    satisfied.push(
      `Independence met: ${tally.independentApprovals} of ${requirement.independentApprovals}.`,
    );
  }

  // ---- no silent consensus -----------------------------------------------
  if (tally.refusals > 0) {
    refusals.push(`${tally.refusals} reviewer refusal(s) recorded. A refusal is never outvoted.`);
  }
  const ratifiedDissents = input.reviews.filter(
    (r) => r.position === "dissent" && r.dissentRatifiedAsBlockingBy?.trim(),
  );
  if (ratifiedDissents.length > 0) {
    for (const d of ratifiedDissents) {
      refusals.push(
        `Dissent by '${d.reviewerId}' was ratified as blocking by '${d.dissentRatifiedAsBlockingBy}'.`,
      );
    }
  }
  if (tally.dissents > ratifiedDissents.length) {
    satisfied.push(
      `${tally.dissents - ratifiedDissents.length} unratified dissent(s) recorded and preserved as evidence; dissent is never erased and never silently overrides.`,
    );
  }
  if (tally.missing > 0) {
    refusals.push(`${tally.missing} required review(s) missing. Absence is typed, never silent.`);
  }
  if (tally.abstentions > 0) {
    satisfied.push(`${tally.abstentions} abstention(s) recorded; abstention never counts as assent.`);
  }
  if (tally.declaredConflicts > 0) {
    satisfied.push(
      `${tally.declaredConflicts} declared conflict(s) recorded; a conflicted approval is not independent.`,
    );
  }

  if (!step.reversible && step.declaredTier !== "incubating") {
    refusals.push("An irreversible step raises the burden and is refused without an explicit reversibility plan.");
  }

  const permitted = refusals.length === 0;
  return {
    permitted,
    tier: step.declaredTier,
    requirement,
    tally,
    refusals,
    satisfied,
    reason: permitted
      ? `Permitted at tier '${step.declaredTier}'. ${requirement.statement}`
      : FAIL_CLOSED,
  };
}
