// Atlas — Hub Incubation Workflow.
//
// A candidate hub is a discovery, not a decision. This module derives the
// workflow that carries a newly discovered identity from first observation to
// stewardship — one rung at a time, each rung gated by evidence rather than by
// enthusiasm or by a date.
//
// Constitutional position: Projection. Nothing here is a ninth primitive.
// An incubation step regenerates from Event (what was witnessed), Provenance
// (who witnessed it), Time (how long it has been true), Relationship (who else
// points at it) and Intent (what the steward means to do about it).
//
// Nothing in this file creates a table, a permission, a route or an event.
// Every value is derived at call time from declared cores and candidates.

import { INCUBATION_STAGES, HUB_CORES, type IncubationStage, type Primitive } from "./core";
import { discoverCandidates, type HubCandidate } from "./genesis";

/** The five constitutional phases of incubation. The eight ladder rungs are
 *  their sub-steps: a phase is what the steward is *doing*; a rung is how far
 *  the identity has travelled. */
export type IncubationPhase = "observation" | "recording" | "modelling" | "challenge" | "stewardship";

export const PHASE_ORDER: IncubationPhase[] = [
  "observation", "recording", "modelling", "challenge", "stewardship",
];

export const PHASE_LABEL: Record<IncubationPhase, string> = {
  observation: "Observation",
  recording: "Recording",
  modelling: "Modelling",
  challenge: "Challenge",
  stewardship: "Stewardship",
};

/** Which ladder rungs each phase covers. */
export const PHASE_STAGES: Record<IncubationPhase, IncubationStage[]> = {
  observation: ["observe"],
  recording: ["record", "relate"],
  modelling: ["model"],
  challenge: ["challenge", "refine"],
  stewardship: ["steward", "expand"],
};

export function phaseOfStage(stage: IncubationStage): IncubationPhase {
  return (
    PHASE_ORDER.find((p) => PHASE_STAGES[p].includes(stage)) ?? "observation"
  );
}

export interface IncubationCheck {
  id: string;
  /** The question a steward must be able to answer with evidence. */
  question: string;
  /** Whether the declared reality currently answers it. Derived, never asserted. */
  satisfied: boolean;
  /** What is missing, when it is not satisfied. */
  gap?: string;
}

export interface IncubationStep {
  phase: IncubationPhase;
  stages: IncubationStage[];
  /** One line: what this phase is for. */
  purpose: string;
  /** What the steward actually does here. */
  activities: string[];
  /** What exists at the end that did not exist at the start. Never a schema. */
  artefacts: string[];
  /** What must already be true to enter this phase. */
  entry: string;
  /** The evidence required to leave. Never a date. */
  exitTest: string;
  /** The failure this phase exists to prevent. */
  guards: string;
  /** Primitives this phase leans on. */
  leansOn: Primitive[];
  /** Derived readiness checks for this candidate at this phase. */
  checks: IncubationCheck[];
  /** 0–1 — proportion of checks satisfied. */
  readiness: number;
  status: "complete" | "active" | "blocked" | "pending";
}

export interface IncubationWorkflow {
  candidateId: string;
  label: string;
  /** Where the identity actually stands, derived — not claimed. */
  stage: IncubationStage;
  phase: IncubationPhase;
  steps: IncubationStep[];
  /** 0–1 progress across the eight rungs. */
  progress: number;
  /** Whether the current phase's exit test is answered. */
  canAdvance: boolean;
  /** Why it cannot, when it cannot. */
  blockers: string[];
  /** The next rung, or null when it has run the ladder. */
  nextStage: IncubationStage | null;
  /** The single next action a steward should take. */
  nextAction: string;
  originHubIds: string[];
}

interface PhaseSpec {
  purpose: string;
  activities: string[];
  artefacts: string[];
  entry: string;
  exitTest: string;
  guards: string;
  leansOn: Primitive[];
  checks: (c: HubCandidate) => IncubationCheck[];
}

const PHASE_SPEC: Record<IncubationPhase, PhaseSpec> = {
  observation: {
    purpose:
      "Watch the identity without owning it. Observation creates nothing and commits to nothing.",
    activities: [
      "Record each hub that points at this identity, and where it points from",
      "Distinguish a boundary admission from a mere relationship edge",
      "Name the identity in reality's language, not the software's",
      "Resist proposing a registry, a console or a schema",
    ],
    artefacts: [
      "A named identity",
      "A list of pointing hubs with provenance",
      "An explicit statement of what is still unknown",
    ],
    entry: "Two or more hubs point at the same identity, or one hub places it outside its boundary.",
    exitTest: "The identity can be described in one sentence that no existing hub is willing to own.",
    guards: "Premature ownership — a field being mistaken for a hub.",
    leansOn: ["relationship", "provenance", "place"],
    checks: (c) => [
      {
        id: "convergence",
        question: "Do at least two hubs independently point at this identity?",
        satisfied: c.originHubIds.length >= 2,
        gap: c.originHubIds.length >= 2 ? undefined : "Only one hub points here; a single pointer is a boundary, not a convergence.",
      },
      {
        id: "named",
        question: "Is the identity stated as something real rather than as a feature?",
        satisfied: Boolean(c.constitutional.identity),
        gap: c.constitutional.identity ? undefined : "No identity sentence has been written.",
      },
      {
        id: "evidence",
        question: "Is the pointing recorded with its origin?",
        satisfied: c.evidence.length > 0,
        gap: c.evidence.length ? undefined : "No evidence recorded — this is intuition, not observation.",
      },
    ],
  },
  recording: {
    purpose:
      "Give the observation a durable memory: what is happening to this identity, and where those events are currently being misfiled.",
    activities: [
      "Trace the events already being emitted about this identity under another hub's prefix",
      "Record where the identity's continuity is currently borrowed from",
      "Attach provenance to every claim; separate witnessed fact from derived reading",
      "Map the relationships it already maintains without being asked",
    ],
    artefacts: [
      "A misfiled-event register",
      "A borrowed-continuity statement",
      "A first relationship map",
    ],
    entry: "The identity survived observation without being absorbed by a pointing hub.",
    exitTest: "Every claim about the identity resolves to a witness, and its relationships are drawn.",
    guards: "Derived readings hardening into facts before anyone notices.",
    leansOn: ["event", "provenance", "time", "relationship"],
    checks: (c) => [
      {
        id: "events",
        question: "Are the events currently being misfiled against another identity known?",
        satisfied: Boolean(c.constitutional.events),
        gap: c.constitutional.events ? undefined : "No event trace — nothing is known to be happening to this identity.",
      },
      {
        id: "continuity",
        question: "Is it known where this identity's continuity is presently borrowed from?",
        satisfied: Boolean(c.constitutional.continuity),
        gap: c.constitutional.continuity ? undefined : "Continuity source unstated.",
      },
      {
        id: "provenance",
        question: "Does the evidence carry more than one independent origin?",
        satisfied: c.evidence.length >= 2,
        gap: c.evidence.length >= 2 ? undefined : "A single origin cannot corroborate itself.",
      },
    ],
  },
  modelling: {
    purpose:
      "Build the cheapest model that explains the recorded reality — and keep the competing model alive beside it.",
    activities: [
      "Draft a provisional Core: identity, purpose, stewardship, boundaries",
      "Hold competing structural hypotheses in superposition rather than choosing early",
      "State the irreducible responsibilities no existing hub will accept",
      "Declare the continuity horizon this identity must survive",
    ],
    artefacts: [
      "A provisional Core (Reality + Policy only)",
      "At least two competing structural hypotheses",
      "A declared continuity horizon",
    ],
    entry: "The identity's events and relationships are recorded with provenance.",
    exitTest: "A provisional Core exists that a sceptical steward can attack.",
    guards: "Elegant abstraction outrunning recorded reality.",
    leansOn: ["registry", "intent", "time"],
    checks: (c) => [
      {
        id: "stewardship-answer",
        question: "Is there an answer to who would be accountable end to end?",
        satisfied: Boolean(c.constitutional.stewardship),
        gap: c.constitutional.stewardship ? undefined : "No accountable party named — this is a field, not a hub.",
      },
      {
        id: "relation",
        question: "Is its relation to the ecosystem specific rather than 'adjacent'?",
        satisfied: c.relation !== "adjacent" && c.relation !== "frontier",
        gap: c.relation === "adjacent" || c.relation === "frontier"
          ? "Relation is still generic; the model does not yet say how it attaches."
          : undefined,
      },
      {
        id: "signal",
        question: "Is the stewardship signal strong enough to justify modelling effort?",
        satisfied: c.stewardshipScore >= 0.4,
        gap: c.stewardshipScore >= 0.4 ? undefined : "Signal below 0.40 — model later, keep observing.",
      },
    ],
  },
  challenge: {
    purpose:
      "Attempt to destroy the candidate. A hub that cannot survive the Gauntlet is a Projection, and should be recorded as one.",
    activities: [
      "Run the Five-Gate Gauntlet: Removability, Regeneration, Independent Rediscovery, Universality, Irreducible Responsibility",
      "Attempt to regenerate the whole candidate from the eight ratified primitives",
      "Try to hand every responsibility to an existing hub and see which one is refused",
      "Refine or demote — demotion is a successful outcome, not a failure",
    ],
    artefacts: [
      "A Gauntlet result with reasoning",
      "Either a refined Core or a recorded demotion to Projection",
    ],
    entry: "A provisional Core exists.",
    exitTest: "At least one responsibility provably cannot be delegated to any existing hub.",
    guards: "Candidate inflation — a hundred hubs and no stewards.",
    leansOn: ["capability", "registry", "relationship"],
    checks: (c) => [
      {
        id: "irreducible",
        question: "Is at least one responsibility refused by every existing hub?",
        satisfied: c.evidence.some((e) => /outside|boundary|refus|not own/i.test(e)),
        gap: c.evidence.some((e) => /outside|boundary|refus|not own/i.test(e))
          ? undefined
          : "No hub has admitted this lies outside its boundary — Gate 5 unproven.",
      },
      {
        id: "rediscovery",
        question: "Was this identity rediscovered independently by unrelated hubs?",
        satisfied: c.originHubIds.length >= 3,
        gap: c.originHubIds.length >= 3 ? undefined : "Fewer than three independent rediscoveries.",
      },
      {
        id: "strength",
        question: "Does the signal hold under scrutiny (score ≥ 0.6)?",
        satisfied: c.stewardshipScore >= 0.6,
        gap: c.stewardshipScore >= 0.6 ? undefined : "Signal weakens under weighting; keep it in challenge.",
      },
    ],
  },
  stewardship: {
    purpose:
      "Appoint an accountable steward and let the hub earn runtime surface one registry at a time.",
    activities: [
      "Name the accountable steward before any table exists",
      "Ratify the Core; declare coherence measures and open frontiers",
      "Birth the first registry through the normal birth pattern",
      "Publish events under the hub's own prefix and stop the misfiling",
      "Expand only after coherence measures hold",
    ],
    artefacts: [
      "A ratified Core with a named steward",
      "One live registry with its own event prefix",
      "Coherence measures under observation",
    ],
    entry: "The candidate survived the Gauntlet with at least one irreducible responsibility.",
    exitTest: "Coherence measures hold while the hub's scope grows — Steward's First Law satisfied.",
    guards: "Expansion outrunning understanding.",
    leansOn: ["capability", "registry", "event", "intent"],
    checks: (c) => [
      {
        id: "steward-named",
        question: "Is a specific accountable party named, not a role in the abstract?",
        satisfied: false,
        gap: "No steward is appointed. Appointment is a human act; Atlas will not infer one.",
      },
      {
        id: "prefix",
        question: "Does the identity have its own event prefix?",
        satisfied: false,
        gap: "Events still emit under a pointing hub's prefix.",
      },
      {
        id: "score",
        question: "Does convergence justify permanent constitutional continuity?",
        satisfied: c.stewardshipScore >= 0.7,
        gap: c.stewardshipScore >= 0.7 ? undefined : "Convergence has not reached stewardship strength.",
      },
    ],
  },
};

/** The rung reached is the last stage of the last phase whose checks all pass. */
function deriveStage(steps: Omit<IncubationStep, "status">[]): IncubationStage {
  let reached: IncubationStage = "observe";
  for (const step of steps) {
    if (step.readiness < 1) break;
    reached = step.stages[step.stages.length - 1]!;
  }
  return reached;
}

export function buildWorkflow(candidate: HubCandidate): IncubationWorkflow {
  const bare = PHASE_ORDER.map((phase) => {
    const spec = PHASE_SPEC[phase];
    const checks = spec.checks(candidate);
    const readiness = checks.length
      ? checks.filter((c) => c.satisfied).length / checks.length
      : 0;
    return {
      phase,
      stages: PHASE_STAGES[phase],
      purpose: spec.purpose,
      activities: spec.activities,
      artefacts: spec.artefacts,
      entry: spec.entry,
      exitTest: spec.exitTest,
      guards: spec.guards,
      leansOn: spec.leansOn,
      checks,
      readiness,
    };
  });

  const stage = deriveStage(bare);
  const phase = phaseOfStage(stage);
  const activeIndex = bare.findIndex((s) => s.readiness < 1);
  const currentIndex = activeIndex === -1 ? bare.length - 1 : activeIndex;

  const steps: IncubationStep[] = bare.map((s, i) => ({
    ...s,
    status:
      s.readiness === 1
        ? "complete"
        : i === currentIndex
          ? s.readiness === 0
            ? "blocked"
            : "active"
          : "pending",
  }));

  const current = steps[currentIndex]!;
  const blockers = current.checks.filter((c) => !c.satisfied).map((c) => c.gap!).filter(Boolean);
  const stageIndex = INCUBATION_STAGES.indexOf(stage);
  const nextStage = INCUBATION_STAGES[stageIndex + 1] ?? null;

  return {
    candidateId: candidate.id,
    label: candidate.label,
    stage,
    phase: activeIndex === -1 ? "stewardship" : phaseOfStage(current.stages[0]!),
    steps,
    progress: (stageIndex + 1) / INCUBATION_STAGES.length,
    canAdvance: blockers.length === 0,
    blockers,
    nextStage,
    nextAction: blockers.length
      ? `Close: ${blockers[0]}`
      : `Advance to ${nextStage ?? "expand"} — ${PHASE_LABEL[phase]} exit test is answered.`,
    originHubIds: candidate.originHubIds,
  };
}

/** Workflows for every discovered candidate, most advanced first. */
export function incubationQueue(): IncubationWorkflow[] {
  return discoverCandidates()
    .map(buildWorkflow)
    .sort((a, b) => b.progress - a.progress || b.steps.length - a.steps.length);
}

export interface IncubationSummary {
  total: number;
  byPhase: Record<IncubationPhase, number>;
  advanceable: number;
  /** Candidates sitting at observe with no movement possible — the honest backlog. */
  stalled: number;
  /** Hubs already declared at each rung, for scale comparison. */
  declaredByStage: Record<string, number>;
}

export function incubationSummary(queue = incubationQueue()): IncubationSummary {
  const byPhase = Object.fromEntries(PHASE_ORDER.map((p) => [p, 0])) as Record<IncubationPhase, number>;
  for (const w of queue) byPhase[w.phase] += 1;
  const declaredByStage: Record<string, number> = {};
  for (const c of HUB_CORES) declaredByStage[c.maturity] = (declaredByStage[c.maturity] ?? 0) + 1;
  return {
    total: queue.length,
    byPhase,
    advanceable: queue.filter((w) => w.canAdvance).length,
    stalled: queue.filter((w) => w.stage === "observe" && !w.canAdvance).length,
    declaredByStage,
  };
}
