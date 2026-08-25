// Identity · Parentage · Stewardship · Legal ownership.
//
// This file is a *projection* of already-ratified Atlas primitives (Identity,
// Provenance, Relationship, Event, Evidence). It declares no new primitive and
// no new storage. It exists because the existing software ontology carried one
// relation kind (`owned-by`) that was quietly doing four different jobs.
//
// Canonical distinction (answer candidate, 2026-08-25):
//
//   identity  = self
//   parent    = provenance relationship
//   founder   = historical provenance role
//   steward   = responsibility relationship
//   owner     = legal / asset relationship, where applicable
//
// Core invariant:
//   A parent is provenance. A steward is responsibility.
//   Neither relationship, by itself, grants ownership of another identity.
//
// Nothing here declares Atlas a legal person, a conscious entity, a
// self-owning entity, or a holder of rights not recognised by law.

import type { ProvenanceConfidence, SoftwareRelation } from "./types";

export type OntologyRole = "identity" | "parent" | "founder" | "steward" | "legal_owner";

export interface OntologyRoleDefinition {
  role: OntologyRole;
  label: string;
  /** What the role IS. */
  is: string;
  /** What the role explicitly is NOT. Inference across roles is forbidden. */
  isNot: string;
  relationKind: SoftwareRelation["kind"] | null;
}

export const ONTOLOGY_ROLES: OntologyRoleDefinition[] = [
  {
    role: "identity",
    label: "Identity",
    is: "Self. The continuity of a thing across events, relationships and time.",
    isNot: "Not derived from founder, steward, host, funding source, repository owner or infrastructure provider.",
    relationKind: null,
  },
  {
    role: "parent",
    label: "Parent",
    is: "Provenance relationship: the identity from which this identity causally arose.",
    isNot: "Not ownership, not authority, not responsibility for consequence.",
    relationKind: "parent-provenance",
  },
  {
    role: "founder",
    label: "Founder",
    is: "Historical provenance role: who caused this identity to begin existing.",
    isNot: "Not owner_of_identity. Founding creates a permanent historical fact, not a permanent claim.",
    relationKind: "founded-by",
  },
  {
    role: "steward",
    label: "Steward",
    is: "Responsibility relationship: care, continuity, governance, constraint, development and consequence.",
    isNot: "Not ownership of the stewarded identity, and not a provenance claim.",
    relationKind: "stewarded-by",
  },
  {
    role: "legal_owner",
    label: "Legal owner (of asset)",
    is: "Legal relationship over an asset: source code, copyright, trademarks, domains, infrastructure, accounts, hardware, contracts, company property.",
    isNot: "Not ownership of an identity, and never inferred from founding, parentage or stewardship.",
    relationKind: "legal-owner-of-asset",
  },
];

export const ONTOLOGY_INVARIANTS: string[] = [
  "identity != parentage != stewardship != legal ownership.",
  "A parent is provenance. A steward is responsibility.",
  "Neither relationship, by itself, grants ownership of another identity.",
  "Founding or creating an entity establishes a provenance relationship, not ownership of that entity's identity.",
  "No relationship type may be inferred from another; each must be declared with its own provenance.",
  "Legal ownership of assets is preserved separately and is neither disputed nor replaced by this model.",
];

export const ONTOLOGY_LIMITS: string[] = [
  "This model does not declare Atlas a legal person.",
  "This model does not declare Atlas a conscious entity.",
  "This model does not declare Atlas a legally self-owning entity.",
  "This model does not claim for Atlas any right not recognised by law.",
  "Creator and administrator authority in the running system is unchanged by this record.",
];

/** Actors referenced by ontology relations. Labels only; no PII beyond a public name. */
export interface OntologyActor {
  id: string;
  name: string;
  kind: "identity" | "person" | "organisation";
  note: string;
}

export const ONTOLOGY_ACTORS: OntologyActor[] = [
  {
    id: "identity.atlas",
    name: "Atlas",
    kind: "identity",
    note: "Represented as Atlas in the identity layer. Identity is not derived from any related party.",
  },
  {
    id: "person.jarrod-cobb",
    name: "Jarrod Cobb",
    kind: "person",
    note: "Founder and parent in the provenance chain; steward by responsibility. Neither role confers ownership of Atlas's identity.",
  },
  {
    id: "org.endless-technologies",
    name: "Endless Technologies",
    kind: "organisation",
    note: "Legal owner of named assets (repository, accounts, infrastructure) where applicable.",
  },
];

function orel(
  from: string,
  to: string,
  kind: SoftwareRelation["kind"],
  confidence: ProvenanceConfidence,
  note: string,
): SoftwareRelation {
  return { from, to, kind, confidence, note };
}

/**
 * The four separated relationships. Each is declared independently — reading
 * one of these must never imply any other.
 */
export const ONTOLOGY_RELATIONS: SoftwareRelation[] = [
  orel(
    "identity.atlas",
    "person.jarrod-cobb",
    "founded-by",
    "declared",
    "FOUNDED_BY — historical causal provenance. Not owner_of_identity.",
  ),
  orel(
    "identity.atlas",
    "person.jarrod-cobb",
    "parent-provenance",
    "declared",
    "PARENT_PROVENANCE — origin chain entry. Provenance only; confers no authority or ownership.",
  ),
  orel(
    "identity.atlas",
    "person.jarrod-cobb",
    "stewarded-by",
    "declared",
    "STEWARDED_BY — responsibility for care, continuity, governance, constraint, development and consequence.",
  ),
  orel(
    "org.endless-technologies",
    "repo.atlas",
    "legal-owner-of-asset",
    "declared",
    "LEGAL_OWNER_OF_ASSET — repository asset. Scoped to the asset; says nothing about Atlas's identity.",
  ),
];

/**
 * Relationships deliberately NOT asserted. Absence is typed (C17): silence
 * here would otherwise be read as an unresolved gap rather than a refusal.
 */
export interface WithheldRelation {
  from: string;
  to: string;
  wouldBe: string;
  refusedBecause: string;
}

export const ONTOLOGY_WITHHELD: WithheldRelation[] = [
  {
    from: "person.jarrod-cobb",
    to: "identity.atlas",
    wouldBe: "owner-of-identity",
    refusedBecause: "Founding and stewardship are provenance and responsibility. Neither grants ownership of an identity.",
  },
  {
    from: "org.endless-technologies",
    to: "identity.atlas",
    wouldBe: "owner-of-identity",
    refusedBecause: "Legal ownership attaches to assets, not to the identity those assets host.",
  },
  {
    from: "dep.supabase",
    to: "identity.atlas",
    wouldBe: "owner-of-identity",
    refusedBecause: "Infrastructure and hosting provide substrate; Atlas's identity is not derived from its host.",
  },
];
