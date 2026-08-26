// Trusted boundary for stewardship lifecycle transitions.
//
// The browser panel composes a *candidate* episode and shows what it believes is
// permitted. That belief is a convenience, never an authorisation. This module
// is the boundary that decides: it resolves the actor itself, reads the ledger
// itself, re-runs authority and lifecycle validation itself, and refuses on any
// disagreement — including disagreement about what the current state even is.
//
// Nothing supplied by the caller about *who they are* or *what they may do* is
// read. Roles arrive only from the boundary's own actor resolution.
//
// Persistence: no durable stewardship table exists yet, and inventing one would
// make a mock look like a production write. The contract below is durable-ready;
// the shipped adapter is explicitly `non-persistent-mock` and says so in every
// audit record it produces.

import {
  currentStanding,
  draftEpisode,
  validateEpisodes,
  type LifecycleViolation,
  type StewardshipEpisode,
  type StewardshipState,
  STEWARDSHIP_EPISODES,
} from "./stewardship-lifecycle";
import {
  actionForTransition,
  permitsStewardshipAction,
  type StewardshipAction,
  type StewardshipAuthorityDecision,
} from "./stewardship-authority";
import { mintEventId } from "./event-identity";
import type { ProvenanceConfidence } from "./types";

// ── Request ───────────────────────────────────────────────────────────────

/**
 * What a client may ask for. Note what is absent: no roles, no actor id, no
 * "allowed" flag. A client cannot describe its own authority here.
 */
export interface TransitionRequest {
  subjectId: string;
  stewardId: string;
  requestedState: StewardshipState;
  reason: string;
  source: string;
  confidence: ProvenanceConfidence;
  scope?: string;
  successorId?: string;
  /**
   * The state the client believed was current when it composed the request.
   * Used only for stale-request detection — never as the authority on state.
   */
  observedCurrentState?: StewardshipState | "unknown";
  /** Optional idempotency/correlation handle supplied by the caller. */
  clientRequestRef?: string;
}

// ── Actor resolution ──────────────────────────────────────────────────────

export interface ResolvedActor {
  authenticated: boolean;
  actorId: string | null;
  roles: readonly string[];
  /** Where the identity came from. Recorded in the audit trail. */
  resolvedFrom: string;
}

export type PersistenceMode = "durable" | "non-persistent-mock";

/**
 * The contract a durable implementation must satisfy. A Supabase-backed
 * implementation would supply the same three methods with `mode: "durable"`.
 */
export interface StewardshipTransitionBoundary {
  mode: PersistenceMode;
  /** How the adapter describes its own persistence honestly to the UI. */
  persistenceNote: string;
  resolveActor(): Promise<ResolvedActor>;
  readLedger(): Promise<StewardshipEpisode[]>;
  appendEpisode(episode: StewardshipEpisode): Promise<void>;
  recordAudit(record: TransitionAuditRecord): Promise<void>;
}

// ── Audit ─────────────────────────────────────────────────────────────────

export type TransitionOutcome = "accepted" | "refused";

export type RefusalCode =
  | "unauthenticated"
  | "not-authorised"
  | "stale-current-state"
  | "illegal-transition"
  | "lifecycle-invalid"
  | "successor-invalid"
  | "append-only-violation"
  | "provenance-incomplete";

export interface TransitionRefusal {
  code: RefusalCode;
  message: string;
}

/**
 * A refusal is provenance. Every attempt — accepted or not — produces one of
 * these, and none is discarded.
 */
export interface TransitionAuditRecord {
  /** Canonical id of the *attempt*, minted whether or not it succeeded. */
  requestId: string;
  clientRequestRef?: string;
  at: string;
  actorId: string | null;
  actorRoles: readonly string[];
  actorResolvedFrom: string;
  subjectId: string;
  stewardId: string;
  requestedTransition: {
    from: StewardshipState | "unknown";
    to: StewardshipState;
    action: StewardshipAction;
  };
  /** State the client claimed, when it disagreed with the boundary. */
  clientObservedState?: StewardshipState | "unknown";
  authority: StewardshipAuthorityDecision | null;
  lifecycleViolations: LifecycleViolation[];
  outcome: TransitionOutcome;
  refusals: TransitionRefusal[];
  /** Canonical episode id when accepted; null on refusal. */
  episodeId: string | null;
  persistence: PersistenceMode;
  persistenceNote: string;
}

export interface TransitionResult {
  audit: TransitionAuditRecord;
  episode: StewardshipEpisode | null;
}

function refusal(code: RefusalCode, message: string): TransitionRefusal {
  return { code, message };
}

// ── The boundary decision ─────────────────────────────────────────────────

/**
 * Independently authorise and validate a requested transition.
 *
 * Order matters: authentication, then authority, then state agreement, then
 * lifecycle legality, then append-only integrity. Any failure is fail-closed
 * and returns an audit record explaining exactly which gate refused.
 */
export async function requestStewardshipTransition(
  request: TransitionRequest,
  boundary: StewardshipTransitionBoundary,
): Promise<TransitionResult> {
  const requestId = mintEventId();
  const at = new Date().toISOString();
  const refusals: TransitionRefusal[] = [];

  const actor = await boundary.resolveActor();
  const ledger = await boundary.readLedger();
  const standing = currentStanding(request.subjectId, request.stewardId, ledger);
  const action = actionForTransition(standing.currentState, request.requestedState);

  const base = {
    requestId,
    ...(request.clientRequestRef ? { clientRequestRef: request.clientRequestRef } : {}),
    at,
    actorId: actor.actorId,
    actorRoles: actor.roles,
    actorResolvedFrom: actor.resolvedFrom,
    subjectId: request.subjectId,
    stewardId: request.stewardId,
    requestedTransition: { from: standing.currentState, to: request.requestedState, action },
    ...(request.observedCurrentState !== undefined
      ? { clientObservedState: request.observedCurrentState }
      : {}),
    persistence: boundary.mode,
    persistenceNote: boundary.persistenceNote,
  };

  const finish = async (
    outcome: TransitionOutcome,
    authority: StewardshipAuthorityDecision | null,
    lifecycleViolations: LifecycleViolation[],
    episode: StewardshipEpisode | null,
  ): Promise<TransitionResult> => {
    const audit: TransitionAuditRecord = {
      ...base,
      authority,
      lifecycleViolations,
      outcome,
      refusals,
      episodeId: episode?.id ?? null,
    };
    await boundary.recordAudit(audit);
    return { audit, episode };
  };

  // 1. Authentication / actor resolution.
  if (!actor.authenticated || !actor.actorId) {
    refusals.push(
      refusal("unauthenticated", "No authenticated actor could be resolved at the trusted boundary."),
    );
    return finish("refused", null, [], null);
  }

  // 2. Authority — recomputed here, from boundary-resolved roles only.
  const authority = permitsStewardshipAction(action, actor.roles);
  if (!authority.allowed) {
    refusals.push(refusal("not-authorised", authority.reason));
    return finish("refused", authority, [], null);
  }

  // 3. Current-state agreement. A request composed against a superseded
  //    standing is stale and must be recomposed, not silently applied.
  if (
    request.observedCurrentState !== undefined &&
    request.observedCurrentState !== standing.currentState
  ) {
    refusals.push(
      refusal(
        "stale-current-state",
        `Request was composed against '${request.observedCurrentState}' but the ledger reads '${standing.currentState}'. Recompose against current standing.`,
      ),
    );
    return finish("refused", authority, [], null);
  }

  // 4. Provenance completeness — reason and source are never inferred.
  if (!request.reason.trim()) {
    refusals.push(refusal("provenance-incomplete", "A stated reason is required; it is never inferred."));
  }
  if (!request.source.trim()) {
    refusals.push(refusal("provenance-incomplete", "A provenance source is required."));
  }

  // 5. Successor validation.
  if (request.requestedState === "transferred") {
    if (!request.successorId) {
      refusals.push(
        refusal("successor-invalid", "Transfer must name a successor; responsibility cannot vanish silently."),
      );
    } else if (request.successorId === request.stewardId) {
      refusals.push(
        refusal("successor-invalid", "A steward cannot transfer responsibility to themselves."),
      );
    }
  } else if (request.successorId) {
    refusals.push(
      refusal("successor-invalid", "A successor may only be named on a transferred episode."),
    );
  }

  if (refusals.length > 0) return finish("refused", authority, [], null);

  // 6. Lifecycle legality + append-only integrity, using the same validator the
  //    declared ledger is checked with, against a canonical minted identity.
  const episodeId = mintEventId();
  const draft = draftEpisode(
    {
      subjectId: request.subjectId,
      stewardId: request.stewardId,
      state: request.requestedState,
      at,
      source: request.source,
      confidence: request.confidence,
      reason: request.reason,
      ...(request.successorId ? { successorId: request.successorId } : {}),
      ...(request.scope ? { scope: request.scope } : {}),
    },
    ledger,
    { id: episodeId },
  );

  if (!draft.episode) {
    const illegal = draft.violations.some((v) => v.problem.startsWith("Illegal transition"));
    refusals.push(
      refusal(
        illegal ? "illegal-transition" : "lifecycle-invalid",
        draft.violations.map((v) => v.problem).join(" "),
      ),
    );
    return finish("refused", authority, draft.violations, null);
  }

  // Belt and braces: the projected ledger must remain wholly valid, not just
  // the new row. An append that corrupts an earlier chain is refused.
  const projectedViolations = validateEpisodes(draft.projectedLedger);
  if (projectedViolations.length > 0) {
    refusals.push(
      refusal("append-only-violation", "Appending this episode would invalidate the existing ledger."),
    );
    return finish("refused", authority, projectedViolations, null);
  }

  await boundary.appendEpisode(draft.episode);
  return finish("accepted", authority, [], draft.episode);
}

// ── Non-persistent adapter ────────────────────────────────────────────────

export interface SessionBoundaryOptions {
  actorId: string | null;
  roles: readonly string[];
  authenticated?: boolean;
  /** Declared ledger to start from. Defaults to the compiled declarations. */
  seed?: StewardshipEpisode[];
}

export interface SessionTransitionBoundary extends StewardshipTransitionBoundary {
  /** Episodes appended during this session. Not durable. */
  appended(): StewardshipEpisode[];
  /** Every attempt, accepted or refused. Not durable. */
  auditTrail(): TransitionAuditRecord[];
}

/**
 * Explicit mock. It performs every check a durable implementation must perform,
 * and persists nothing beyond the lifetime of the object — which it states in
 * `persistenceNote` so no surface can present it as a production write.
 */
export function createSessionTransitionBoundary(
  options: SessionBoundaryOptions,
): SessionTransitionBoundary {
  const appended: StewardshipEpisode[] = [];
  const audits: TransitionAuditRecord[] = [];
  const seed = options.seed ?? STEWARDSHIP_EPISODES;

  return {
    mode: "non-persistent-mock",
    persistenceNote:
      "Simulated append: authorised and validated at the trusted boundary, held in memory only. Nothing is written to durable storage.",
    async resolveActor() {
      return {
        authenticated: options.authenticated ?? Boolean(options.actorId),
        actorId: options.actorId,
        roles: options.roles,
        resolvedFrom: "session adapter — roles supplied by the host application's auth context",
      };
    },
    async readLedger() {
      return [...seed, ...appended];
    },
    async appendEpisode(episode) {
      appended.push(episode);
    },
    async recordAudit(record) {
      audits.push(record);
    },
    appended() {
      return [...appended];
    },
    auditTrail() {
      return [...audits];
    },
  };
}

export const TRANSITION_BOUNDARY_LIMITS: string[] = [
  "The client may request a transition; only the boundary may authorise one.",
  "Roles are resolved at the boundary. No client-supplied role, actor id or permission flag is read.",
  "A refusal is provenance: every attempt produces an audit record, and none is discarded.",
  "The shipped adapter is a declared non-persistent mock. No durable stewardship table exists yet.",
  "Authority over a transition is authority over a responsibility record, never over the identity stewarded.",
];
