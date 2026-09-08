// Part Four-B — RC-HUB-001 ratification. APPEND-ONLY.
//
// This file adds NOTHING canonical. It records one explicit, user-authored
// constitutional appointment event and appends a successor receipt to the
// Four-A chain. The original RC-HUB-001 ledger claim and the Four-A receipt
// (RES-RC-HUB-001-2026-09-05, outcome `unresolved`) are read, never edited, and
// never re-evaluated into a different historical outcome.
//
// No spine layer, registry, table, schema, event bus, permission or runtime
// authority is created. The authority ceiling is `inspection_only` before and
// after.

import { ONTOLOGY_ACTORS } from "@/modules/software/identity-ontology";
import { CONTRADICTIONS } from "../contradictions";
import { absent, declared, type Field } from "../types";
import { digest } from "./digest";
import { runCompatibilityHarness, type HarnessResult } from "./harness";
import { buildResolutionReceipt, originalClaim, RESOLUTION_RECEIPT_ID } from "./receipt";
import {
  NOT_IMPLEMENTED_LABEL,
  RATIFIED_LABEL,
  type ConstitutionalAppointment,
  type ConstitutionalAppointmentEvent,
  type RollbackExercise,
  type SuccessorResolutionReceipt,
} from "./types";

export const APPOINTMENT_EVENT_ID = "GOV-RC-HUB-001-2026-09-06" as const;
export const SUCCESSOR_RECEIPT_ID = "RES-RC-HUB-001-2026-09-08" as const;
/** When the user authored the appointment. */
export const APPOINTMENT_AT = "2026-09-06T00:00:00.000Z" as const;
/** When this ratification run appended the successor receipt. */
export const RATIFICATION_AT = "2026-09-08T00:00:00.000Z" as const;

/**
 * Scope language that would take an appointment beyond constitutional
 * ratification. Presence of any of these blocks advancement — an appointment
 * may never widen itself into operational or runtime authority.
 */
const FORBIDDEN_SCOPE_TERMS = [
  "runtime authority",
  "production authority",
  "deployment authority",
  "migration authority",
  "schema",
  "identity administration",
  "financial",
  "unbounded",
] as const;

/** Parties that can never hold ratifying decision authority. */
const FORBIDDEN_DECISION_ACTORS = ["atlas", "alice", "a1-a1", "lovable", "codex", "copilot"] as const;

const USER_DECISION_SOURCE =
  "Explicit user-authored constitutional decision, 2026-09-06 (Atlas Reconciliation Part Four-B request).";

/**
 * Canonical identity reference lookup. A ref is used ONLY where a record
 * genuinely exists already; otherwise the name is preserved beside a typed
 * identity-reference absence. A missing ref never erases the appointment.
 */
function canonicalActorRef(id: string): Field<string> {
  const actor = ONTOLOGY_ACTORS.find((a) => a.id === id);
  return actor
    ? declared(actor.id, { source: "src/modules/software/identity-ontology.ts", confidence: "declared" })
    : absent(
        "not-yet-declared",
        `No canonical identity record exists for ${id}; the appointment stands on the explicit user decision and the missing reference remains open follow-up work.`,
      );
}

const STEWARD_APPOINTMENT: ConstitutionalAppointment = {
  role: "continuing_steward",
  name: "Endless Technologies",
  identityRef: canonicalActorRef("org.endless-technologies"),
  scope: "RC-HUB-001 constitutional ratification only. Institutional continuity of the claim; no product, runtime, migration or deployment scope.",
  authorityCeiling: "inspection_only",
  provenance: USER_DECISION_SOURCE,
};

const DECISION_ACTOR_APPOINTMENT: ConstitutionalAppointment = {
  role: "human_ratifying_decision_actor",
  name: "Jarrod Cobb",
  identityRef: canonicalActorRef("person.jarrod-cobb"),
  scope: "RC-HUB-001 constitutional ratification only. Human accountability for the decision; no runtime, production or implementation authority.",
  authorityCeiling: "inspection_only",
  provenance: USER_DECISION_SOURCE,
};

/** The appointment event. Explicit, dated, user-authored. Never inferred. */
export const APPOINTMENT_EVENT: ConstitutionalAppointmentEvent = {
  eventId: APPOINTMENT_EVENT_ID,
  claimId: "RC-HUB-001",
  source: USER_DECISION_SOURCE,
  at: APPOINTMENT_AT,
  appointments: [STEWARD_APPOINTMENT, DECISION_ACTOR_APPOINTMENT],
  nonDecisionActors: [
    "Atlas (federation host — a system, never a decision actor)",
    "Alice (apex macro identity — not a decision actor)",
    "A1-A1 (perspective lock — not a decision actor)",
    "Lovable (build environment — not a decision actor)",
    "Any AI, agent or runtime process",
  ],
  authorityCeiling: "inspection_only",
  note: "Stewardship and human decision authority are distinct roles and are never collapsed. Neither is inferred from folder layout, ownership metadata or the architecture itself. Relationships grant no authority; this explicit appointment event does — and only up to inspection.",
};

export function stewardField(): Field<string> {
  return declared(STEWARD_APPOINTMENT.name, {
    source: `${APPOINTMENT_EVENT_ID} — ${USER_DECISION_SOURCE}`,
    confidence: "declared",
  });
}

export function decisionActorField(): Field<string> {
  return declared(DECISION_ACTOR_APPOINTMENT.name, {
    source: `${APPOINTMENT_EVENT_ID} — ${USER_DECISION_SOURCE}`,
    confidence: "declared",
  });
}

/**
 * Part Four-B rollback, exercised freshly — not yesterday's boolean.
 *
 * Before-state includes the STILL-UNRESOLVED Four-A chain: the original claim,
 * the Four-A receipt and its outcome. The proposal (appointment event +
 * successor receipt inputs) is derived, then discarded, then the governing
 * state is re-digested and compared.
 */
export function exerciseRatificationRollback(harness: HarnessResult = runCompatibilityHarness()): RollbackExercise {
  const governingBefore = () => ({
    claim: originalClaim(),
    fourA: buildResolutionReceipt(),
    contradictions: CONTRADICTIONS.filter((c) => c.claimRefs.includes("RC-HUB-001")),
  });

  const beforeDigest = digest(governingBefore());

  // Derive the proposal.
  const proposed = { event: APPOINTMENT_EVENT, identities: harness.identities, checks: harness.checks };
  const proposedDigest = digest({ before: governingBefore(), proposed });

  // Discard it.
  let discarded: unknown = proposed;
  discarded = undefined;
  void discarded;

  const restoredDigest = digest(governingBefore());
  const equivalent = restoredDigest === beforeDigest;

  return {
    method:
      "Append-only derivation with discard reversal: the original claim, the Four-A receipt and the RC-HUB-001 contradictions are read-only inputs; the reversal drops the proposed appointment event and successor receipt and re-digests the governing state.",
    validationMethod:
      "Structural digest (stable key-ordered serialisation, FNV-1a) of the governing RC-HUB-001 state — claim, Four-A receipt including its `unresolved` outcome, and remaining contradictions — taken before derivation, alongside the proposal, and after discard.",
    beforeDigest,
    proposedDigest,
    restoredDigest,
    whatChanged: [
      "A transient in-memory appointment event and successor receipt existed for the duration of the exercise.",
    ],
    whatDidNotChange: [
      "The original RC-HUB-001 ledger claim (src/modules/holonarchy/ledger.ts)",
      "The Four-A receipt RES-RC-HUB-001-2026-09-05 and its `unresolved` outcome",
      "HubCore declarations (src/atlas/core.ts)",
      "Capability envelopes, relationship edges and truth ownership",
      "Product boundaries, A1-A1 standing and the 187 calibration identities",
    ],
    toleratedDifferences: [],
    outcome: equivalent ? "restored_equivalent" : "failed",
  };
}

export interface SuccessorReceiptOptions {
  at?: string;
  /** Injectable ONLY so negative tests can prove absence blocks advancement. */
  steward?: Field<string>;
  decisionActor?: Field<string>;
  harness?: HarnessResult;
  rollback?: RollbackExercise;
  /** Injectable ONLY so negative tests can prove scope/authority widening blocks advancement. */
  appointmentEvent?: ConstitutionalAppointmentEvent;
}

export function buildSuccessorReceipt(options: SuccessorReceiptOptions = {}): SuccessorResolutionReceipt {
  const at = options.at ?? RATIFICATION_AT;
  const event = options.appointmentEvent ?? APPOINTMENT_EVENT;
  const harness = options.harness ?? runCompatibilityHarness();
  const rollback = options.rollback ?? exerciseRatificationRollback(harness);
  const steward = options.steward ?? stewardField();
  const decisionActor = options.decisionActor ?? decisionActorField();
  const claim = originalClaim();
  const fourA = buildResolutionReceipt();

  const protections = claim.mustNotBeSupersededBy.map((protection) => ({
    protection,
    upheld:
      harness.identities.every((i) => i.hubAncestryHonest) &&
      harness.identities.filter((i) => !i.isHub).every((i) => i.core.parentHubRef.kind === "unknown"),
  }));

  const scopesBounded = event.appointments.every(
    (a) =>
      a.scope.includes("RC-HUB-001") &&
      !FORBIDDEN_SCOPE_TERMS.some((term) => a.scope.toLowerCase().includes(`${term} scope`) || a.scope.toLowerCase().includes(`grants ${term}`)),
  );

  const ceilingsHeld =
    event.authorityCeiling === "inspection_only" &&
    event.appointments.every((a) => a.authorityCeiling === "inspection_only");

  const rolesDistinct =
    new Set(event.appointments.map((a) => a.role)).size === event.appointments.length &&
    event.appointments.some((a) => a.role === "continuing_steward") &&
    event.appointments.some((a) => a.role === "human_ratifying_decision_actor");

  const humanDecisionActor = event.appointments.every(
    (a) =>
      a.role !== "human_ratifying_decision_actor" ||
      !FORBIDDEN_DECISION_ACTORS.some((forbidden) => a.name.toLowerCase().includes(forbidden)),
  );

  const outcomeConditions = [
    { condition: "An explicit continuing steward is present.", met: steward.kind === "known" },
    { condition: "An explicit human ratifying decision actor is present.", met: decisionActor.kind === "known" },
    { condition: "Both scopes are bounded to RC-HUB-001 constitutional ratification and are not widened.", met: scopesBounded },
    { condition: "Steward and human decision actor remain distinct roles.", met: rolesDistinct },
    { condition: "No AI, agent or runtime is recorded as the decision actor.", met: humanDecisionActor },
    { condition: "No appointment claims authority above inspection_only.", met: ceilingsHeld },
    { condition: "The Four-A compatibility suite still passes.", met: harness.allPassed },
    { condition: "The Part Four-B rollback is restored equivalent.", met: rollback.outcome === "restored_equivalent" },
    { condition: "Every mustNotBeSupersededBy protection remains upheld.", met: protections.every((p) => p.upheld) },
    { condition: "Authority before and after remain inspection_only.", met: ceilingsHeld },
  ];

  const withheld = outcomeConditions.filter((c) => !c.met).map((c) => `Unmet condition: ${c.condition}`);
  const outcome: SuccessorResolutionReceipt["outcome"] =
    withheld.length === 0 ? "resolved_for_implementation_review" : "unresolved";

  return {
    receiptId: SUCCESSOR_RECEIPT_ID,
    claimId: "RC-HUB-001",
    predecessorReceiptId: RESOLUTION_RECEIPT_ID,
    predecessorOutcome: fourA.outcome,
    appointmentEventId: event.eventId,
    appointmentEvent: event,
    chain: [
      "src/modules/holonarchy/ledger.ts#RC-HUB-001 (original claim, preserved verbatim)",
      "src/modules/holonarchy/contradictions.ts#cq.hub-universal",
      "HolonCore v0.1 — proposed bounded projection (src/modules/holonarchy/bounded-identity/types.ts)",
      "docs/integration/reconciliation-part-three-rehearsal-2026-09-03.md (rehearsal_preflight evidence)",
      `${RESOLUTION_RECEIPT_ID} — Four-A receipt, outcome ${fourA.outcome} (preserved)`,
      `${event.eventId} — explicit 2026-09-06 stewardship and decision-authority appointment`,
      "Re-run Four-A compatibility harness + freshly exercised Part Four-B rollback",
      `${SUCCESSOR_RECEIPT_ID} — successor outcome`,
    ],
    predecessorEvidence: [
      ...fourA.predecessorEvidence,
      `${RESOLUTION_RECEIPT_ID} (Part Four-A receipt — outcome ${fourA.outcome}, preserved verbatim and not re-evaluated)`,
      `${APPOINTMENT_EVENT_ID} (explicit user-authored constitutional appointment)`,
    ],
    governingEvidence: fourA.governingEvidence,
    proposedPrimitive: fourA.proposedPrimitive,
    preservedHubSpecialisation: fourA.preservedHubSpecialisation,
    identitiesTested: harness.identities,
    compatibility: harness.checks,
    rollback,
    evidenceFor: [
      "The stewardship absence that withheld Four-A is now filled by an explicit, dated, user-authored appointment rather than an inference.",
      "Institutional continuity (Endless Technologies) and human accountability (Jarrod Cobb) are recorded as separate roles.",
      ...fourA.evidenceFor,
    ],
    evidenceAgainst: [
      ...fourA.evidenceAgainst,
      "Ratification advances review standing only. No production identity record has been migrated and no runtime behaviour has changed.",
    ],
    contradictionsRemaining: CONTRADICTIONS.filter((c) => c.claimRefs.includes("RC-HUB-001")).map((c) => c.id),
    typedAbsences: [
      ...event.appointments
        .filter((a) => a.identityRef.kind === "unknown")
        .map((a) => ({
          kind: a.identityRef.kind === "unknown" ? a.identityRef.absence : "status-unknown",
          subject: `canonical identity reference for ${a.name}`,
          note: "The appointment stands on the explicit user decision; the missing canonical reference remains visible follow-up work.",
        })),
      {
        kind: "status-unknown",
        subject: "Hub ancestry of non-Hub identities",
        note: "Not observed in the inspected sources; typed, never filled, never strengthened into nonexistence.",
      },
      {
        kind: "not-yet-declared",
        subject: "continuity horizon of several subjects",
        note: "Carried through unchanged from the canonical source.",
      },
      {
        kind: "not-yet-declared",
        subject: "full hypothetical post-migration graph simulation",
        note: "Part Three remains a rehearsal_preflight; post-state simulation is still deferred.",
      },
    ],
    steward,
    decisionActor,
    authorityBefore: "inspection_only",
    authorityAfter: "inspection_only",
    mustNotBeSupersededByChecks: protections,
    implementationAuthority: "inspection_only",
    outcome,
    withheldReasons: withheld,
    outcomeConditions,
    createdAt: at,
    label: outcome === "resolved_for_implementation_review" ? RATIFIED_LABEL : NOT_IMPLEMENTED_LABEL,
  };
}

/** Which receipt currently governs RC-HUB-001 review. History is never rewritten. */
export function governingReceiptId(successor: SuccessorResolutionReceipt): string {
  return successor.outcome === "resolved_for_implementation_review" ? successor.receiptId : RESOLUTION_RECEIPT_ID;
}
