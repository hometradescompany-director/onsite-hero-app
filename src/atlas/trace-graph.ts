// Atlas — trace graph projection.
// A node's neighbourhood read as a graph rather than a list: the derivation
// spine that generated it (Core → … → node) on one axis, and the relationships
// it maintains fanned around it. Nothing here is stored — the graph is derived
// from the projection tree every time it is asked for, and every traceable
// point carries the node id needed to jump to that source's own panel.
import { describeNode, buildDerivationSnippet } from "@/atlas/projection-node-detail";
import type { ProjectionTree, ProjectionNodeKind } from "@/atlas/projection-tree";

export type TraceRole = "ancestor" | "focus" | "relation";

export interface TraceGraphNode {
  /** Stable key for React; equals nodeId when the target exists in this tree. */
  key: string;
  /** Target node id — present only when the panel can jump to it. */
  nodeId?: string;
  kind: ProjectionNodeKind;
  label: string;
  role: TraceRole;
  /** Why this node sits in the graph: the rule or the relationship. */
  detail: string;
  /** Relationship group name for relations ("Registries", "Systems", …). */
  group?: string;
  x: number;
  y: number;
}

export interface TraceGraphEdge {
  from: string;
  to: string;
  role: TraceRole;
}

export interface TraceGraph {
  width: number;
  height: number;
  nodes: TraceGraphNode[];
  edges: TraceGraphEdge[];
  focusKey: string;
  ancestorCount: number;
  relationCount: number;
}

const WIDTH = 320;
const HEIGHT = 260;
const FOCUS_X = 132;
const FOCUS_Y = HEIGHT / 2;

const GROUP_LABEL: Record<string, string> = {
  domains: "Domains",
  registries: "Registries",
  systems: "Systems",
  adjacentHubs: "Adjacent hubs",
};

/**
 * Derive the clickable trace graph for one node.
 * Ancestors descend the left edge in generation order; relationships fan out
 * to the right in a fixed arc so the layout stays stable between selections.
 */
export function buildTraceGraph(tree: ProjectionTree, nodeId: string): TraceGraph | undefined {
  const detail = describeNode(tree, nodeId);
  const snippet = buildDerivationSnippet(tree, nodeId);
  if (!detail || !snippet) return undefined;

  const nodes: TraceGraphNode[] = [];
  const edges: TraceGraphEdge[] = [];

  const ancestors = snippet.chain.filter((step) => step.id !== nodeId);
  const spacing = ancestors.length > 1 ? (HEIGHT - 64) / (ancestors.length - 1) : 0;

  ancestors.forEach((step, i) => {
    nodes.push({
      key: step.id,
      nodeId: step.id,
      kind: step.kind,
      label: step.label,
      role: "ancestor",
      detail: step.derivation,
      x: 34,
      y: ancestors.length > 1 ? 32 + i * spacing : FOCUS_Y,
    });
    const prev = ancestors[i - 1];
    edges.push({ from: prev ? prev.id : step.id, to: step.id, role: "ancestor" });
  });
  if (ancestors.length) {
    edges.push({ from: ancestors[ancestors.length - 1]!.id, to: nodeId, role: "ancestor" });
  }

  nodes.push({
    key: nodeId,
    nodeId,
    kind: detail.node.kind,
    label: detail.node.label,
    role: "focus",
    detail: detail.owns ?? detail.derivation,
    x: FOCUS_X,
    y: FOCUS_Y,
  });

  const relations = Object.entries(snippet.links).flatMap(([group, links]) =>
    links.map((l) => ({ ...l, group: GROUP_LABEL[group] ?? group })),
  );

  const arcTop = 26;
  const arcSpacing = relations.length > 1 ? (HEIGHT - arcTop * 2) / (relations.length - 1) : 0;

  relations.forEach((rel, i) => {
    const y = relations.length > 1 ? arcTop + i * arcSpacing : FOCUS_Y;
    // Bow the column outwards at the middle so edges stay readable.
    const bow = relations.length > 1 ? Math.sin((i / (relations.length - 1)) * Math.PI) : 1;
    const key = rel.nodeId ?? `${rel.group}:${rel.label}:${i}`;
    nodes.push({
      key,
      ...(rel.nodeId ? { nodeId: rel.nodeId } : {}),
      kind: kindForGroup(rel.group),
      label: rel.label,
      role: "relation",
      detail: rel.relation,
      group: rel.group,
      x: WIDTH - 62 - bow * 22,
      y,
    });
    edges.push({ from: nodeId, to: key, role: "relation" });
  });

  return {
    width: WIDTH,
    height: HEIGHT,
    nodes,
    edges,
    focusKey: nodeId,
    ancestorCount: ancestors.length,
    relationCount: relations.length,
  };
}

function kindForGroup(group: string): ProjectionNodeKind {
  switch (group) {
    case "Domains":
      return "domain";
    case "Registries":
      return "registry";
    case "Systems":
      return "system";
    case "Adjacent hubs":
      return "adjacent-hub";
    default:
      return "frontier";
  }
}
