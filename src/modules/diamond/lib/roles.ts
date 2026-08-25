// Diamond — role-based permission matrix for the operator console.
//
// Pure policy. Nothing here reads a row or issues a request: it answers one
// question — may an operator holding these roles perform this action, and if
// not, why not. The server enforces it; the console renders it.

import { TIER_ORDER, tierRank, type ConsequenceTier } from "../types";

export type DiamondRole =
  | "owner"
  | "admin"
  | "office"
  | "estimator"
  | "installer"
  | "apprentice"
  | "tradie";

/** Roles that may see Diamond at all. Researchers are deliberately absent. */
export const DIAMOND_STAFF_ROLES: readonly DiamondRole[] = [
  "owner",
  "admin",
  "office",
  "estimator",
  "installer",
  "apprentice",
  "tradie",
];

export type DiamondAction =
  | "diamond.view"
  | "diamond.target.register"
  | "diamond.attestation.record"
  | "diamond.attestation.revoke"
  | "diamond.run.start"
  | "diamond.remediation.open"
  | "diamond.remediation.claim"
  | "diamond.remediation.retest"
  | "diamond.approval.grant"
  | "diamond.approval.revoke"
  | "diamond.emergency_stop.engage"
  | "diamond.emergency_stop.release"
  | "diamond.abort"
  | "diamond.notifications.manage";

export interface ActionPolicy {
  action: DiamondAction;
  label: string;
  /** Roles permitted to perform it. Any one of them suffices. */
  roles: readonly DiamondRole[];
  /** Why the boundary sits where it does, in one sentence. */
  rationale: string;
  /** Consequence of the action itself, independent of the tier being tested. */
  consequence: "read" | "write" | "governing" | "halting";
}

/**
 * The matrix. Read is wide, writing is narrower, governing (approvals,
 * releasing the stop) is narrowest. Engaging the stop is deliberately the
 * widest write in the system: anyone who can see a run in flight may halt it.
 */
export const DIAMOND_ACTION_MATRIX: readonly ActionPolicy[] = [
  {
    action: "diamond.view",
    label: "View Diamond",
    roles: DIAMOND_STAFF_ROLES,
    rationale: "Security posture is not a secret from the people operating inside it.",
    consequence: "read",
  },
  {
    action: "diamond.target.register",
    label: "Register a target",
    roles: ["owner", "admin"],
    rationale: "A target defines the authorised boundary; only ownership may draw it.",
    consequence: "governing",
  },
  {
    action: "diamond.attestation.record",
    label: "Attest ownership or permission",
    roles: ["owner", "admin"],
    rationale: "An attestation is a legal claim about authority to test.",
    consequence: "governing",
  },
  {
    action: "diamond.attestation.revoke",
    label: "Withdraw an attestation",
    roles: ["owner", "admin"],
    rationale: "Withdrawal must be available to the same authority that granted it.",
    consequence: "governing",
  },
  {
    action: "diamond.run.start",
    label: "Start a passive run",
    roles: ["owner", "admin", "office", "estimator"],
    rationale: "Passive observation is low consequence but still issues requests in the organisation's name.",
    consequence: "write",
  },
  {
    action: "diamond.remediation.open",
    label: "Open a remediation task",
    roles: ["owner", "admin", "office", "estimator", "installer", "tradie"],
    rationale: "The person who can fix a defect should be able to record that it is being fixed.",
    consequence: "write",
  },
  {
    action: "diamond.remediation.claim",
    label: "Record a claimed fix",
    roles: ["owner", "admin", "office", "estimator", "installer", "tradie"],
    rationale: "Claiming is not verifying; only a passing retest promotes a finding.",
    consequence: "write",
  },
  {
    action: "diamond.remediation.retest",
    label: "Retest a finding",
    roles: ["owner", "admin", "office", "estimator"],
    rationale: "A retest issues live requests, so it carries the same weight as a run.",
    consequence: "write",
  },
  {
    action: "diamond.approval.grant",
    label: "Grant a tier approval",
    roles: ["owner", "admin"],
    rationale: "Escalating consequence is a governing act, never an operational convenience.",
    consequence: "governing",
  },
  {
    action: "diamond.approval.revoke",
    label: "Withdraw a tier approval",
    roles: ["owner", "admin"],
    rationale: "Withdrawal stays with the authority that granted it.",
    consequence: "governing",
  },
  {
    action: "diamond.emergency_stop.engage",
    label: "Engage the emergency stop",
    roles: DIAMOND_STAFF_ROLES,
    rationale: "Anyone who can witness harm must be able to stop it without asking permission.",
    consequence: "halting",
  },
  {
    action: "diamond.emergency_stop.release",
    label: "Release the emergency stop",
    roles: ["owner", "admin"],
    rationale: "Stopping is cheap and releasing is not; release requires ownership.",
    consequence: "governing",
  },
  {
    action: "diamond.abort",
    label: "Abort all running probes",
    roles: DIAMOND_STAFF_ROLES,
    rationale: "Aborting only ever reduces activity, so it stays as wide as witnessing.",
    consequence: "halting",
  },
  {
    action: "diamond.notifications.manage",
    label: "Manage notification channels",
    roles: ["owner", "admin"],
    rationale: "A channel carries assessment findings off this system; its destination is a governing choice.",
    consequence: "governing",
  },
];

export const DIAMOND_ACTION_BY_KEY: ReadonlyMap<DiamondAction, ActionPolicy> = new Map(
  DIAMOND_ACTION_MATRIX.map((p) => [p.action, p]),
);

export interface RoleDecision {
  allowed: boolean;
  action: DiamondAction;
  /** Roles the operator holds that satisfied the policy. */
  satisfiedBy: string[];
  /** Roles that would have satisfied it. */
  requires: readonly string[];
  reason: string;
}

/** Does an operator holding `roles` may perform `action`? */
export function permitsDiamondAction(action: DiamondAction, roles: readonly string[]): RoleDecision {
  const policy = DIAMOND_ACTION_BY_KEY.get(action);
  if (!policy) {
    return {
      allowed: false,
      action,
      satisfiedBy: [],
      requires: [],
      reason: `No policy is recorded for '${action}', so it is refused rather than guessed.`,
    };
  }
  const satisfiedBy = roles.filter((r) => (policy.roles as readonly string[]).includes(r));
  if (satisfiedBy.length === 0) {
    return {
      allowed: false,
      action,
      satisfiedBy: [],
      requires: policy.roles,
      reason: `Denied: ${policy.label} requires one of ${policy.roles.join(", ")}. ${policy.rationale}`,
    };
  }
  return {
    allowed: true,
    action,
    satisfiedBy,
    requires: policy.roles,
    reason: `${policy.label} permitted by role ${satisfiedBy.join(", ")}.`,
  };
}

/**
 * Tier escalation narrows further as consequence rises: above
 * safe_proof_of_exposure, only an owner may record the approval. This sits on
 * top of the guardian's own tier ceiling — it never widens it.
 */
export function tierApprovalRoles(tier: ConsequenceTier): readonly DiamondRole[] {
  return tierRank(tier) > tierRank("safe_proof_of_exposure") ? ["owner"] : ["owner", "admin"];
}

export function permitsTierApproval(tier: ConsequenceTier, roles: readonly string[]): RoleDecision {
  const base = permitsDiamondAction("diamond.approval.grant", roles);
  if (!base.allowed) return base;
  const required = tierApprovalRoles(tier);
  const satisfiedBy = roles.filter((r) => (required as readonly string[]).includes(r));
  if (satisfiedBy.length === 0) {
    return {
      allowed: false,
      action: "diamond.approval.grant",
      satisfiedBy: [],
      requires: required,
      reason: `Denied: approving '${tier}' requires ${required.join(" or ")} — consequence above safe proof of exposure is reserved to ownership.`,
    };
  }
  return { ...base, satisfiedBy, requires: required, reason: `Approval of '${tier}' permitted by role ${satisfiedBy.join(", ")}.` };
}

/** Matrix projected for one operator — what the console renders. */
export function projectMatrixForRoles(roles: readonly string[]) {
  return {
    roles: [...roles],
    actions: DIAMOND_ACTION_MATRIX.map((policy) => {
      const decision = permitsDiamondAction(policy.action, roles);
      return {
        action: policy.action,
        label: policy.label,
        consequence: policy.consequence,
        rationale: policy.rationale,
        requires: policy.roles,
        allowed: decision.allowed,
        satisfiedBy: decision.satisfiedBy,
      };
    }),
    tiers: TIER_ORDER.map((tier) => ({
      tier,
      requires: tierApprovalRoles(tier),
      allowed: permitsTierApproval(tier, roles).allowed,
    })),
  };
}
