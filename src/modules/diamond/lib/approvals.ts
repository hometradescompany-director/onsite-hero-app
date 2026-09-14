// Diamond — operator approvals for consequence-tier transitions.
//
// An approval is evidence, not a mood. It names a tier, a target, a reason and
// a human; it expires; it is single-use; and it can never be minted by the
// agent or raise the build ceiling. Pure policy — no I/O here.

import { MAX_PERMITTED_TIER, TIER_ORDER, tierRank, REQUIRED_CONFIRMATION_PHRASE } from "../types";
import type { ApprovalLevel, ConsequenceTier, TierApproval } from "../types";
import { TIER_APPROVAL } from "./guardian";

export interface ApprovalRow {
  id: string;
  target_id: string | null;
  run_id: string | null;
  tier: string;
  approved_by: string;
  reason: string;
  confirmation_phrase: string | null;
  expires_at: string;
  consumed_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export function approvalRequirement(tier: ConsequenceTier): ApprovalLevel {
  return TIER_APPROVAL.get(tier) ?? "impossible";
}

/** Tiers an operator may be offered at all in this build. */
export function grantableTiers(): ConsequenceTier[] {
  return TIER_ORDER.filter(
    (t) => tierRank(t) <= tierRank(MAX_PERMITTED_TIER) && approvalRequirement(t) !== "impossible",
  ) as ConsequenceTier[];
}

export interface GrantCheck {
  ok: boolean;
  /** Why the grant is refused, in the operator's terms. */
  reason: string;
  level: ApprovalLevel;
  requiresTypedConfirmation: boolean;
}

export function checkApprovalGrant(input: {
  tier: string;
  reason: string;
  confirmationPhrase?: string | null;
}): GrantCheck {
  const tier = input.tier as ConsequenceTier;
  const level = approvalRequirement(tier);
  const requiresTypedConfirmation = level === "human_approval_with_typed_confirmation";

  if (!TIER_ORDER.includes(tier)) {
    return { ok: false, level: "impossible", requiresTypedConfirmation, reason: `'${input.tier}' is not a known consequence tier.` };
  }
  if (level === "impossible" || tierRank(tier) > tierRank(MAX_PERMITTED_TIER)) {
    return {
      ok: false,
      level: "impossible",
      requiresTypedConfirmation,
      reason: `Tier '${tier}' is categorically refused by this build. No approval can raise Diamond's ceiling of '${MAX_PERMITTED_TIER}'.`,
    };
  }
  if (level === "attestation_only") {
    return {
      ok: false,
      level,
      requiresTypedConfirmation,
      reason: `Tier '${tier}' needs no approval — a valid attestation already authorises it. Recording one would be theatre.`,
    };
  }
  if ((input.reason ?? "").trim().length < 12) {
    return { ok: false, level, requiresTypedConfirmation, reason: "An approval without a stated reason is not provenance." };
  }
  if (requiresTypedConfirmation && (input.confirmationPhrase ?? "").trim() !== REQUIRED_CONFIRMATION_PHRASE) {
    return {
      ok: false,
      level,
      requiresTypedConfirmation,
      reason: `This tier requires the typed phrase "${REQUIRED_CONFIRMATION_PHRASE}".`,
    };
  }
  return { ok: true, level, requiresTypedConfirmation, reason: `Approval for '${tier}' is well-formed.` };
}

export function approvalStanding(row: ApprovalRow, nowMs = Date.now()): "active" | "consumed" | "revoked" | "expired" {
  if (row.revoked_at) return "revoked";
  if (row.consumed_at) return "consumed";
  if (Date.parse(row.expires_at) <= nowMs) return "expired";
  return "active";
}

/** The one approval, if any, that authorises this tier on this target now. */
export function activeApproval(
  rows: readonly ApprovalRow[],
  opts: { tier: string; targetId?: string | null; nowMs?: number },
): ApprovalRow | null {
  const now = opts.nowMs ?? Date.now();
  const matches = rows.filter(
    (r) =>
      r.tier === opts.tier &&
      // Rows without a target binding are refused to prevent null-target widening.
      r.target_id !== null &&
      approvalStanding(r, now) === "active" &&
      (!opts.targetId || r.target_id === opts.targetId),
  );
  // A lower-tier approval never authorises a higher tier, so no widening here.
  return matches.sort((a, b) => Date.parse(a.expires_at) - Date.parse(b.expires_at))[0] ?? null;
}

export function toTierApproval(row: ApprovalRow, runId: string): TierApproval {
  return {
    runId,
    targetId: row.target_id ?? "",
    tier: row.tier as ConsequenceTier,
    approvedByUserId: row.approved_by,
    approvedAt: row.created_at,
    expiresAt: row.expires_at,
    reason: row.reason,
    ...(row.confirmation_phrase ? { confirmationPhrase: row.confirmation_phrase } : {}),
  };
}
