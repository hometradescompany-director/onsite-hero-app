// Atlas — Projection Tree.
//
// A Core does not contain a hub's structure; it generates it. This module
// makes that generation visible: starting from one immutable Core, it derives
// — recursively, at call time — the domains that Core implies, the registries
// each domain must own, the systems those registries touch, and the adjacent
// hubs reality keeps pointing at beyond the boundary.
//
// Nothing here is authored. Every node carries the derivation that produced
// it, so a steward can dispute the reasoning rather than the picture.
// Projection only (see mem://doctrine/four-layers) — no storage, no events.

import { INDUSTRY_HUBS, getHub } from "./manifest";
import { getCore } from "./core";
import { discoverCandidates, projectHub } from "./genesis";
import type { IndustryHub } from "./types";

export type ProjectionNodeKind =
  | "core"
  | "domain"
  | "registry"
  | "system"
  | "frontier"
  | "adjacent-hub";

export interface ProjectionTreeNode {
  id: string;
  kind: ProjectionNodeKind;
  label: string;
  /** One line: what this identity owns. */
  owns?: string;
  /** Why the generation produced this node from its parent. */
  derivation: string;
  /** Short status/relationship badge. */
  badge?: string;
  /** Generation depth from the Core. */
  depth: number;
  children: ProjectionTreeNode[];
}

export interface ProjectionTree {
  hubId: string;
  root: ProjectionTreeNode;
  counts: Record<ProjectionNodeKind, number>;
  /** Deepest generation reached from the Core. */
  maxDepth: number;
}

function node(n: Omit<ProjectionTreeNode, "children"> & { children?: ProjectionTreeNode[] }): ProjectionTreeNode {
  return { ...n, children: n.children ?? [] };
}

/** Registry kinds declared by any hub — used to tell "known elsewhere" from "unowned". */
function universeOfKinds(): Set<string> {
  return new Set(INDUSTRY_HUBS.flatMap((h) => h.registries.map((r) => r.kind)));
}

/** Generation 3: the systems a registry touches, derived from its relationships. */
function systemsOf(
  hub: IndustryHub,
  kind: string,
  relatesTo: string[],
  universe: Set<string>,
  depth: number,
): ProjectionTreeNode[] {
  const own = new Set(hub.registries.map((r) => r.kind));
  return relatesTo.map((rel) => {
    const internal = own.has(rel);
    const elsewhere = !internal && universe.has(rel);
    return node({
      id: `${hub.id}:${kind}:sys:${rel}`,
      kind: "system",
      label: rel.replace(/_/g, " "),
      depth,
      badge: internal ? "internal" : elsewhere ? "shared" : "unowned",
      derivation: internal
        ? `Declared inside this hub, so the relationship closes without leaving the boundary.`
        : elsewhere
          ? `Another hub declares “${rel}”. The relationship crosses a boundary and needs a contract.`
          : `No hub declares “${rel}”. The relationship points at an identity nothing currently stewards.`,
    });
  });
}

/** Generation 2: registries a domain owns, from the consoles bound to it. */
function registriesOf(hub: IndustryHub, kinds: string[], universe: Set<string>, depth: number) {
  return kinds
    .map((kind) => hub.registries.find((r) => r.kind === kind))
    .filter((r): r is NonNullable<typeof r> => Boolean(r))
    .map((r) =>
      node({
        id: `${hub.id}:reg:${r.kind}`,
        kind: "registry",
        label: r.name,
        owns: r.description,
        badge: r.status,
        depth,
        derivation: `The domain cannot answer its questions without an identity that owns ${r.name.toLowerCase()}; it emits “${r.eventPrefix}*”.`,
        children: systemsOf(hub, r.kind, r.relatesTo, universe, depth + 1),
      }),
    );
}

/**
 * Build the recursive projection tree for one hub, from its Core outward.
 *
 * Core → Domains → Registries → Systems, plus the two generations that leave
 * the boundary entirely: unserved spine stages (systems with no owner) and
 * adjacent hubs discovered by Genesis.
 */
export function buildProjectionTree(hubId: string): ProjectionTree | undefined {
  const hub = getHub(hubId);
  if (!hub) return undefined;
  const core = getCore(hubId);
  const universe = universeOfKinds();

  // Generation 1 — domains. A domain is a Core responsibility made operable;
  // consoles are how a domain is entered, so they declare its membership.
  const domainIds = [...new Set(hub.consoles.map((c) => c.domainId))];
  const domains = domainIds.map((domainId) => {
    const consoles = hub.consoles.filter((c) => c.domainId === domainId);
    const kinds = [...new Set(consoles.flatMap((c) => c.registryKinds))];
    return node({
      id: `${hub.id}:dom:${domainId}`,
      kind: "domain",
      label: domainId.replace(/[-_]/g, " "),
      owns: consoles.map((c) => c.name).join(" · "),
      badge: `${consoles.length} console${consoles.length === 1 ? "" : "s"}`,
      depth: 1,
      derivation: `The Core is answerable for work in this direction, so it generates a domain entered through ${consoles.map((c) => c.name).join(", ")}.`,
      children: registriesOf(hub, kinds, universe, 2),
    });
  });

  // Generation 1 — spine stages no registry serves. Reality moves through
  // them, so they are systems without an owner rather than absent systems.
  const served = new Set(hub.registries.map((r) => r.spineStageId));
  const orphanStages = hub.spine
    .filter((s) => !served.has(s.id))
    .map((s) =>
      node({
        id: `${hub.id}:stage:${s.id}`,
        kind: "system",
        label: s.name,
        owns: s.owns,
        badge: "unregistered",
        depth: 1,
        derivation: `The spine passes through ${s.name}, but no registry owns it — its events (${s.emits.slice(0, 2).join(", ")}) have nowhere to land.`,
      }),
    );

  // Generation 1 — adjacent hubs. Genesis already derives these; here they are
  // shown as what they are: the next generation of the same Core.
  const candidates = discoverCandidates().filter((c) => c.originHubIds.includes(hub.id));
  const adjacent = candidates.map((c) =>
    node({
      id: `${hub.id}:adj:${c.id}`,
      kind: "adjacent-hub",
      label: c.label,
      badge: c.relation,
      owns: c.constitutional.identity,
      depth: 1,
      derivation: c.evidence[0] ?? "Reality keeps pointing at this identity from outside the boundary.",
      children: c.evidence.slice(1, 4).map((e, i) =>
        node({
          id: `${hub.id}:adj:${c.id}:ev${i}`,
          kind: "system",
          label: "evidence",
          depth: 2,
          derivation: e,
        }),
      ),
    }),
  );

  // Generation 1 — frontiers. The Core's own admitted unknowns; they generate
  // questions rather than structure, and are terminal by design.
  const frontiers = (core?.frontiers ?? []).map((f) =>
    node({
      id: `${hub.id}:frontier:${f.id}`,
      kind: "frontier",
      label: f.question,
      owns: f.resolves,
      badge: "unknown",
      depth: 1,
      derivation: f.obstruction,
    }),
  );

  const root = node({
    id: `${hub.id}:core`,
    kind: "core",
    label: core?.identity ?? hub.name,
    owns: core?.purpose ?? hub.tagline,
    badge: core?.maturity ?? hub.status,
    depth: 0,
    derivation: "The immutable reason this hub is constitutionally entitled to exist. Everything below is generated from it.",
    children: [...domains, ...orphanStages, ...adjacent, ...frontiers],
  });

  const counts: Record<ProjectionNodeKind, number> = {
    core: 0, domain: 0, registry: 0, system: 0, frontier: 0, "adjacent-hub": 0,
  };
  let maxDepth = 0;
  const walk = (n: ProjectionTreeNode) => {
    counts[n.kind] += 1;
    maxDepth = Math.max(maxDepth, n.depth);
    n.children.forEach(walk);
  };
  walk(root);

  return { hubId, root, counts, maxDepth };
}

/** Every hub's tree — the ecosystem generating itself in parallel. */
export function buildAllProjectionTrees(): ProjectionTree[] {
  return INDUSTRY_HUBS.map((h) => buildProjectionTree(h.id)).filter(
    (t): t is ProjectionTree => Boolean(t),
  );
}

/** Unowned systems across a tree — where generation outran stewardship. */
export function unownedSystems(tree: ProjectionTree): ProjectionTreeNode[] {
  const out: ProjectionTreeNode[] = [];
  const walk = (n: ProjectionTreeNode) => {
    if (n.kind === "system" && (n.badge === "unowned" || n.badge === "unregistered")) out.push(n);
    n.children.forEach(walk);
  };
  walk(tree.root);
  return out;
}

/** Sanity: projection count agreement between Genesis and the tree. */
export function projectionPressure(hubId: string): number {
  return projectHub(getHub(hubId)!).length;
}

// ---------------------------------------------------------------------------
// Search & filters.
//
// Finding is a Projection concern: filtering never mutates the generation, it
// only narrows what a steward is currently attending to. A node survives when
// it matches, and its ancestors survive because a generated identity is
// meaningless without the lineage that produced it.
// ---------------------------------------------------------------------------

export interface ProjectionFilter {
  /** Free text matched against label, owns, derivation and badge. */
  query?: string;
  /** Kinds to keep. Empty/undefined keeps every kind. */
  kinds?: ProjectionNodeKind[];
  /** Status badges to keep (live, shared, unowned, observe, …). */
  badges?: string[];
}

export interface FilteredProjectionTree extends ProjectionTree {
  /** Ids of nodes that matched directly, as opposed to surviving as lineage. */
  matchedIds: Set<string>;
  /** Ids that must be expanded for every match to be visible. */
  ancestorIds: Set<string>;
  /** True when no filter is applied. */
  unfiltered: boolean;
}

function matchesFilter(n: ProjectionTreeNode, f: ProjectionFilter): boolean {
  const q = f.query?.trim().toLowerCase();
  if (q) {
    const haystack = [n.label, n.owns, n.derivation, n.badge]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    if (!q.split(/\s+/).every((term) => haystack.includes(term))) return false;
  }
  if (f.kinds?.length && !f.kinds.includes(n.kind)) return false;
  if (f.badges?.length && !(n.badge && f.badges.includes(n.badge))) return false;
  return true;
}

/** Every distinct status badge present in a tree, for filter chips. */
export function badgesInTree(tree: ProjectionTree): string[] {
  const set = new Set<string>();
  const walk = (n: ProjectionTreeNode) => {
    if (n.badge) set.add(n.badge);
    n.children.forEach(walk);
  };
  walk(tree.root);
  return [...set].sort();
}

/**
 * Narrow a projection tree to the nodes a steward is looking for, keeping the
 * lineage of every match so the derivation path stays readable.
 */
export function filterProjectionTree(
  tree: ProjectionTree,
  filter: ProjectionFilter,
): FilteredProjectionTree {
  const active =
    Boolean(filter.query?.trim()) || Boolean(filter.kinds?.length) || Boolean(filter.badges?.length);

  const matchedIds = new Set<string>();
  const ancestorIds = new Set<string>();

  if (!active) {
    return { ...tree, matchedIds, ancestorIds, unfiltered: true };
  }

  const prune = (n: ProjectionTreeNode): ProjectionTreeNode | undefined => {
    const kids = n.children.map(prune).filter((c): c is ProjectionTreeNode => Boolean(c));
    const self = matchesFilter(n, filter);
    if (self) matchedIds.add(n.id);
    if (!self && kids.length === 0) return undefined;
    if (kids.length) ancestorIds.add(n.id);
    return { ...n, children: kids };
  };

  const rootKids = tree.root.children
    .map(prune)
    .filter((c): c is ProjectionTreeNode => Boolean(c));

  const root: ProjectionTreeNode = { ...tree.root, children: rootKids };

  const counts: Record<ProjectionNodeKind, number> = {
    core: 0, domain: 0, registry: 0, system: 0, frontier: 0, "adjacent-hub": 0,
  };
  let maxDepth = 0;
  const walk = (n: ProjectionTreeNode) => {
    counts[n.kind] += 1;
    maxDepth = Math.max(maxDepth, n.depth);
    n.children.forEach(walk);
  };
  walk(root);

  return { hubId: tree.hubId, root, counts, maxDepth, matchedIds, ancestorIds, unfiltered: false };
}
