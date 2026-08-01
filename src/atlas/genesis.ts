// Atlas — Hub Genesis.
//
// Hubs generate Hubs. This module does not contain a list of future hubs; it
// contains the reasoning by which Atlas discovers them from what already
// exists. Every candidate below is derived at call time from the declared
// cores, registries and relationships of the hubs currently in the manifest.
//
// Discovery precedes implementation. Nothing here creates a Hub. It proposes
// one, states the evidence, and places it at the bottom of the incubation
// ladder where it must earn everything else.

import { INDUSTRY_HUBS } from "./manifest";
import { HUB_CORES, getCore, coreCoherence } from "./core";
import type { HubCore } from "./core";
import type { IndustryHub } from "./types";

/**
 * The projection questions. Atlas projects outward from a Core directionally,
 * never randomly. Each question has a relation it reveals.
 */
export const PROJECTION_QUESTIONS = [
  { id: "belongs", question: "What naturally belongs here?", reveals: "child" },
  { id: "beside", question: "What always appears beside this?", reveals: "adjacent" },
  { id: "depends", question: "What usually depends upon this?", reveals: "dependent" },
  { id: "requires", question: "What can this not exist without?", reveals: "supporting" },
  { id: "stewards-what", question: "What does this steward?", reveals: "dependent" },
  { id: "stewarded-by", question: "What stewards this?", reveals: "governing" },
  { id: "forgotten", question: "What has historically been forgotten here?", reveals: "specialist" },
  { id: "unbuilt", question: "What should exist even though humanity has not built it?", reveals: "frontier" },
] as const;

export type ProjectionRelation =
  | "child" | "adjacent" | "dependent" | "supporting"
  | "governing" | "specialist" | "frontier";

export interface ProjectionNode {
  id: string;
  label: string;
  relation: ProjectionRelation;
  /** Why Atlas believes this identity is present. */
  evidence: string;
  /** Which projection question surfaced it. */
  questionId: string;
  originHubId: string;
}

export interface HubCandidate {
  id: string;
  label: string;
  relation: ProjectionRelation;
  /** Hubs whose cores or registries point at this identity. */
  originHubIds: string[];
  evidence: string[];
  /**
   * Constitutional test result. A candidate is only proposed when it can
   * answer all four; the answers are what a steward reviews.
   */
  constitutional: {
    identity: string;
    continuity: string;
    events: string;
    stewardship: string;
  };
  /** 0–1. Convergence × specificity × unmet-ownership. Never a promotion. */
  stewardshipScore: number;
}

export interface Nexus {
  id: string;
  label: string;
  hubIds: string[];
  /** The registry kinds or concerns through which the hubs keep colliding. */
  through: string[];
  /** Why this convergence deserves its own identity rather than an edge. */
  rationale: string;
  intensity: number;
}

const ALL_KINDS = () => new Set(INDUSTRY_HUBS.flatMap((h) => h.registries.map((r) => r.kind)));

function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
}

/**
 * Project outward from one hub. Derived from the hub's own core boundaries,
 * suspects, frontiers and registry relationships — never a hardcoded list.
 */
export function projectHub(hub: IndustryHub): ProjectionNode[] {
  const core = getCore(hub.id);
  const declared = new Set(hub.registries.map((r) => r.kind));
  const universe = ALL_KINDS();
  const nodes: ProjectionNode[] = [];

  // Q: what naturally belongs here? — kinds this hub's registries relate to
  // but has not itself declared.
  for (const r of hub.registries) {
    for (const rel of r.relatesTo) {
      if (declared.has(rel)) continue;
      const known = universe.has(rel);
      const id = `${hub.id}:${rel}`;
      if (nodes.some((n) => n.id === id)) continue;
      nodes.push({
        id,
        label: rel.replace(/_/g, " "),
        relation: known ? "adjacent" : "child",
        evidence: `${r.name} maintains a relationship to “${rel}”, which ${known ? "another hub declares but this one does not" : "no hub declares at all"}.`,
        questionId: known ? "beside" : "belongs",
        originHubId: hub.id,
      });
    }
  }

  // Q: what stewards this / what does this steward? — from core boundaries.
  if (core) {
    for (const out of core.boundaries.outside) {
      nodes.push({
        id: `${hub.id}:outside:${slug(out)}`,
        label: out,
        relation: "governing",
        evidence: `The Core explicitly places “${out}” outside its boundary, yet it constrains the domain. Something must steward it.`,
        questionId: "stewarded-by",
        originHubId: hub.id,
      });
    }
    for (const s of core.suspects) {
      nodes.push({
        id: `${hub.id}:suspect:${slug(s)}`,
        label: s,
        relation: "adjacent",
        evidence: "Named by the Core as an identity it repeatedly encounters but does not contain.",
        questionId: "beside",
        originHubId: hub.id,
      });
    }
    for (const f of core.frontiers) {
      nodes.push({
        id: `${hub.id}:frontier:${f.id}`,
        label: f.question,
        relation: "frontier",
        evidence: f.obstruction,
        questionId: "unbuilt",
        originHubId: hub.id,
      });
    }
  }

  // Q: what has historically been forgotten? — spine stages with no registry.
  const served = new Set(hub.registries.map((r) => r.spineStageId));
  for (const stage of hub.spine) {
    if (served.has(stage.id)) continue;
    nodes.push({
      id: `${hub.id}:unserved:${stage.id}`,
      label: `${stage.name} — unregistered`,
      relation: "specialist",
      evidence: `The spine passes through ${stage.name} (${stage.owns}) but no registry owns it, so its events have no home.`,
      questionId: "forgotten",
      originHubId: hub.id,
    });
  }

  return nodes;
}

export function projectAll(): ProjectionNode[] {
  return INDUSTRY_HUBS.flatMap(projectHub);
}

/**
 * Candidate hubs. An identity becomes a candidate when more than one hub
 * points at it, or when a single hub points at it from its Core boundary
 * (a boundary admission is stronger evidence than a relationship edge).
 */
export function discoverCandidates(): HubCandidate[] {
  const nodes = projectAll();
  const declaredHubIds = new Set<string>(INDUSTRY_HUBS.map((h) => h.id));
  const grouped = new Map<string, ProjectionNode[]>();

  for (const n of nodes) {
    if (n.relation === "frontier") continue; // frontiers stay questions
    const key = slug(n.label);
    if (!key || declaredHubIds.has(key)) continue;
    grouped.set(key, [...(grouped.get(key) ?? []), n]);
  }

  const candidates: HubCandidate[] = [];
  for (const [key, group] of grouped) {
    const hubIds = [...new Set(group.map((n) => n.originHubId))];
    const fromBoundary = group.some((n) => n.relation === "governing");
    if (hubIds.length < 2 && !fromBoundary) continue;

    const label = group[0].label;
    const relation = fromBoundary
      ? "governing"
      : (group.find((n) => n.relation === "child")?.relation ?? group[0].relation);

    const convergence = Math.min(1, hubIds.length / INDUSTRY_HUBS.length);
    const unowned = ALL_KINDS().has(key) ? 0.4 : 1;
    const specificity = Math.min(1, label.split(" ").length / 6 + 0.35);
    const stewardshipScore =
      Math.round(
        (convergence * 0.45 + unowned * 0.35 + specificity * 0.2 + (fromBoundary ? 0.1 : 0)) * 100,
      ) / 100;

    candidates.push({
      id: key,
      label,
      relation,
      originHubIds: hubIds,
      evidence: group.map((n) => n.evidence),
      constitutional: {
        identity: `“${label}” persists independently of any hub currently observing it.`,
        continuity: fromBoundary
          ? "Continuity is currently orphaned — every hub defers to it and none records it."
          : `Continuity is presently borrowed from ${hubIds.join(", ")}, which each hold a partial history.`,
        events: `Events are already being emitted about it as ${hubIds.length > 1 ? "multiple hubs" : "a hub"} relate to it; they are recorded against the wrong identity.`,
        stewardship: "No steward is answerable for it end to end. That is the constitutional gap.",
      },
      stewardshipScore: Math.min(1, stewardshipScore),
    });
  }

  return candidates.sort((a, b) => b.stewardshipScore - a.stewardshipScore);
}

/**
 * Nexus detection. Two hubs sharing a registry kind is a relationship. Hubs
 * repeatedly converging on the same kinds *and* the same primitives is a
 * living convergence point that needs its own steward.
 */
export function detectNexuses(): Nexus[] {
  const kindHubs = new Map<string, Set<string>>();
  for (const hub of INDUSTRY_HUBS) {
    for (const r of hub.registries) {
      const set = kindHubs.get(r.kind) ?? new Set<string>();
      set.add(hub.id);
      kindHubs.set(r.kind, set);
    }
  }

  const pairs = new Map<string, { hubs: [string, string]; through: string[] }>();
  for (const [kind, hubs] of kindHubs) {
    const list = [...hubs].sort();
    if (list.length < 2) continue;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const key = `${list[i]}×${list[j]}`;
        const entry = pairs.get(key) ?? { hubs: [list[i], list[j]] as [string, string], through: [] };
        entry.through.push(kind);
        pairs.set(key, entry);
      }
    }
  }

  const nexuses: Nexus[] = [];
  for (const [key, entry] of pairs) {
    const [a, b] = entry.hubs;
    const coreA = getCore(a);
    const coreB = getCore(b);
    const sharedPrimitives = coreA && coreB
      ? coreA.leansOn.filter((p) => coreB.leansOn.includes(p))
      : [];
    const intensity =
      Math.round(
        (Math.min(1, entry.through.length / 4) * 0.6 +
          Math.min(1, sharedPrimitives.length / 4) * 0.4) * 100,
      ) / 100;
    if (intensity < 0.3) continue;

    const nameA = INDUSTRY_HUBS.find((h) => h.id === a)?.shortName ?? a;
    const nameB = INDUSTRY_HUBS.find((h) => h.id === b)?.shortName ?? b;
    nexuses.push({
      id: slug(key),
      label: `${nameA} × ${nameB}`,
      hubIds: [a, b],
      through: entry.through,
      rationale:
        `Both hubs declare ${entry.through.length} identical registry kind${entry.through.length === 1 ? "" : "s"}` +
        (sharedPrimitives.length
          ? ` and stress the same primitives (${sharedPrimitives.join(", ")}).`
          : ".") +
        " Repeated convergence on the same identity is a Nexus, not an edge: it needs one steward, not two owners.",
      intensity,
    });
  }

  return nexuses.sort((a, b) => b.intensity - a.intensity);
}

export interface HubVitality {
  hubId: string;
  shortName: string;
  core: HubCore | undefined;
  coherence: number;
  projections: number;
  frontiers: number;
  /** Registries that have earned storage vs merely declared. */
  born: number;
  declared: number;
}

export function hubVitality(): HubVitality[] {
  return INDUSTRY_HUBS.map((h) => {
    const core = getCore(h.id);
    return {
      hubId: h.id,
      shortName: h.shortName,
      core,
      coherence: core ? coreCoherence(core) : 0,
      projections: projectHub(h).length,
      frontiers: core?.frontiers.length ?? 0,
      born: h.registries.filter((r) => r.status === "live" || r.status === "partial").length,
      declared: h.registries.length,
    };
  });
}

/** Cores missing from the manifest — the ecosystem auditing itself. */
export function coreGaps(): string[] {
  return INDUSTRY_HUBS.filter((h) => !HUB_CORES.some((c) => c.hubId === h.id)).map((h) => h.name);
}
