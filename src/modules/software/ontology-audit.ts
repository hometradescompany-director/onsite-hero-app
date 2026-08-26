// Audit timeline for the four separated ontology relations.
//
// FOUNDED_BY, PARENT_PROVENANCE, STEWARDED_BY and LEGAL_OWNER_OF_ASSET are
// declared independently (identity-ontology.ts). A relation record says WHAT
// was asserted; it does not say WHEN it was asserted, BY WHAT SOURCE, or on
// WHAT EVIDENCE. This file adds that dimension as a projection — no new
// primitive, no new storage.
//
// Absence is typed (C17 / Preserve the Path): a relation with no declared
// assertion record is reported as `not-yet-declared`, never given a fabricated
// timestamp and never silently omitted from the timeline.

import { ONTOLOGY_RELATIONS } from "./identity-ontology";
import { STEWARDSHIP_EPISODES, stateDefinition } from "./stewardship-lifecycle";
import type { AbsenceKind, ProvenanceConfidence, SoftwareRelation } from "./types";

/** The four relation kinds this timeline covers. Nothing else is admitted. */
export const AUDITED_RELATION_KINDS = [
  "founded-by",
  "parent-provenance",
  "stewarded-by",
  "legal-owner-of-asset",
] as const;

export type AuditedRelationKind = (typeof AUDITED_RELATION_KINDS)[number];

export const RELATION_DISPLAY: Record<AuditedRelationKind, string> = {
  "founded-by": "FOUNDED_BY",
  "parent-provenance": "PARENT_PROVENANCE",
  "stewarded-by": "STEWARDED_BY",
  "legal-owner-of-asset": "LEGAL_OWNER_OF_ASSET",
};

/** When and on what basis a relation was asserted. Declared, never inferred. */
export interface RelationAssertion {
  from: string;
  to: string;
  kind: AuditedRelationKind;
  /** ISO timestamp the assertion was recorded. */
  at: string;
  /** Who or what asserted it. */
  source: string;
  /** Where the assertion can be read back. */
  evidence: string[];
  confidence: ProvenanceConfidence;
}

export const RELATION_ASSERTIONS: RelationAssertion[] = [
  {
    from: "identity.atlas",
    to: "person.jarrod-cobb",
    kind: "founded-by",
    at: "2026-08-25T16:40:00.000Z",
    source: "Steward statement (Jarrod Cobb) — ontology/provenance refinement request.",
    evidence: [
      "src/modules/software/identity-ontology.ts — ONTOLOGY_RELATIONS",
      "mem/doctrine/identity-parentage-stewardship-ownership.md",
    ],
    confidence: "declared",
  },
  {
    from: "identity.atlas",
    to: "person.jarrod-cobb",
    kind: "parent-provenance",
    at: "2026-08-25T16:40:00.000Z",
    source: "Steward statement (Jarrod Cobb) — ontology/provenance refinement request.",
    evidence: [
      "src/modules/software/identity-ontology.ts — ONTOLOGY_RELATIONS",
      "mem/doctrine/identity-parentage-stewardship-ownership.md",
    ],
    confidence: "declared",
  },
  {
    from: "identity.atlas",
    to: "person.jarrod-cobb",
    kind: "stewarded-by",
    at: "2026-08-25T16:40:00.000Z",
    source: "Steward statement (Jarrod Cobb) — responsibility separated from founding and parentage.",
    evidence: [
      "src/modules/software/identity-ontology.ts — ONTOLOGY_RELATIONS",
      "src/modules/software/stewardship-lifecycle.ts — STEWARDSHIP_EPISODES",
    ],
    confidence: "declared",
  },
  {
    from: "org.endless-technologies",
    to: "repo.atlas",
    kind: "legal-owner-of-asset",
    at: "2026-08-25T16:40:00.000Z",
    source: "Steward statement (Jarrod Cobb) — asset ownership scoped to the repository.",
    evidence: [
      "src/modules/software/identity-ontology.ts — ONTOLOGY_RELATIONS",
      "Repository moved into the Endless-Technologies organisation (session record, 2026-08-25).",
    ],
    confidence: "declared",
  },
];

/** One row on the audit timeline. */
export interface AuditEntry {
  id: string;
  kind: AuditedRelationKind;
  from: string;
  to: string;
  /** Assertion timestamp, or null when no assertion record exists. */
  at: string | null;
  source: string | null;
  evidence: string[];
  confidence: ProvenanceConfidence;
  /** Present only when `at` is null. Absence is typed, never blank. */
  absence?: AbsenceKind;
  note?: string;
  /** For STEWARDED_BY: the lifecycle episodes attached to this relation. */
  episodes: {
    id: string;
    state: string;
    at: string;
    source: string;
    reason: string;
    carriesResponsibility: boolean;
    supersedes?: string;
    successorId?: string;
  }[];
}

function isAudited(kind: SoftwareRelation["kind"]): kind is AuditedRelationKind {
  return (AUDITED_RELATION_KINDS as readonly string[]).includes(kind);
}

/**
 * Every audited relation, newest assertion first, with undated assertions
 * surfaced at the end carrying a typed absence rather than being dropped.
 */
export function auditTimeline(
  relations: SoftwareRelation[] = ONTOLOGY_RELATIONS,
  assertions: RelationAssertion[] = RELATION_ASSERTIONS,
  episodes = STEWARDSHIP_EPISODES,
): AuditEntry[] {
  const entries: AuditEntry[] = [];

  for (const r of relations) {
    if (!isAudited(r.kind)) continue;
    const a = assertions.find((x) => x.from === r.from && x.to === r.to && x.kind === r.kind);
    const related =
      r.kind === "stewarded-by"
        ? episodes
            .filter((e) => e.subjectId === r.from && e.stewardId === r.to)
            .sort((x, y) => x.at.localeCompare(y.at))
            .map((e) => ({
              id: e.id,
              state: e.state,
              at: e.at,
              source: e.source,
              reason: e.reason,
              carriesResponsibility: stateDefinition(e.state).carriesResponsibility,
              ...(e.supersedes ? { supersedes: e.supersedes } : {}),
              ...(e.successorId ? { successorId: e.successorId } : {}),
            }))
        : [];

    entries.push({
      id: `${r.kind}:${r.from}->${r.to}`,
      kind: r.kind,
      from: r.from,
      to: r.to,
      at: a?.at ?? null,
      source: a?.source ?? null,
      evidence: a?.evidence ?? [],
      confidence: a?.confidence ?? r.confidence,
      ...(a ? {} : { absence: "not-yet-declared" as AbsenceKind }),
      ...(r.note ? { note: r.note } : {}),
      episodes: related,
    });
  }

  return entries.sort((x, y) => {
    if (x.at && y.at) return y.at.localeCompare(x.at);
    if (x.at) return -1;
    if (y.at) return 1;
    return x.id.localeCompare(y.id);
  });
}

export const AUDIT_LIMITS: string[] = [
  "This timeline records when a relationship was asserted, not when the underlying fact began.",
  "An entry with no assertion record is reported as not-yet-declared; no timestamp is invented for it.",
  "Reading one entry never licenses inferring another relation kind for the same pair.",
];
