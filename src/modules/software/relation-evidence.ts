// Machine-addressable evidence for relation assertions.
//
// RELATION_ASSERTIONS already carry careful prose sources and file-path evidence
// strings. Those are preserved untouched. What prose cannot do is be *resolved*:
// a reader cannot fetch "session record, 2026-08-25" and check it.
//
// This module adds an optional structured layer alongside the prose. Every
// reference is either a declared identifier or an explicit typed absence — no
// commit SHA, PR number, message id or document version is invented to fill a
// slot, and a missing identifier is recorded as missing rather than approximated.
//
// Invariant kept from ontology-audit.ts:
//   assertedAt  = when the claim was recorded
//   NOT         = when the underlying real-world relationship began
// The second is a separate, usually unknown, fact. It is never derived from the first.

import type { AbsenceKind } from "./types";
import { RELATION_ASSERTIONS, type AuditedRelationKind, type RelationAssertion } from "./ontology-audit";

export type EvidenceRefKind =
  | "commit-sha"
  | "repository-path"
  | "pull-request"
  | "message-event"
  | "document-version"
  | "session-record";

/** A resolvable identifier, or a typed statement that none exists. */
export type EvidenceRef =
  | { kind: EvidenceRefKind; available: true; identifier: string; locator?: string; note?: string }
  | { kind: EvidenceRefKind; available: false; absence: AbsenceKind; note: string };

export function ref(
  kind: EvidenceRefKind,
  identifier: string,
  locator?: string,
  note?: string,
): EvidenceRef {
  return {
    kind,
    available: true,
    identifier,
    ...(locator ? { locator } : {}),
    ...(note ? { note } : {}),
  };
}

/** Absence is typed. Nothing is fabricated to make a record look complete. */
export function noRef(kind: EvidenceRefKind, absence: AbsenceKind, note: string): EvidenceRef {
  return { kind, available: false, absence, note };
}

export interface RelationEvidence {
  from: string;
  to: string;
  kind: AuditedRelationKind;
  /** Who or what made the assertion. Null when no actor was recorded. */
  assertionActor: string | null;
  /** When the assertion was recorded. Distinct from when the fact began. */
  assertedAt: string;
  /**
   * When the underlying relationship actually began. Almost always unknown —
   * and stated as unknown rather than defaulted to `assertedAt`.
   */
  relationshipBegan: { known: false; absence: AbsenceKind; note: string } | { known: true; at: string };
  refs: EvidenceRef[];
}

const NOT_DECLARED: AbsenceKind = "not-yet-declared";

/**
 * Structured evidence for the declared assertions. Repository paths are
 * resolvable in this repository. Commit SHAs, PR ids and message ids are NOT
 * recorded because they were never captured at assertion time — represented as
 * unavailable, not guessed.
 */
export const RELATION_EVIDENCE: RelationEvidence[] = [
  {
    from: "identity.atlas",
    to: "person.jarrod-cobb",
    kind: "founded-by",
    assertionActor: "person.jarrod-cobb",
    assertedAt: "2026-08-25T16:40:00.000Z",
    relationshipBegan: {
      known: false,
      absence: NOT_DECLARED,
      note: "The date Atlas began existing as an identity has not been declared; it is not the assertion date.",
    },
    refs: [
      ref(
        "repository-path",
        "src/modules/software/identity-ontology.ts",
        "ONTOLOGY_RELATIONS — founded-by",
      ),
      ref("repository-path", "mem/doctrine/identity-parentage-stewardship-ownership.md"),
      noRef(
        "commit-sha",
        NOT_DECLARED,
        "No commit SHA was captured when the assertion was recorded; none is inferred from repository history.",
      ),
      noRef("pull-request", NOT_DECLARED, "The assertion was not made through a pull request."),
    ],
  },
  {
    from: "identity.atlas",
    to: "person.jarrod-cobb",
    kind: "parent-provenance",
    assertionActor: "person.jarrod-cobb",
    assertedAt: "2026-08-25T16:40:00.000Z",
    relationshipBegan: {
      known: false,
      absence: NOT_DECLARED,
      note: "Origin-chain start date not declared. Provenance order is known; its calendar date is not.",
    },
    refs: [
      ref(
        "repository-path",
        "src/modules/software/identity-ontology.ts",
        "ONTOLOGY_RELATIONS — parent-provenance",
      ),
      noRef("commit-sha", NOT_DECLARED, "Not captured at assertion time."),
      noRef("document-version", NOT_DECLARED, "Doctrine file is unversioned beyond repository history."),
    ],
  },
  {
    from: "identity.atlas",
    to: "person.jarrod-cobb",
    kind: "stewarded-by",
    assertionActor: "person.jarrod-cobb",
    assertedAt: "2026-08-25T16:40:00.000Z",
    relationshipBegan: {
      known: true,
      at: "2026-08-25T00:00:00.000Z",
    },
    refs: [
      ref(
        "repository-path",
        "src/modules/software/stewardship-lifecycle.ts",
        "STEWARDSHIP_EPISODES — stw.atlas.jarrod.2",
        "Lifecycle episode carries the standing; this reference resolves to it.",
      ),
      ref("repository-path", "src/modules/software/identity-ontology.ts", "ONTOLOGY_RELATIONS — stewarded-by"),
      noRef("commit-sha", NOT_DECLARED, "Not captured at assertion time."),
    ],
  },
  {
    from: "org.endless-technologies",
    to: "repo.atlas",
    kind: "legal-owner-of-asset",
    assertionActor: "person.jarrod-cobb",
    assertedAt: "2026-08-25T16:40:00.000Z",
    relationshipBegan: {
      known: false,
      absence: "status-unknown",
      note: "The repository was moved into the organisation during a working session; the exact transfer timestamp was not recorded.",
    },
    refs: [
      ref("repository-path", "src/modules/software/identity-ontology.ts", "ONTOLOGY_RELATIONS — legal-owner-of-asset"),
      noRef(
        "session-record",
        "provenance-lost",
        "The organisation transfer was reported in conversation; no exported audit event was retained.",
      ),
      noRef("commit-sha", NOT_DECLARED, "Ownership transfer is a platform action, not a commit."),
    ],
  },
];

export function evidenceFor(
  from: string,
  to: string,
  kind: AuditedRelationKind,
  evidence: RelationEvidence[] = RELATION_EVIDENCE,
): RelationEvidence | null {
  return evidence.find((e) => e.from === from && e.to === to && e.kind === kind) ?? null;
}

export interface EvidenceStrength {
  /** Count of resolvable identifiers. */
  resolvable: number;
  /** Count of explicitly typed absences. */
  declaredAbsent: number;
  /** True when at least one machine-addressable identifier exists. */
  machineAddressable: boolean;
}

export function evidenceStrength(e: RelationEvidence): EvidenceStrength {
  const resolvable = e.refs.filter((r) => r.available).length;
  return {
    resolvable,
    declaredAbsent: e.refs.length - resolvable,
    machineAddressable: resolvable > 0,
  };
}

/** Every declared prose assertion should have a structured counterpart. */
export function assertionsMissingEvidence(
  assertions: RelationAssertion[] = RELATION_ASSERTIONS,
  evidence: RelationEvidence[] = RELATION_EVIDENCE,
): RelationAssertion[] {
  return assertions.filter((a) => !evidenceFor(a.from, a.to, a.kind, evidence));
}

export const EVIDENCE_LIMITS: string[] = [
  "An identifier that was not captured is recorded as unavailable; none is reconstructed or approximated.",
  "assertedAt is when the claim was recorded. It is never read as the date the relationship began.",
  "Prose sources are retained: the structured layer sits alongside them and replaces nothing.",
  "A resolvable reference proves where a claim is written down, not that the claim is true.",
];
