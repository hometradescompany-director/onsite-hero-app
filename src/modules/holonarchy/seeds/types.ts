// Canonical deferred-seed projection — declarative types.
//
// This is a PROJECTION over records that already exist (mem/features/*,
// mem/doctrine/*, rehearsal hard stops, module presence in src/). It owns no
// truth, creates no storage, emits no event, and grants no authority. Deleting
// this folder changes nothing canonical.
//
// Typed absence is REUSED from the Software Hub ontology. No second absence
// language is introduced here. `deferred` / `unresolved_but_guarded` /
// `unknown` are STANDING, never absence.

import type { EpistemicStanding, EvidenceRef, Field } from "../types";

export const SEED_REGISTER_NAME = "DeferredSeedProjection" as const;
export const SEED_REGISTER_VERSION = "v0.1" as const;

/**
 * How the written seed record and the observed repository state relate.
 *
 * `divergent` is deliberately NOT a promotion, a merge, or a demotion. It
 * records only that two sources disagree and that no transition receipt was
 * found reconciling them. Resolving a divergence requires a human decision
 * actor; this projection may never resolve one by inference.
 */
export type SeedRuntimeAlignment =
  | "aligned_deferred"
  | "aligned_implemented"
  | "divergent"
  | "unknown";

/** The maximum runtime standing the seed record itself authorises. */
export type RuntimeCeiling =
  | "no_runtime"
  | "inspection_only"
  | "read_only_projection"
  | "bounded_implementation"
  | "unknown";

export interface SeedRecord {
  /** Stable identifier. Never reused, never renamed in place. */
  id: string;
  name: string;
  /**
   * Other strings the same seed is known by, including the exact literals used
   * by the rehearsal hard-stop guard.
   */
  aliases: string[];
  /** Where the seed is written down. At least one entry, always. */
  sourceRecords: EvidenceRef[];
  /** Epistemic standing of the SEED RECORD, not of any implementation. */
  standing: EpistemicStanding;
  /** What the record permits at runtime. Independent of what exists. */
  runtimeCeiling: RuntimeCeiling;
  /**
   * Observed implementation in the repository, or a typed absence. Presence of
   * code is evidence of code — never evidence of authorisation.
   */
  observedImplementation: Field<string>;
  alignment: SeedRuntimeAlignment;
  /** Prior seed this one descends from, or a typed absence. */
  predecessor: Field<string>;
  /** Successor seed/record, or a typed absence. Adjacency is not succession. */
  successor: Field<string>;
  /** Transition receipt authorising the current alignment, or typed absence. */
  transitionReceipt: Field<string>;
  notes: string;
}

/** A fail-closed standing. It does not claim that independent deferral doctrine exists. */
export function requiresSeedGuard(seed: Pick<SeedRecord, "standing">): boolean {
  return seed.standing === "deferred" || seed.standing === "unresolved_but_guarded";
}

/** Read-only coverage report against the rehearsal hard-stop guard. */
export interface SeedCoverageFinding {
  code:
    | "GUARD_LITERAL_NOT_IN_REGISTER"
    | "REGISTER_SEED_NOT_GUARDED"
    | "DIVERGENCE_WITHOUT_RECEIPT";
  seedOrLiteral: string;
  detail: string;
}
