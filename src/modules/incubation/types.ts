// Incubation Protocol v1.0 — types.
//
// The protocol (mem/protocols/incubation.md) is governance: it decides whether
// work may happen at all, before any module decides what the work is. Nothing
// here stores, fetches, or acts. It only returns a judgement about proposed
// work — the same posture as src/modules/constitution.

/** Which posture Atlas is in. Declared, never inferred from activity. */
export type Posture = "incubation" | "operations";

/** The six conditions that force incubation when any of them is true. */
export type TriggerId =
  | "abstraction_replacement"
  | "naming_collision"
  | "architecture_outpacing_implementation"
  | "pattern_still_evolving"
  | "multiple_valid_paths"
  | "fundamental_or_transitional_unknown";

export interface TriggerDefinition {
  id: TriggerId;
  label: string;
  /** The question a steward must answer honestly. */
  question: string;
}

/** What a proposed piece of work actually does. */
export type WorkKind =
  // Permitted during incubation — compression, not expansion.
  | "rename"
  | "merge"
  | "split"
  | "remove"
  | "challenge"
  | "observe"
  | "discover_invariant"
  // Forbidden during incubation without an explicit human override.
  | "new_feature"
  | "new_module"
  | "new_table"
  | "new_route"
  | "new_registry"
  | "optimise";

export interface ProposedWork {
  kind: WorkKind | string;
  /** Short description, echoed back in the reason. */
  summary?: string;
  /** Paths, tables or registries the work would touch. Advisory only. */
  touches?: string[];
  /** A human has explicitly overridden the protocol for this work. */
  override?: boolean;
}

export interface WorkVerdict {
  posture: Posture;
  allowed: boolean;
  /** True when a human override would be required to proceed. */
  requiresOverride: boolean;
  firedTriggers: TriggerId[];
  /** Plain-language reason, safe to show a human. */
  reason: string;
}

/** One of the five exit criteria, with the evidence behind the claim. */
export interface ExitCriterion {
  id: string;
  claim: string;
  satisfied: boolean;
  /** Why it is (or is not) satisfied. Required either way. */
  evidence: string;
}

export interface ExitReadiness {
  ready: boolean;
  satisfiedCount: number;
  total: number;
  outstanding: ExitCriterion[];
}

/** The declared state the evaluator reads. Edited deliberately, like doctrine. */
export interface IncubationState {
  posture: Posture;
  /** Which triggers a steward currently declares active, and why. */
  activeTriggers: Array<{ id: TriggerId; note: string }>;
  exitCriteria: ExitCriterion[];
  /** When this declaration was last reviewed by a human. */
  declaredAt: string;
}
