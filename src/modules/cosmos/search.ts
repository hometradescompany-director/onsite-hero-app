// Cosmos search — pure. Indexes every body in the projection so any
// planet/module, console (star system), domain (galaxy) or registry
// (moon / belt object) can be reached by name or ID.
//
// Cosmos owns no data, so search invents nothing: it only makes the
// existing projection addressable.

import type { CosmosKind, CosmosNode } from "./types";

export interface CosmosSearchEntry {
  node: CosmosNode;
  /** Ancestors from the universe down to (and including) the node. */
  path: CosmosNode[];
  /** Human trail, e.g. "Atlas · Operations · Jobs Console". */
  trail: string;
  /** Lowercased haystack used for matching. */
  haystack: string;
}

export interface CosmosSearchHit extends CosmosSearchEntry {
  score: number;
}

export const KIND_SEARCH_LABEL: Record<CosmosKind, string> = {
  universe: "Universe",
  galaxy: "Domain",
  system: "Console",
  planet: "Module",
  moon: "Registry",
  belt: "Registry · unowned",
  star: "Software identity",
};

/** Flatten the projection into an addressable index. */
export function indexCosmos(root: CosmosNode): CosmosSearchEntry[] {
  const out: CosmosSearchEntry[] = [];

  const walk = (node: CosmosNode, ancestors: CosmosNode[]) => {
    const path = [...ancestors, node];
    out.push({
      node,
      path,
      trail: path.slice(0, -1).map((n) => n.label).join(" · "),
      haystack: [node.label, node.id, node.source, node.blurb, node.to ?? ""]
        .join(" ")
        .toLowerCase(),
    });
    node.children.forEach((child) => walk(child, path));
  };

  walk(root, []);
  return out;
}

/** Rank matches: exact ID, then label prefix, then label, then anywhere. */
function scoreEntry(entry: CosmosSearchEntry, query: string): number {
  const label = entry.node.label.toLowerCase();
  const id = entry.node.id.toLowerCase();
  // Registries are addressed as `registry:photo`; allow the bare kind too.
  const bareId = id.slice(id.lastIndexOf(":") + 1);

  if (id === query || bareId === query) return 100;
  if (label === query) return 90;
  if (label.startsWith(query)) return 80;
  if (bareId.startsWith(query)) return 70;
  if (label.includes(query)) return 60;
  if (id.includes(query)) return 50;
  if (entry.haystack.includes(query)) return 30;
  return 0;
}

export function searchCosmos(
  index: CosmosSearchEntry[],
  rawQuery: string,
  limit = 24,
): CosmosSearchHit[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return [];

  return index
    .filter((entry) => entry.node.kind !== "universe")
    .map((entry) => ({ ...entry, score: scoreEntry(entry, query) }))
    .filter((hit) => hit.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.node.label.length - b.node.label.length ||
        a.node.label.localeCompare(b.node.label),
    )
    .slice(0, limit);
}

/**
 * Where the map should sit to show a hit: the deepest ancestor that still
 * has children (a leaf moon is *shown inside* its planet, not descended into).
 */
export function focusPathFor(hit: CosmosSearchEntry): CosmosNode[] {
  const path = hit.path;
  const last = path[path.length - 1];
  return last.children.length > 0 ? path : path.slice(0, -1);
}
