// Atlas — Projection node detail.
//
// The tree shows that generation happened. This module explains a single
// generated node: the core fields it carries, the derivation rules that class
// of node obeys, and the links reality maintains from it to other generated
// identities (domains, registries, systems, adjacent hubs).
//
// Projection only (see mem://doctrine/four-layers). Nothing is authored here
// and nothing is stored — every field is derived at call time from the Core,
// the hub manifest and the tree that generated the node.

import { getHub } from "./manifest";
import { getCore } from "./core";
import { discoverCandidates } from "./genesis";
import type { ProjectionTree, ProjectionTreeNode, ProjectionNodeKind } from "./projection-tree";

export interface NodeField {
  label: string;
  value: string;
  /** Rendered as a monospace/registry-ish value rather than prose. */
  mono?: boolean;
}

export interface NodeLink {
  /** Target node id inside the same tree, when the target is generated here. */
  nodeId?: string;
  kind: ProjectionNodeKind;
  label: string;
  /** Why this link exists — relationships are first-class, never decoration. */
  relation: string;
}

export interface NodeDetail {
  node: ProjectionTreeNode;
  kindLabel: string;
  /** What this identity owns, in one line. */
  owns?: string;
  /** Core fields carried by the node. */
  fields: NodeField[];
  /** The rules that generate every node of this kind, in order of application. */
  rules: string[];
  /** This node's own derivation, restated as evidence. */
  derivation: string;
  links: {
    domains: NodeLink[];
    registries: NodeLink[];
    systems: NodeLink[];
    adjacentHubs: NodeLink[];
  };
}

const KIND_LABEL: Record<ProjectionNodeKind, string> = {
  core: "Core",
  domain: "Domain",
  registry: "Registry",
  system: "System",
  frontier: "Frontier",
  "adjacent-hub": "Adjacent hub",
};

/** Generation rules per kind — doctrine, not description. */
const RULES: Record<ProjectionNodeKind, string[]> = {
  core: [
    "A Core is declared once and never generated; everything below it is.",
    "A Core generates one domain per direction it is answerable for.",
    "A Core generates a system for every spine stage no registry owns.",
    "A Core generates an adjacent hub wherever reality points past its boundary.",
    "A Core generates a frontier for every unknown it admits to holding.",
  ],
  domain: [
    "A domain is a Core responsibility made operable — never a menu group.",
    "Consoles declare domain membership, because a console is how a domain is entered.",
    "A domain generates a registry for every kind its consoles surface.",
    "A domain owns no data; the registries beneath it do.",
  ],
  registry: [
    "A registry exists when an identity must persist, change and be answered for.",
    "Every registry declares one spine stage it primarily serves.",
    "Every registry emits under a single event prefix; state is never written silently.",
    "A registry generates a system for each relationship it maintains.",
  ],
  system: [
    "A system is a relationship crossing out of a registry, not a screen.",
    "Internal — the relationship closes inside this hub's boundary.",
    "Shared — another hub declares the kind; the crossing needs a contract.",
    "Unowned / unregistered — reality moves through it and nothing stewards it.",
  ],
  frontier: [
    "A frontier is an admitted unknown; it generates questions, not structure.",
    "A frontier is terminal by design — it may not grow children until it closes.",
    "A frontier closes only on evidence, never on assertion.",
  ],
  "adjacent-hub": [
    "An adjacent hub is proposed only when it can answer identity, continuity, events and stewardship.",
    "Evidence must originate outside the boundary of the hub that noticed it.",
    "Discovery is not promotion — every candidate enters at observe and creates nothing.",
  ],
};

interface ParsedId {
  hubId: string;
  registryKind?: string;
  domainId?: string;
  systemKind?: string;
  candidateId?: string;
}

function parseId(id: string): ParsedId {
  const [hubId, a, b, c] = id.split(":");
  if (a === "reg") return { hubId, registryKind: b };
  if (a === "dom") return { hubId, domainId: b };
  if (b === "sys") return { hubId, registryKind: a, systemKind: c };
  if (a === "adj") return { hubId, candidateId: b };
  return { hubId };
}

function indexTree(tree: ProjectionTree) {
  const byId = new Map<string, ProjectionTreeNode>();
  const parents = new Map<string, ProjectionTreeNode>();
  const walk = (n: ProjectionTreeNode) => {
    byId.set(n.id, n);
    n.children.forEach((c) => {
      parents.set(c.id, n);
      walk(c);
    });
  };
  walk(tree.root);
  return { byId, parents };
}

const empty = () => ({ domains: [], registries: [], systems: [], adjacentHubs: [] });

/**
 * Describe one node of a projection tree: fields, generation rules and the
 * relationships it maintains with the rest of the generation.
 */
export function describeNode(tree: ProjectionTree, nodeId: string): NodeDetail | undefined {
  const { byId, parents } = indexTree(tree);
  const node = byId.get(nodeId);
  if (!node) return undefined;

  const hub = getHub(tree.hubId);
  const core = getCore(tree.hubId);
  const parsed = parseId(node.id);
  const fields: NodeField[] = [];
  const links = empty() as NodeDetail["links"];

  const parent = parents.get(node.id);
  if (parent) {
    const target: NodeLink = {
      nodeId: parent.id,
      kind: parent.kind,
      label: parent.label,
      relation: `Generated this ${KIND_LABEL[node.kind].toLowerCase()}.`,
    };
    if (parent.kind === "domain") links.domains.push(target);
    else if (parent.kind === "registry") links.registries.push(target);
  }

  if (node.kind === "core" && core) {
    fields.push(
      { label: "Maturity", value: core.maturity, mono: true },
      { label: "Continuity horizon", value: core.continuityHorizon },
      { label: "Leans on", value: core.leansOn.join(", "), mono: true },
      { label: "Inside boundary", value: core.boundaries.inside.join(" · ") },
      { label: "Outside boundary", value: core.boundaries.outside.join(" · ") },
      { label: "Irreducible responsibilities", value: core.responsibilities.join(" · ") },
    );
    links.domains = node.children
      .filter((c) => c.kind === "domain")
      .map((c) => ({ nodeId: c.id, kind: c.kind, label: c.label, relation: "Direction this Core is answerable for." }));
    links.adjacentHubs = node.children
      .filter((c) => c.kind === "adjacent-hub")
      .map((c) => ({ nodeId: c.id, kind: c.kind, label: c.label, relation: c.badge ?? "adjacent" }));
  }

  if (node.kind === "domain" && hub) {
    const consoles = hub.consoles.filter((c) => c.domainId === parsed.domainId);
    fields.push(
      { label: "Domain id", value: parsed.domainId ?? "—", mono: true },
      { label: "Entered through", value: consoles.map((c) => c.name).join(" · ") || "—" },
      { label: "Purpose", value: consoles[0]?.purpose ?? "—" },
      {
        label: "Subscribes to",
        value: [...new Set(consoles.flatMap((c) => c.subscribedEventPatterns))].join(" ") || "—",
        mono: true,
      },
      { label: "What needs attention", value: consoles[0]?.answers.attention ?? "—" },
      { label: "What happens next", value: consoles[0]?.answers.next ?? "—" },
    );
    links.registries = node.children.map((c) => ({
      nodeId: c.id,
      kind: c.kind,
      label: c.label,
      relation: "Owns an identity this domain cannot answer without.",
    }));
  }

  if (node.kind === "registry" && hub) {
    const reg = hub.registries.find((r) => r.kind === parsed.registryKind);
    const stage = hub.spine.find((s) => s.id === reg?.spineStageId);
    if (reg) {
      fields.push(
        { label: "Kind", value: reg.kind, mono: true },
        { label: "Status", value: reg.status, mono: true },
        { label: "Event prefix", value: `${reg.eventPrefix}*`, mono: true },
        { label: "Spine stage", value: stage ? `${stage.name} — ${stage.owns}` : reg.spineStageId },
        { label: "Emits", value: stage?.emits.join(" · ") ?? "—", mono: true },
        { label: "Pressure on the substrate", value: reg.pressure },
      );
      links.systems = node.children.map((c) => ({
        nodeId: c.id,
        kind: c.kind,
        label: c.label,
        relation: c.badge ?? "relationship",
      }));
      links.domains.push(
        ...hub.consoles
          .filter((c) => c.registryKinds.includes(reg.kind))
          .map((c) => ({
            nodeId: `${hub.id}:dom:${c.domainId}`,
            kind: "domain" as const,
            label: c.domainId.replace(/[-_]/g, " "),
            relation: `Surfaced through ${c.name}.`,
          }))
          .filter((l, i, arr) => arr.findIndex((x) => x.nodeId === l.nodeId) === i),
      );
    }
  }

  if (node.kind === "system" && hub) {
    const target = hub.registries.find((r) => r.kind === parsed.systemKind);
    fields.push(
      { label: "Relationship", value: parsed.systemKind ?? node.label, mono: true },
      { label: "Crossing", value: node.badge ?? "—", mono: true },
      {
        label: "Consequence",
        value:
          node.badge === "unowned" || node.badge === "unregistered"
            ? "Generation outran stewardship: reality moves through this system with nobody answerable for it."
            : node.badge === "shared"
              ? "The relationship leaves the boundary and must be governed by a contract, not an assumption."
              : "The relationship closes inside this hub, so continuity is locally guaranteed.",
      },
    );
    if (target) {
      links.registries.push({
        nodeId: `${hub.id}:reg:${target.kind}`,
        kind: "registry",
        label: target.name,
        relation: "Registry on the other side of this relationship.",
      });
    }
  }

  if (node.kind === "adjacent-hub") {
    const candidate = discoverCandidates().find((c) => c.id === parsed.candidateId);
    if (candidate) {
      fields.push(
        { label: "Relation", value: candidate.relation, mono: true },
        { label: "Stewardship score", value: candidate.stewardshipScore.toFixed(2), mono: true },
        { label: "Identity", value: candidate.constitutional.identity },
        { label: "Continuity", value: candidate.constitutional.continuity },
        { label: "Events", value: candidate.constitutional.events },
        { label: "Stewardship", value: candidate.constitutional.stewardship },
      );
      links.adjacentHubs.push(
        ...candidate.originHubIds
          .filter((h) => h !== tree.hubId)
          .map((h) => ({
            kind: "adjacent-hub" as const,
            label: getHub(h)?.name ?? h,
            relation: "Also points at this identity from outside its own boundary.",
          })),
      );
    }
  }

  if (node.kind === "frontier" && core) {
    const frontier = core.frontiers.find((f) => node.id.endsWith(`:frontier:${f.id}`));
    if (frontier) {
      fields.push(
        { label: "Question", value: frontier.question },
        { label: "Obstruction", value: frontier.obstruction },
        { label: "Closes when", value: frontier.resolves },
      );
    }
  }

  return {
    node,
    kindLabel: KIND_LABEL[node.kind],
    owns: node.owns,
    fields,
    rules: RULES[node.kind],
    derivation: node.derivation,
    links,
  };
}

/**
 * The derivation chain of a node: every ancestor from the Core down, each
 * restating the rule that generated the step. Structured for sharing and
 * debugging — a projection of the generation, never a stored artefact.
 */
export interface DerivationSnippet {
  atlas: "projection-derivation";
  version: 1;
  generatedAt: string;
  hub: { id: string; name?: string };
  node: {
    id: string;
    kind: ProjectionNodeKind;
    label: string;
    badge?: string;
    owns?: string;
  };
  chain: Array<{
    depth: number;
    id: string;
    kind: ProjectionNodeKind;
    label: string;
    badge?: string;
    derivation: string;
  }>;
  fields: Record<string, string>;
  rules: string[];
  links: Record<string, Array<{ label: string; relation: string; nodeId?: string }>>;
}

export function buildDerivationSnippet(
  tree: ProjectionTree,
  nodeId: string,
): DerivationSnippet | undefined {
  const detail = describeNode(tree, nodeId);
  if (!detail) return undefined;

  const { byId, parents } = indexTree(tree);
  const lineage: ProjectionTreeNode[] = [];
  let cursor: ProjectionTreeNode | undefined = byId.get(nodeId);
  while (cursor) {
    lineage.unshift(cursor);
    cursor = parents.get(cursor.id);
  }

  const linkGroup = (group: NodeLink[]) =>
    group.map((l) => ({ label: l.label, relation: l.relation, ...(l.nodeId ? { nodeId: l.nodeId } : {}) }));

  return {
    atlas: "projection-derivation",
    version: 1,
    generatedAt: new Date().toISOString(),
    hub: { id: tree.hubId, name: getHub(tree.hubId)?.name },
    node: {
      id: detail.node.id,
      kind: detail.node.kind,
      label: detail.node.label,
      ...(detail.node.badge ? { badge: detail.node.badge } : {}),
      ...(detail.owns ? { owns: detail.owns } : {}),
    },
    chain: lineage.map((n, depth) => ({
      depth,
      id: n.id,
      kind: n.kind,
      label: n.label,
      ...(n.badge ? { badge: n.badge } : {}),
      derivation: n.derivation,
    })),
    fields: Object.fromEntries(detail.fields.map((f) => [f.label, f.value])),
    rules: detail.rules,
    links: {
      domains: linkGroup(detail.links.domains),
      registries: linkGroup(detail.links.registries),
      systems: linkGroup(detail.links.systems),
      adjacentHubs: linkGroup(detail.links.adjacentHubs),
    },
  };
}

/** Path a trace line points at; mirrors SHARE_PATH in derivation-share. */
const SHARE_TRACE_PATH = "/explore/tree";

/**
 * The same derivation chain rendered for human eyes: the generation read as a
 * sentence-by-sentence descent from Core to node, followed by fields, rules
 * and maintained relationships, each carrying its node id so a reader can
 * trace the source. Sharing format, never a stored artefact.
 */
export function formatDerivationText(tree: ProjectionTree, nodeId: string): string | undefined {
  const snippet = buildDerivationSnippet(tree, nodeId);
  const detail = describeNode(tree, nodeId);
  if (!snippet || !detail) return undefined;

  const lines: string[] = [];
  const rule = (n: number) => "─".repeat(n);

  lines.push(`ATLAS · DERIVATION`);
  lines.push(rule(52));
  lines.push(`${detail.kindLabel}${snippet.node.badge ? ` · ${snippet.node.badge}` : ""}: ${snippet.node.label}`);
  lines.push(`Hub: ${snippet.hub.name ?? snippet.hub.id}`);
  if (snippet.node.owns) lines.push(`Owns: ${snippet.node.owns}`);
  lines.push(`Node id: ${snippet.node.id}`);
  lines.push("");

  lines.push(`CHAIN (${snippet.chain.length} steps from Core)`);
  lines.push(rule(52));
  snippet.chain.forEach((step, i) => {
    const indent = "  ".repeat(step.depth);
    const arrow = i === 0 ? "" : "└─ ";
    lines.push(`${indent}${arrow}[${step.kind}] ${step.label}${step.badge ? ` (${step.badge})` : ""}`);
    lines.push(`${indent}   id: ${step.id}`);
    lines.push(`${indent}   ↳ ${step.derivation}`);
  });

  lines.push("");

  const fieldEntries = Object.entries(snippet.fields);
  if (fieldEntries.length) {
    lines.push("CORE FIELDS");
    lines.push(rule(52));
    const pad = Math.max(...fieldEntries.map(([k]) => k.length));
    fieldEntries.forEach(([k, v]) => lines.push(`${k.padEnd(pad)}  ${v}`));
    lines.push("");
  }

  lines.push("DERIVATION RULES");
  lines.push(rule(52));
  snippet.rules.forEach((r, i) => lines.push(`${i + 1}. ${r}`));

  const groups: Array<[string, DerivationSnippet["links"][string]]> = [
    ["Domains", snippet.links.domains],
    ["Registries", snippet.links.registries],
    ["Systems", snippet.links.systems],
    ["Adjacent hubs", snippet.links.adjacentHubs],
  ];
  const populated = groups.filter(([, g]) => g.length);
  if (populated.length) {
    lines.push("");
    lines.push("RELATIONSHIPS");
    lines.push(rule(52));
    populated.forEach(([title, group]) => {
      lines.push(`${title}:`);
      group.forEach((l) => {
        lines.push(`  • ${l.label} — ${l.relation}`);
        lines.push(`      id: ${l.nodeId ?? "(not generated in this tree)"}`);
        if (l.nodeId) {
          lines.push(`      trace: ${SHARE_TRACE_PATH}?hub=${snippet.hub.id}&node=${encodeURIComponent(l.nodeId)}`);
        }
      });
    });

    const traceable = populated.flatMap(([, g]) => g).filter((l) => l.nodeId);
    if (traceable.length) {
      lines.push("");
      lines.push("SOURCE INDEX");
      lines.push(rule(52));
      const pad = Math.max(...traceable.map((l) => (l.nodeId as string).length));
      traceable.forEach((l) => lines.push(`${(l.nodeId as string).padEnd(pad)}  ${l.label}`));
    }
  }



  lines.push("");
  lines.push(`Generated ${snippet.generatedAt} · projection only, derived at render time.`);
  return lines.join("\n");
}

/**
 * The derivation rendered as Markdown, for docs, PRs and tickets. Same
 * evidence as the text form — chain, fields, rules, relationships and their
 * identifiers — but structured so a tracker renders it natively.
 */
export function formatDerivationMarkdown(tree: ProjectionTree, nodeId: string): string | undefined {
  const snippet = buildDerivationSnippet(tree, nodeId);
  const detail = describeNode(tree, nodeId);
  if (!snippet || !detail) return undefined;

  const md: string[] = [];
  const code = (s: string) => `\`${s}\``;

  md.push(`# ${detail.kindLabel}: ${snippet.node.label}`);
  md.push("");
  md.push(`**Hub:** ${snippet.hub.name ?? snippet.hub.id} (${code(snippet.hub.id)})  `);
  md.push(`**Node id:** ${code(snippet.node.id)}  `);
  if (snippet.node.badge) md.push(`**Badge:** ${snippet.node.badge}  `);
  if (snippet.node.owns) md.push(`**Owns:** ${snippet.node.owns}  `);
  md.push("");
  md.push(`> ${detail.derivation}`);
  md.push("");

  md.push(`## Derivation chain (${snippet.chain.length} steps from Core)`);
  md.push("");
  md.push("| Depth | Kind | Node | Id | Generated because |");
  md.push("| --- | --- | --- | --- | --- |");
  snippet.chain.forEach((step) => {
    const label = `${step.label}${step.badge ? ` (${step.badge})` : ""}`;
    md.push(`| ${step.depth} | ${step.kind} | ${label} | ${code(step.id)} | ${step.derivation} |`);
  });
  md.push("");

  const fieldEntries = Object.entries(snippet.fields);
  if (fieldEntries.length) {
    md.push("## Core fields");
    md.push("");
    md.push("| Field | Value |");
    md.push("| --- | --- |");
    fieldEntries.forEach(([k, v]) => md.push(`| ${k} | ${v} |`));
    md.push("");
  }

  md.push("## Derivation rules");
  md.push("");
  snippet.rules.forEach((r, i) => md.push(`${i + 1}. ${r}`));
  md.push("");

  const groups: Array<[string, DerivationSnippet["links"][string]]> = [
    ["Domains", snippet.links.domains],
    ["Registries", snippet.links.registries],
    ["Systems", snippet.links.systems],
    ["Adjacent hubs", snippet.links.adjacentHubs],
  ];
  const populated = groups.filter(([, g]) => g.length);
  if (populated.length) {
    md.push("## Relationships");
    md.push("");
    populated.forEach(([title, group]) => {
      md.push(`### ${title}`);
      md.push("");
      group.forEach((l) => {
        const trace = l.nodeId
          ? `[${code(l.nodeId)}](${SHARE_TRACE_PATH}?hub=${snippet.hub.id}&node=${encodeURIComponent(l.nodeId)})`
          : "_not generated in this tree_";
        md.push(`- **${l.label}** — ${l.relation}  `);
        md.push(`  Source: ${trace}`);
      });
      md.push("");
    });
  }

  md.push("---");
  md.push("");
  md.push(`_Generated ${snippet.generatedAt} · projection only, derived at render time._`);
  return md.join("\n");
}
