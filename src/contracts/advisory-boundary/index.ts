/**
 * Architect–Oracle advisory boundary.
 *
 * This contract creates no identity, registry, event vocabulary or authority path.
 * It validates two complementary advisory contribution shapes:
 * - architect: structural fit and invariant proposals
 * - oracle: evidenced consequence forecasts
 *
 * The names describe Atlas roles already present in separate lineages. They do not
 * import fictional canon and they never convert advice, prediction or salience into
 * execution authority.
 */

export type AdvisoryRole = "architect" | "oracle";

export type AdvisoryContributionKind = "structural_proposal" | "consequence_forecast";

export type AdvisoryContribution = {
  role: AdvisoryRole;
  kind: AdvisoryContributionKind;
  evidenceRefs: readonly string[];
  confidence?: number;
  claimsCertainty?: boolean;
  claimsExecutionAuthority?: boolean;
};

export type AdvisoryRefusal =
  | "role_kind_mismatch"
  | "evidence_required"
  | "invalid_confidence"
  | "forecast_cannot_claim_certainty"
  | "advice_cannot_claim_execution_authority";

export type AdvisoryAssessment =
  | {
      standing: "advisory";
      role: AdvisoryRole;
      kind: AdvisoryContributionKind;
      authority: "none";
      evidenceRefs: readonly string[];
      confidence: number | null;
    }
  | {
      standing: "refused";
      role: AdvisoryRole;
      kind: AdvisoryContributionKind;
      authority: "none";
      reasons: readonly AdvisoryRefusal[];
    };

const KIND_BY_ROLE: Readonly<Record<AdvisoryRole, AdvisoryContributionKind>> = {
  architect: "structural_proposal",
  oracle: "consequence_forecast",
};

export function assessAdvisoryContribution(
  contribution: AdvisoryContribution,
): AdvisoryAssessment {
  const reasons: AdvisoryRefusal[] = [];

  if (KIND_BY_ROLE[contribution.role] !== contribution.kind) {
    reasons.push("role_kind_mismatch");
  }

  if (contribution.evidenceRefs.length === 0) {
    reasons.push("evidence_required");
  }

  if (
    contribution.confidence !== undefined &&
    (!Number.isFinite(contribution.confidence) ||
      contribution.confidence < 0 ||
      contribution.confidence > 1)
  ) {
    reasons.push("invalid_confidence");
  }

  if (contribution.role === "oracle" && contribution.claimsCertainty === true) {
    reasons.push("forecast_cannot_claim_certainty");
  }

  if (contribution.claimsExecutionAuthority === true) {
    reasons.push("advice_cannot_claim_execution_authority");
  }

  if (reasons.length > 0) {
    return {
      standing: "refused",
      role: contribution.role,
      kind: contribution.kind,
      authority: "none",
      reasons,
    };
  }

  return {
    standing: "advisory",
    role: contribution.role,
    kind: contribution.kind,
    authority: "none",
    evidenceRefs: [...contribution.evidenceRefs],
    confidence: contribution.confidence ?? null,
  };
}
