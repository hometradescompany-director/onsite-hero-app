// Projections — views over the observed graph. A projection is never the graph.

import { CAPABILITIES } from "./capabilities";
import { CONTRADICTIONS, rankedContradictions } from "./contradictions";
import { HOLONS } from "./holons";
import { RELATIONSHIPS } from "./relationships";
import { SERVICES } from "./services";
import { SUBJECTS } from "./subjects";
import type { ProjectionNode, ProjectionView } from "./types";

function node(id: string, label: string, detail: string, children: ProjectionNode[] = []): ProjectionNode {
  return { id, label, detail, children };
}

/** The Hub-centric view, kept explicitly as one lens under dispute. */
export function hubTopologyProjection(): ProjectionView {
  return {
    id: "projection.hub-topology",
    name: "Hub topology",
    lens: "Groups identities by their current Hub embodiment.",
    caveat:
      "This lens presumes Hub as the organising container. RC-HUB-001 disputes that presumption; Witness and CropZero do not appear because they hold identity without a Hub.",
    roots: [
      node(
        "atlas",
        "Atlas",
        "Federation host",
        HOLONS.filter((h) => h.id !== "atlas").map((h) => node(h.id, h.name, `${h.architecturalStanding} · ${h.epistemicStanding}`)),
      ),
    ],
  };
}

/** Capability-first view: capability, then the services that express it. */
export function capabilityProjection(): ProjectionView {
  return {
    id: "projection.capability",
    name: "Capability graph",
    lens: "Capabilities first; embodiments hang beneath them.",
    caveat: "Many expressions may share one capability. Multiple expressions never mean multiple truths.",
    roots: CAPABILITIES.map((c) =>
      node(
        c.id,
        c.name,
        `owner: ${c.ownerHolon.kind === "known" ? c.ownerHolon.value : `unknown (${c.ownerHolon.absence})`} · ${c.authorityClass}`,
        SERVICES.filter((s) => s.capabilityRef === c.id).map((s) =>
          node(s.id, s.id, `${s.embodimentType} · ${s.releaseStanding} · truth: ${s.truthOwner}`),
        ),
      ),
    ),
  };
}

/** Perspective view: which subjects sit at which architectural layer. */
export function perspectiveProjection(): ProjectionView {
  const layers = ["reality", "policy", "projection", "implementation", "unresolved"] as const;
  return {
    id: "projection.perspective",
    name: "Four layers",
    lens: "Reality / Policy / Projection / Implementation.",
    caveat: "Layer is a claim about the subject's nature, not about its importance or its size in the repository.",
    roots: layers.map((l) =>
      node(
        `layer.${l}`,
        l,
        `${SUBJECTS.filter((s) => s.layer === l).length} subjects`,
        SUBJECTS.filter((s) => s.layer === l).map((s) => node(s.id, s.name, `${s.currentClassification} · ${s.standing}`)),
      ),
    ),
  };
}

/** Truth-ownership view: who owns what, and where ownership is unknown. */
export function truthProjection(): ProjectionView {
  const owners = new Map<string, ProjectionNode[]>();
  for (const c of CAPABILITIES) {
    const key = c.ownerHolon.kind === "known" ? c.ownerHolon.value : `unknown:${c.ownerHolon.absence}`;
    const list = owners.get(key) ?? [];
    list.push(node(c.id, c.name, c.purposeEnvelope));
    owners.set(key, list);
  }
  return {
    id: "projection.truth",
    name: "Truth ownership",
    lens: "Capabilities grouped by declared owner, with unknown ownership kept visible.",
    caveat: "Unknown ownership is typed, never filled in by proximity or containment.",
    roots: [...owners.entries()].map(([owner, kids]) => node(`owner.${owner}`, owner, `${kids.length} capabilities`, kids)),
  };
}

/** Contradiction view, ranked by consequence. */
export function contradictionProjection(): ProjectionView {
  return {
    id: "projection.contradictions",
    name: "Contradiction queue",
    lens: "Ranked by constitutional and authority consequence.",
    caveat: "Rank is a reading of consequence, not a work order. Nothing here authorises a change.",
    roots: rankedContradictions(CONTRADICTIONS).map((c) => node(c.id, c.kind, c.statement, c.claimRefs.map((r) => node(r, r, "ledger claim")))),
  };
}

/** Relationship view grouped by edge type, so authority-bearing edges stand out. */
export function relationshipProjection(): ProjectionView {
  const byType = new Map<string, ProjectionNode[]>();
  for (const r of RELATIONSHIPS) {
    const list = byType.get(r.type) ?? [];
    list.push(node(r.id, `${r.from} → ${r.to}`, `${r.standing} · authority: ${r.authorityGrant.kind}`));
    byType.set(r.type, list);
  }
  return {
    id: "projection.relationships",
    name: "Relationships",
    lens: "Edges grouped by type.",
    caveat: "A connection is a channel. Authority appears only where an explicit authority reference is attached.",
    roots: [...byType.entries()].map(([t, kids]) => node(`rel.${t}`, t, `${kids.length} edges`, kids)),
  };
}

export const PROJECTIONS: ProjectionView[] = [
  hubTopologyProjection(),
  capabilityProjection(),
  perspectiveProjection(),
  truthProjection(),
  relationshipProjection(),
  contradictionProjection(),
];

export function projectionById(id: string): ProjectionView | undefined {
  return PROJECTIONS.find((p) => p.id === id);
}
