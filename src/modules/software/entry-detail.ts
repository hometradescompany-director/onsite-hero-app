// Software Hub — read-only detail resolution for a single registry entry.
//
// Derived strictly from the declared registry arrays and the declared
// relations. Nothing here writes, emits or infers new authority.
import {
  AGENTS,
  ALL_NODES,
  CHANGES,
  CONSTRAINTS,
  DECISIONS,
  DEPENDENCIES,
  DEPLOYMENTS,
  ENVIRONMENTS,
  EVENTS,
  MODULES,
  OBSERVATIONS,
  PRODUCTS,
  QUESTIONS,
  REPOSITORIES,
  nodeLabel,
  relationsFor,
} from "./registry";
import { findSearchItem, type SoftwareSearchItem } from "./search";
import type {
  Product,
  Repository,
  SoftwareEvent,
  SoftwareNode,
  SoftwareObservation,
  SoftwareRelation,
} from "./types";

export interface RelationView extends SoftwareRelation {
  direction: "outgoing" | "incoming";
  otherId: string;
  otherLabel: string;
  otherHref: string;
}

export interface SoftwareEntryDetail {
  item: SoftwareSearchItem;
  /** The declared record itself, rendered as read-only key/value pairs. */
  record: Record<string, unknown>;
  relations: RelationView[];
  relatedProducts: Product[];
  relatedRepositories: Repository[];
  relatedModules: SoftwareNode[];
  evidence: {
    events: SoftwareEvent[];
    observations: SoftwareObservation[];
    decisions: typeof DECISIONS;
    changes: typeof CHANGES;
    questions: typeof QUESTIONS;
    constraints: typeof CONSTRAINTS;
  };
}

const RECORD_SOURCES: Array<{ rows: readonly { id: string }[] }> = [
  { rows: PRODUCTS },
  { rows: REPOSITORIES },
  { rows: MODULES },
  { rows: DEPENDENCIES },
  { rows: ENVIRONMENTS },
  { rows: DEPLOYMENTS },
  { rows: DECISIONS },
  { rows: CONSTRAINTS },
  { rows: EVENTS },
  { rows: OBSERVATIONS },
  { rows: AGENTS },
  { rows: CHANGES },
  { rows: QUESTIONS },
];

function rawRecord(id: string): Record<string, unknown> | undefined {
  for (const source of RECORD_SOURCES) {
    const found = source.rows.find((row) => row.id === id);
    if (found) return found as unknown as Record<string, unknown>;
  }
  return undefined;
}

function hrefFor(id: string): string {
  return `/more/software/entry/${encodeURIComponent(id)}`;
}

function mentions(values: unknown[], id: string): boolean {
  return values.some((value) => {
    if (typeof value === "string") return value === id;
    if (Array.isArray(value)) return value.includes(id);
    return false;
  });
}

export function resolveSoftwareEntry(id: string): SoftwareEntryDetail | undefined {
  const item = findSearchItem(id);
  const record = rawRecord(id);
  if (!item || !record) return undefined;

  const relations: RelationView[] = relationsFor(id).map((relation) => {
    const direction = relation.from === id ? "outgoing" : "incoming";
    const otherId = direction === "outgoing" ? relation.to : relation.from;
    return {
      ...relation,
      direction,
      otherId,
      otherLabel: nodeLabel(otherId),
      otherHref: hrefFor(otherId),
    };
  });

  const linkedIds = new Set(relations.map((relation) => relation.otherId));
  linkedIds.add(id);
  const nodeRecord = record as Record<string, unknown>;
  if (typeof nodeRecord.productId === "string") linkedIds.add(nodeRecord.productId);
  if (typeof nodeRecord.repositoryId === "string") linkedIds.add(nodeRecord.repositoryId);
  for (const key of ["repositoryIds", "moduleIds", "usedBy", "connectedRepositoryIds"]) {
    const value = nodeRecord[key];
    if (Array.isArray(value)) value.forEach((v) => typeof v === "string" && linkedIds.add(v));
  }

  const relatedProducts = PRODUCTS.filter((p) => p.id !== id && linkedIds.has(p.id));
  const relatedRepositories = REPOSITORIES.filter((r) => r.id !== id && linkedIds.has(r.id));
  const relatedModules = MODULES.filter((m) => m.id !== id && linkedIds.has(m.id));

  const events = EVENTS.filter((e) => e.subjectId === id || e.id === id);
  const observations = OBSERVATIONS.filter(
    (o) => o.subjectId === id || o.id === id || o.fromEventIds.includes(id),
  );
  const decisions = DECISIONS.filter(
    (d) =>
      d.id === id ||
      mentions([d.constraintIds, d.linkedEventIds, d.linkedObservationIds, d.evidence], id),
  );
  const changes = CHANGES.filter(
    (c) => c.id === id || c.repositoryId === id || c.decisionId === id || mentions([c.eventIds, c.observationIds], id),
  );
  const questions = QUESTIONS.filter((q) => q.id === id || q.aboutIds.includes(id));
  const constraints = CONSTRAINTS.filter((c) => c.id === id || c.constrains.includes(id));

  return {
    item,
    record,
    relations,
    relatedProducts,
    relatedRepositories,
    relatedModules,
    evidence: { events, observations, decisions, changes, questions, constraints },
  };
}

export function isKnownEntryId(id: string): boolean {
  return Boolean(findSearchItem(id)) || ALL_NODES.some((node) => node.id === id);
}
