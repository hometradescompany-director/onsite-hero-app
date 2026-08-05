// Incubation Protocol v1.0 — the evaluator.
//
// Pure functions only. Given the declared state and a proposed piece of work,
// answer: may this happen now, and if not, why not.
//
// Fails closed: an unrecognised work kind is treated as building, not as
// compression. "Waiting is a valid action."

import type {
  ExitCriterion,
  ExitReadiness,
  IncubationState,
  Posture,
  ProposedWork,
  TriggerDefinition,
  TriggerId,
  WorkKind,
  WorkVerdict,
} from "./types";

export const TRIGGERS: TriggerDefinition[] = [
  {
    id: "abstraction_replacement",
    label: "A new abstraction replaces several older ones",
    question: "Has one new idea just absorbed the responsibilities of two or more older ones?",
  },
  {
    id: "naming_collision",
    label: "Multiple naming collisions",
    question: "Does the same word now mean more than one thing across modules?",
  },
  {
    id: "architecture_outpacing_implementation",
    label: "Architecture changing faster than implementation",
    question: "Are there more declared structures than working ones?",
  },
  {
    id: "pattern_still_evolving",
    label: "Underlying pattern still evolving",
    question: "Has the shape of this idea changed in the last few sessions?",
  },
  {
    id: "multiple_valid_paths",
    label: "Multiple valid architectural paths remain",
    question: "Could a competent steward reasonably choose a different structure?",
  },
  {
    id: "fundamental_or_transitional_unknown",
    label: "Fundamental or transitional is unknown",
    question: "Is it still unclear whether this abstraction is permanent or a stepping stone?",
  },
];

export function triggerLabel(id: TriggerId): string {
  return TRIGGERS.find((t) => t.id === id)?.label ?? id;
}

/** Compression work — permitted during incubation. */
export const PERMITTED_DURING_INCUBATION: ReadonlyArray<WorkKind> = [
  "rename",
  "merge",
  "split",
  "remove",
  "challenge",
  "observe",
  "discover_invariant",
];

/** Expansion work — forbidden during incubation without an explicit override. */
export const FORBIDDEN_DURING_INCUBATION: ReadonlyArray<WorkKind> = [
  "new_feature",
  "new_module",
  "new_table",
  "new_route",
  "new_registry",
  "optimise",
];

export const WORK_KIND_LABEL: Record<WorkKind, string> = {
  rename: "Rename",
  merge: "Merge",
  split: "Split",
  remove: "Remove",
  challenge: "Challenge an assumption",
  observe: "Observe",
  discover_invariant: "Discover an invariant",
  new_feature: "New feature",
  new_module: "New module",
  new_table: "New table",
  new_route: "New route",
  new_registry: "New registry",
  optimise: "Optimise",
};

export function isCompression(kind: string): kind is WorkKind {
  return (PERMITTED_DURING_INCUBATION as ReadonlyArray<string>).includes(kind);
}

/** Which declared triggers are currently firing. */
export function firedTriggers(state: IncubationState): TriggerId[] {
  return state.activeTriggers.map((t) => t.id);
}

/**
 * The effective posture. A declared "operations" posture is overridden back to
 * incubation whenever any trigger is active — the protocol auto-enters, and a
 * stale declaration cannot silently unlock building.
 */
export function effectivePosture(state: IncubationState): Posture {
  return firedTriggers(state).length > 0 ? "incubation" : state.posture;
}

/**
 * Pure: may this proposed work proceed right now?
 */
export function evaluateProposedWork(
  work: ProposedWork,
  state: IncubationState,
): WorkVerdict {
  const posture = effectivePosture(state);
  const fired = firedTriggers(state);

  if (posture === "operations") {
    return {
      posture,
      allowed: true,
      requiresOverride: false,
      firedTriggers: fired,
      reason: "Operations phase — no trigger conditions are active.",
    };
  }

  if (isCompression(work.kind)) {
    return {
      posture,
      allowed: true,
      requiresOverride: false,
      firedTriggers: fired,
      reason: `Incubation permits ${WORK_KIND_LABEL[work.kind].toLowerCase()} — this is compression, not expansion.`,
    };
  }

  const known = (FORBIDDEN_DURING_INCUBATION as ReadonlyArray<string>).includes(work.kind);
  const what = known ? WORK_KIND_LABEL[work.kind as WorkKind].toLowerCase() : `unrecognised work ("${work.kind}")`;
  const because = fired.length
    ? `Active triggers: ${fired.map(triggerLabel).join("; ")}.`
    : "Incubation is declared.";
  const closing = known
    ? ""
    : " Unknown work kinds are treated as building — the protocol fails closed.";

  if (work.override) {
    return {
      posture,
      allowed: true,
      requiresOverride: true,
      firedTriggers: fired,
      reason: `Proceeding on an explicit human override during incubation (${what}). ${because}`,
    };
  }

  return {
    posture,
    allowed: false,
    requiresOverride: true,
    firedTriggers: fired,
    reason: `Incubation blocks ${what} until a human explicitly overrides. ${because}${closing}`,
  };
}

/** Pure: are the five exit criteria met? Evidence is required either way. */
export function evaluateExitReadiness(state: IncubationState): ExitReadiness {
  const outstanding: ExitCriterion[] = state.exitCriteria.filter((c) => !c.satisfied);
  return {
    ready: outstanding.length === 0 && firedTriggers(state).length === 0,
    satisfiedCount: state.exitCriteria.length - outstanding.length,
    total: state.exitCriteria.length,
    outstanding,
  };
}

/** What a steward may do right now, in plain words. */
export function permittedNow(state: IncubationState): WorkKind[] {
  return effectivePosture(state) === "operations"
    ? [...PERMITTED_DURING_INCUBATION, ...FORBIDDEN_DURING_INCUBATION]
    : [...PERMITTED_DURING_INCUBATION];
}

export function blockedNow(state: IncubationState): WorkKind[] {
  return effectivePosture(state) === "operations" ? [] : [...FORBIDDEN_DURING_INCUBATION];
}
