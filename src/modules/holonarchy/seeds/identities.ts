// Architecture identity register — the single derived index of what Atlas
// currently audits, plus the explicit seed-state records that qualify it.
//
// This is NOT a second truth store. Audited identities are DERIVED from
// `SUBJECTS` (src/modules/holonarchy/subjects.ts); seed states are derived
// from `SEED_REGISTER`. Nothing here is hand-duplicated, nothing creates
// storage or schema, and nothing grants runtime authority.
//
// Epistemic standing (`established` / `deferred` / …) stays distinct from
// typed absence (`Field`), consistent with the holonarchy types.

import { SUBJECTS } from "../subjects";
import type { ArchitectureSubject, EpistemicStanding, Field } from "../types";
import { absent } from "../types";
import { SEED_REGISTER } from "./register";
import { requiresSeedGuard, type SeedRecord } from "./types";

export const IDENTITY_REGISTER_NAME = "ArchitectureIdentityRegister" as const;
export const IDENTITY_REGISTER_VERSION = "v0.1" as const;

export interface ArchitectureIdentityRecord {
  /** Audited subject id, exactly as declared in SUBJECTS. */
  id: string;
  name: string;
  /** Present epistemic standing of the audited identity. */
  standing: EpistemicStanding;
  classification: ArchitectureSubject["currentClassification"];
  layer: ArchitectureSubject["layer"];
  /** Seed record ids that qualify this identity, or a typed absence. */
  seedStates: string[];
  /** Whether any qualifying seed record is presently deferred. */
  hasDeferredSuccessor: boolean;
  /** Observed implementation evidence carried over from a seed record. */
  observedImplementation: Field<string>;
}

/** Seed records whose aliases or id name this subject. */
function seedsForSubject(subject: ArchitectureSubject): SeedRecord[] {
  return SEED_REGISTER.filter(
    (s) => s.aliases.includes(subject.id) || s.id === `seed.${subject.id}`,
  );
}

/**
 * Every audited SUBJECTS identity, exactly once, in declaration order.
 * No identity may be added here that SUBJECTS does not audit.
 */
export const ARCHITECTURE_IDENTITY_REGISTER: readonly ArchitectureIdentityRecord[] = SUBJECTS.map(
  (subject) => {
    const seeds = seedsForSubject(subject);
    const implemented = seeds.find((s) => s.observedImplementation.kind === "known");
    const successors = seeds
      .map((s) => (s.successor.kind === "known" ? s.successor.value : undefined))
      .filter((v): v is string => Boolean(v));
    const deferredSuccessor = successors.some(
      (id) => {
        const successor = SEED_REGISTER.find((s) => s.id === id);
        return successor ? requiresSeedGuard(successor) : false;
      },
    );
    return {
      id: subject.id,
      name: subject.name,
      standing: subject.standing,
      classification: subject.currentClassification,
      layer: subject.layer,
      seedStates: seeds.map((s) => s.id),
      hasDeferredSuccessor:
        deferredSuccessor || seeds.some(requiresSeedGuard),
      observedImplementation: implemented
        ? implemented.observedImplementation
        : absent("not-yet-declared", "No seed record declares an observed implementation."),
    };
  },
);

export function identityById(id: string): ArchitectureIdentityRecord | undefined {
  return ARCHITECTURE_IDENTITY_REGISTER.find((r) => r.id === id);
}

/** Seed-state projection: every seed record with its present standing. */
export interface SeedStateRecord {
  id: string;
  standing: EpistemicStanding;
  /** Successor seed id, or a typed absence. */
  successor: Field<string>;
  /** Predecessor seed id, or a typed absence. */
  predecessor: Field<string>;
  guardedAsDeferred: boolean;
}

export const SEED_STATE_REGISTER: readonly SeedStateRecord[] = SEED_REGISTER.map((s) => ({
  id: s.id,
  standing: s.standing,
  successor: s.successor,
  predecessor: s.predecessor,
  guardedAsDeferred: requiresSeedGuard(s),
}));

export function seedState(id: string): SeedStateRecord | undefined {
  return SEED_STATE_REGISTER.find((s) => s.id === id);
}

/** Read-only self-check: the register must mirror SUBJECTS exactly. */
export function identityRegisterViolations(): string[] {
  const problems: string[] = [];
  const ids = ARCHITECTURE_IDENTITY_REGISTER.map((r) => r.id);
  const subjectIds = SUBJECTS.map((s) => s.id);
  for (const id of subjectIds) {
    if (ids.filter((x) => x === id).length !== 1) {
      problems.push(`audited identity ${id} is not represented exactly once`);
    }
  }
  for (const id of ids) {
    if (!subjectIds.includes(id)) problems.push(`phantom audited identity ${id}`);
  }
  return problems;
}
