// Cosmos audit links — pure.
//
// Every audit row names something real: a subject kind (registry), a pillar
// (domain), or an entity type. Those names already exist as bodies in the
// projection, so the audit drawer must be able to travel to them rather than
// merely print them. This module resolves a row's references into addressable
// bodies. It invents nothing: a reference that has no body yields no link.

import { findNode } from "./build";
import { focusPathFor, indexCosmos, type CosmosSearchEntry } from "./search";
import type { CosmosNode } from "./types";

export interface AuditSubjectRef {
  /** Registry / subject kind the row touched. */
  subjectKind?: string | null;
  /** Domain (pillar) the row was attributed to. */
  pillar?: string | null;
  /** Entity type from a permission check. */
  entityType?: string | null;
}

export interface AuditLink {
  /** Body id in the projection. */
  nodeId: string;
  /** Short human label, e.g. "photo" or "Operations". */
  label: string;
  /** What kind of thing this is, for the chip prefix. */
  kindLabel: "registry" | "domain";
}

const KIND_OF: Record<string, AuditLink["kindLabel"]> = {
  registry: "registry",
  belt: "registry",
  domain: "domain",
};

/** Candidate body ids for one reference value, most specific first. */
function candidateIds(ref: AuditSubjectRef): string[] {
  const ids: string[] = [];
  for (const subject of [ref.subjectKind, ref.entityType]) {
    if (!subject) continue;
    const bare = subject.includes(".") ? subject.split(".")[0] : subject;
    ids.push(`registry:${bare}`, `belt:${bare}`);
  }
  if (ref.pillar) ids.push(`domain:${ref.pillar}`);
  return ids;
}

/**
 * Resolve one audit row's references into bodies that actually exist on the
 * map. Deduped, ordered subject-first, capped so a row stays readable.
 */
export function auditLinksFor(
  root: CosmosNode,
  ref: AuditSubjectRef,
  limit = 3,
): AuditLink[] {
  const seen = new Set<string>();
  const out: AuditLink[] = [];

  for (const id of candidateIds(ref)) {
    if (seen.has(id) || out.length >= limit) continue;
    const node = findNode(root, id);
    if (!node) continue;
    seen.add(id);
    out.push({
      nodeId: node.id,
      label: node.label,
      kindLabel: KIND_OF[id.split(":")[0]] ?? "registry",
    });
  }

  return out;
}

/** Address book from body id to its focus path, so links can navigate. */
export function auditLinkIndex(root: CosmosNode): Map<string, CosmosSearchEntry> {
  return new Map(indexCosmos(root).map((entry) => [entry.node.id, entry]));
}

/** The path Cosmos should focus, plus the body to select, for a link. */
export function auditLinkTarget(
  index: Map<string, CosmosSearchEntry>,
  nodeId: string,
): { path: CosmosNode[]; node: CosmosNode } | null {
  const entry = index.get(nodeId);
  if (!entry) return null;
  return { path: focusPathFor(entry), node: entry.node };
}
