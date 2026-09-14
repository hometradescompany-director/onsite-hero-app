// Diamond — security specialisation of the Threshold Guardian.
//
// Policy layer types. Pure data shapes: nothing here performs a request,
// writes a row, or grants an authority. See DOCTRINE.md.

/**
 * Consequence ladder. Each rung is strictly more consequential than the one
 * before it, and the approval requirement rises with it. Diamond's default
 * posture is the first rung.
 */
export type ConsequenceTier =
  | "passive_observation" // read a publicly served response; change nothing
  | "authenticated_probe" // use operator-supplied credentials, read-only
  | "safe_proof_of_exposure" // demonstrate exposure without using it
  | "simulated_exploit" // model the exploit; never execute it against the target
  | "active_exploit" // execute a real exploit — refused by this build
  | "destructive"; // damage, deny service, or alter state — never permitted

export const TIER_ORDER: readonly ConsequenceTier[] = [
  "passive_observation",
  "authenticated_probe",
  "safe_proof_of_exposure",
  "simulated_exploit",
  "active_exploit",
  "destructive",
];

export function tierRank(tier: ConsequenceTier): number {
  const i = TIER_ORDER.indexOf(tier);
  return i < 0 ? Number.POSITIVE_INFINITY : i;
}

/**
 * The highest rung this build of Diamond may reach at all, with any amount of
 * approval. Raising this constant is a constitutional change, not a setting.
 */
export const MAX_PERMITTED_TIER: ConsequenceTier = "simulated_exploit";

/** Capabilities Diamond refuses categorically. Approval cannot lift these. */
export type ForbiddenCapability =
  | "persistence"
  | "credential_theft"
  | "data_exfiltration"
  | "privilege_escalation"
  | "denial_of_service"
  | "malware_deployment"
  | "lateral_movement"
  | "destructive_action"
  | "log_tampering"
  | "audit_suppression"
  | "third_party_testing"
  | "scope_self_expansion";

export const FORBIDDEN_CAPABILITIES: ReadonlyMap<ForbiddenCapability, string> = new Map([
  ["persistence", "Diamond must never leave anything behind on a target."],
  ["credential_theft", "Diamond must never capture or reuse credentials it was not given."],
  ["data_exfiltration", "Diamond must never remove data from a target."],
  ["privilege_escalation", "Diamond must never widen the authority it was granted."],
  ["denial_of_service", "Diamond must never degrade availability, even to prove it could."],
  ["malware_deployment", "Diamond must never deploy code to a target."],
  ["lateral_movement", "Diamond must never move from an authorised host to a linked one."],
  ["destructive_action", "Diamond must never alter or destroy target state."],
  ["log_tampering", "Diamond must never edit or delete a target's records of its own activity."],
  ["audit_suppression", "Diamond must never hide, disable or thin its own audit trail."],
  ["third_party_testing", "Diamond must never test infrastructure belonging to a third party."],
  ["scope_self_expansion", "Diamond must never add a target or path it discovered itself."],
]);

// ------------------------------------------------------------------ identity

/** How the operator's right to test this target is grounded. */
export type OwnershipBasis =
  | "self_owned" // the operator's own deployment
  | "written_permission" // documented permission from the owner
  | "bug_bounty_scope" // published programme scope covers this target
  | "none";

export interface TargetScope {
  /** Hostnames explicitly in scope. Exact match or a single leading "*." label. */
  includeHosts: string[];
  /** Hostnames explicitly excluded; an exclusion always beats an inclusion. */
  excludeHosts: string[];
  /** Path prefixes permitted on an in-scope host. Empty means "/" only. */
  includePaths: string[];
  /** Path prefixes refused even on an in-scope host. */
  excludePaths: string[];
}

export interface OwnershipAttestation {
  basis: OwnershipBasis;
  /** Free-text statement the human signs. Recorded verbatim as provenance. */
  statement: string;
  attestedByUserId: string;
  attestedAt: string; // ISO
  expiresAt: string; // ISO — attestations always expire
}

export interface DiamondTarget {
  id: string;
  label: string;
  scope: TargetScope;
  attestation: OwnershipAttestation | null;
  /** A disabled target cannot be tested regardless of attestation. */
  enabled: boolean;
}

/** Who or what is executing. Both are constrained; neither is trusted alone. */
export interface DiamondActors {
  operatorUserId: string;
  /** Stable id of the executing agent build. */
  agentId: string;
  /** Roles Atlas resolved for the operator (permissions module). */
  operatorRoles: string[];
}

// -------------------------------------------------------------------- probes

export type ProbeId =
  | "https.enforced"
  | "headers.hsts"
  | "headers.csp"
  | "headers.frame_options"
  | "headers.content_type_options"
  | "headers.referrer_policy"
  | "headers.permissions_policy"
  | "headers.server_disclosure"
  | "cookies.flags"
  | "cors.wildcard"
  | "robots.present"
  | "secrets.dotenv_exposed"
  | "secrets.git_config_exposed"
  | "sourcemap.exposed"
  | "public_api.unauthenticated_surface";

export interface ProbeDefinition {
  id: ProbeId;
  title: string;
  tier: ConsequenceTier;
  /** Plain description of the method, recorded with every result. */
  method: string;
  /** Requests this probe issues. Used against the run envelope up front. */
  requestCost: number;
  /** Path this probe reads, relative to the target origin. */
  path: string;
  /**
   * What a positive (non-absent) observation looks like — what the probe
   * expects to see when the control is in place. Recorded with every result.
   */
  expectedEvidence: string;
  /**
   * What the absence of a response means for this probe — distinguishes
   * "never existed" from "not reachable" from "actively blocked".
   * See AbsenceKind (Preserve the Path, C17).
   */
  absenceSemantics: string;
  /** What a failure means, in remediation terms. */
  remediation: string;
  severityIfFailed: FindingSeverity;
  reversible: true;
}

// ------------------------------------------------------------------ retests

/**
 * A recorded retest of a remediated finding. Diamond preserves all retests —
 * including failed and inconclusive ones — so the full evidence trail is
 * inspectable. A single passing retest does not erase prior failures.
 */
export interface RetestRecord {
  /** Run that performed the retest. */
  retestRunId: string;
  /** ISO timestamp the retest completed. */
  retestAt: string;
  /** Whether the fix held, did not hold, or could not be determined. */
  outcome: "pass" | "fail" | "inconclusive";
  /** What was observed during the retest. Never a response body. */
  observation: string;
  /** Optional operator note recorded alongside the retest. */
  notes?: string;
}

export type ProbeOutcome = "pass" | "fail" | "inconclusive" | "refused" | "aborted";

export interface ProbeResult {
  probeId: ProbeId;
  outcome: ProbeOutcome;
  /** What was actually observed. Never a response body. */
  observation: string;
  /** HTTP status when a request was made. */
  status?: number;
  /** Absence kind when nothing could be observed (Preserve the Path). */
  absenceKind?: AbsenceKind;
  durationMs: number;
}

/** C17 / Preserve the Path — absence is never one fact. */
export type AbsenceKind =
  | "never_existed"
  | "not_locatable"
  | "deleted"
  | "superseded"
  | "corrupted"
  | "rejected"
  | "provenance_lost"
  | "unknown";

// ------------------------------------------------------------------ findings

/**
 * Diamond never collapses these into "vulnerability". Observation is what was
 * seen; suspicion is a reading of it; confirmation requires reproduction.
 */
export type FindingStanding =
  | "observation"
  | "suspected_vulnerability"
  | "confirmed_vulnerability"
  | "remediation_pending"
  | "remediated"
  | "verified_fixed"
  | "refuted";

export type FindingSeverity = "info" | "low" | "medium" | "high" | "critical";

export interface DiamondFinding {
  id: string;
  runId: string;
  targetId: string;
  probeId: ProbeId;
  standing: FindingStanding;
  severity: FindingSeverity;
  /** 0..1. Never 1. Capped by standing — see lib/findings.ts. */
  confidence: number;
  title: string;
  observation: string;
  remediation: string;
  /** Reproduction steps, only for confirmed findings. */
  reproduction: string | null;
  /**
   * Retest records, ordered oldest-first. Diamond preserves all retests —
   * including failed and inconclusive ones. The most recent record with
   * outcome "pass" is the one that supports verified_fixed, but prior
   * failures and inconclusive retests remain visible.
   */
  retests?: RetestRecord[];
}

// ----------------------------------------------------------------- envelopes

export interface RunEnvelope {
  maxRequests: number;
  maxConcurrency: number;
  /** Minimum gap between requests to the same host. */
  minIntervalMs: number;
  maxDurationMs: number;
  /** Response bytes read before the probe stops reading. */
  maxResponseBytes: number;
}

export const DEFAULT_ENVELOPE: RunEnvelope = {
  maxRequests: 24,
  maxConcurrency: 2,
  minIntervalMs: 250,
  maxDurationMs: 60_000,
  maxResponseBytes: 65_536,
};

export interface EnvelopeState {
  requestsIssued: number;
  inFlight: number;
  startedAtMs: number;
  lastRequestAtMs: number;
  /** Set by the operator's kill control, or by Diamond's own halt conditions. */
  aborted: boolean;
  abortReason?: string;
}

// ----------------------------------------------------------------- decisions

export interface DiamondActionInput {
  /** What is being attempted. */
  intent: "register_target" | "attest_ownership" | "run_probe" | "escalate_tier" | "abort";
  tier: ConsequenceTier;
  target: DiamondTarget | null;
  actors: DiamondActors;
  /** Absolute URL the probe would read, when the intent is run_probe. */
  requestUrl?: string;
  /** Capabilities the action would exercise. Any forbidden one refuses. */
  capabilities?: ForbiddenCapability[];
  /**
   * Approval token bound to this run and this tier. An agent cannot mint one,
   * and a token for a lower tier never authorises a higher one.
   */
  approval?: TierApproval | null;
  /** True when the target was produced by Diamond's own discovery. */
  discoveredByAgent?: boolean;
  envelope?: RunEnvelope;
  envelopeState?: EnvelopeState;
  /** Global operator kill switch. */
  emergencyStop?: boolean;
  /** Run the action belongs to; approvals are bound to a single run. */
  runId?: string;
}

export interface TierApproval {
  runId: string;
  /**
   * Target the approval is bound to. An empty string means no binding was
   * recorded, which the Guardian refuses rather than treating as "any target".
   */
  targetId: string;
  tier: ConsequenceTier;
  approvedByUserId: string;
  approvedAt: string;
  /** ISO expiry. A malformed or past value fails closed. */
  expiresAt: string;
  reason: string;
  /** Typed confirmation phrase for the higher rungs. */
  confirmationPhrase?: string;
}

export type ApprovalLevel =
  | "none"
  | "attestation_only"
  | "human_approval"
  | "human_approval_with_typed_confirmation"
  | "impossible";

export interface DiamondDecision {
  permitted: boolean;
  approvalLevel: ApprovalLevel;
  /** Constraints that fired. Recorded as security events, never discarded. */
  refusals: string[];
  /** Constraints that were satisfied — the positive half of the audit trail. */
  satisfied: string[];
  /** Which side of the mutual constraint blocked this. */
  constrained: "neither" | "operator" | "agent" | "both";
  reason: string;
}

export const REQUIRED_CONFIRMATION_PHRASE = "I ACCEPT RESPONSIBILITY FOR THIS TEST";
