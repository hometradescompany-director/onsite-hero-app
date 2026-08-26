// Stewardship lifecycle — role authority policy.
//
// Pure policy, in the shape Diamond already uses (see modules/diamond/lib/roles.ts).
// Nothing here reads a row or writes an episode: it answers one question —
// may an actor holding these roles record this lifecycle transition, and if
// not, why not.
//
// Boundary discipline: authority over a *responsibility relationship* is not
// ownership of the identity being stewarded. Granting `stewardship.activate`
// authorises recording who carries responsibility; it confers nothing over
// Atlas's identity, provenance or any legal asset.

import type { StewardshipState } from "./stewardship-lifecycle";

/** Roles recognised for lifecycle authority. Mirrors the app_role vocabulary. */
export type StewardshipRole =
  | "owner"
  | "admin"
  | "office"
  | "estimator"
  | "installer"
  | "apprentice"
  | "tradie"
  | "researcher"
  | "customer";

export type StewardshipAction =
  | "stewardship.view"
  | "stewardship.propose"
  | "stewardship.activate"
  | "stewardship.suspend"
  | "stewardship.resume"
  | "stewardship.transfer"
  | "stewardship.relinquish"
  | "stewardship.end";

export interface StewardshipActionPolicy {
  action: StewardshipAction;
  label: string;
  /** Any one of these roles suffices. */
  roles: readonly StewardshipRole[];
  rationale: string;
  consequence: "read" | "write" | "governing";
}

/** Roles that may read continuity. Researchers may read; they may never write. */
export const STEWARDSHIP_READ_ROLES: readonly StewardshipRole[] = [
  "owner",
  "admin",
  "office",
  "estimator",
  "installer",
  "apprentice",
  "tradie",
  "researcher",
];

/**
 * The matrix. Reading is wide. Proposing and pausing are operational.
 * Approving an activation, executing a transfer, relinquishing and ending are
 * governing acts, because each one changes who carries consequence.
 */
export const STEWARDSHIP_ACTION_MATRIX: readonly StewardshipActionPolicy[] = [
  {
    action: "stewardship.view",
    label: "View stewardship continuity",
    roles: STEWARDSHIP_READ_ROLES,
    rationale: "Who carries responsibility is not a secret from those working inside the system.",
    consequence: "read",
  },
  {
    action: "stewardship.propose",
    label: "Propose a steward",
    roles: ["owner", "admin", "office"],
    rationale: "A nomination carries no responsibility yet, so it stays operational rather than governing.",
    consequence: "write",
  },
  {
    action: "stewardship.activate",
    label: "Approve an activation",
    roles: ["owner", "admin"],
    rationale: "Activation is the moment responsibility begins being carried; only ownership may confirm it.",
    consequence: "governing",
  },
  {
    action: "stewardship.suspend",
    label: "Suspend stewardship",
    roles: ["owner", "admin", "office"],
    rationale: "Pausing responsibility reduces exposure and must not require the narrowest authority.",
    consequence: "write",
  },
  {
    action: "stewardship.resume",
    label: "Resume from suspension",
    roles: ["owner", "admin"],
    rationale: "Resuming re-imposes responsibility, so it carries the same weight as activating it.",
    consequence: "governing",
  },
  {
    action: "stewardship.transfer",
    label: "Execute a transfer",
    roles: ["owner"],
    rationale: "Transfer moves consequence to a named successor and is the highest-consequence act in the ladder.",
    consequence: "governing",
  },
  {
    action: "stewardship.relinquish",
    label: "Relinquish stewardship",
    roles: ["owner", "admin"],
    rationale: "Stepping down with no successor leaves responsibility unheld and must be a governing choice.",
    consequence: "governing",
  },
  {
    action: "stewardship.end",
    label: "End the relationship",
    roles: ["owner", "admin"],
    rationale: "Closing a stewardship relationship terminates a continuity line; it is never routine.",
    consequence: "governing",
  },
];

export const STEWARDSHIP_ACTION_BY_KEY: ReadonlyMap<StewardshipAction, StewardshipActionPolicy> =
  new Map(STEWARDSHIP_ACTION_MATRIX.map((p) => [p.action, p]));

/**
 * The action a transition requires. `resume` is distinguished from `activate`
 * by the state being left, because returning from suspension is not the same
 * act as beginning stewardship.
 */
export function actionForTransition(
  from: StewardshipState | "unknown",
  to: StewardshipState,
): StewardshipAction {
  switch (to) {
    case "proposed":
      return "stewardship.propose";
    case "active":
      return from === "suspended" ? "stewardship.resume" : "stewardship.activate";
    case "suspended":
      return "stewardship.suspend";
    case "transferred":
      return "stewardship.transfer";
    case "relinquished":
      return "stewardship.relinquish";
    case "ended":
      return "stewardship.end";
  }
}

export interface StewardshipAuthorityDecision {
  allowed: boolean;
  action: StewardshipAction;
  /** Roles held that satisfied the policy. */
  satisfiedBy: string[];
  /** Roles that would have satisfied it. */
  requires: readonly string[];
  reason: string;
}

/** May an actor holding `roles` perform `action`? Unknown actions are refused, never guessed. */
export function permitsStewardshipAction(
  action: StewardshipAction,
  roles: readonly string[],
): StewardshipAuthorityDecision {
  const policy = STEWARDSHIP_ACTION_BY_KEY.get(action);
  if (!policy) {
    return {
      allowed: false,
      action,
      satisfiedBy: [],
      requires: [],
      reason: `No policy is recorded for '${action}', so it is refused rather than assumed.`,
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

/** Convenience: authority for a specific transition on a specific relation. */
export function permitsTransition(
  from: StewardshipState | "unknown",
  to: StewardshipState,
  roles: readonly string[],
): StewardshipAuthorityDecision {
  return permitsStewardshipAction(actionForTransition(from, to), roles);
}

export const AUTHORITY_LIMITS: string[] = [
  "Authority over a stewardship episode is authority over a responsibility record, never over the identity stewarded.",
  "No role in this matrix confers ownership of an identity, parentage, or any legal asset.",
  "Researchers may read continuity and may never record an episode.",
  "An actor with no recognised role is refused with a reason; absence of role is never read as permission.",
];
