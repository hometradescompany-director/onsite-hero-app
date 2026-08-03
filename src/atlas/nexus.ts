// Atlas — Nexus detection and Nexus Cores.
//
// A Nexus is not an edge. Two hubs sharing one registry kind is a
// relationship. Hubs converging repeatedly on the same kinds, stressing the
// same primitives, and each holding a partial history of the same identity is
// a Nexus: an identity that has already come into existence between hubs and
// currently has two owners and no steward.
//
// This module detects those convergences (n-way, not just pairwise), and
// derives a dedicated Nexus Core for each — identity, purpose, boundaries,
// irreducible responsibilities, contested surfaces, coherence tests and a
// staged stewardship plan.
//
// Discovery precedes implementation. Nothing here creates a registry, a
// permission, an event or a route. Every Nexus Core enters at `observe`.

import { INDUSTRY_HUBS } from "./manifest";
import { getCore, INCUBATION_STAGES } from "./core";
import type { IncubationStage, Primitive } from "./core";
import type { HubRegistry } from "./types";

function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 64);
}

/** One registry kind that more than one hub claims. */
export interface ContestedKind {
  kind: string;
  hubIds: string[];
  /** Distinct event namespaces currently emitting about the same identity. */
  eventPrefixes: string[];
  /** The differing pressures each hub places on this kind. */
  pressures: { hubId: string; pressure: string }[];
  /** Why the divergence matters constitutionally. */
  divergence: string;
  /** 0–1 — how badly this kind is forked across hubs. */
  fracture: number;
}

export interface NexusPlanPhase {
  stage: IncubationStage;
  /** What the steward does at this rung. */
  action: string;
  /** What must already be true to enter. */
  entry: string;
  /** The evidence required to leave. Never a date. */
  exitTest: string;
}

export interface NexusCoherenceTest {
  id: string;
  name: string;
  test: string;
  /** 0–1 measured from declared reality, not asserted. */
  score: number;
}

export interface NexusCore {
  id: string;
  label: string;
  hubIds: string[];
  /** The identity that exists between the hubs, stated as reality. */
  identity: string;
  purpose: string;
  /** Registry kinds through which the hubs keep colliding. */
  contested: ContestedKind[];
  /** Primitives every participating hub leans on. */
  sharedPrimitives: Primitive[];
  boundaries: { inside: string[]; outside: string[] };
  /** What no participating hub can delegate away once the Nexus is stewarded. */
  responsibilities: string[];
  /** What continues to degrade while this stays unstewarded. */
  risks: string[];
  coherence: NexusCoherenceTest[];
  /** Open questions the Nexus inherits from its participants. */
  frontiers: { question: string; obstruction: string }[];
  plan: NexusPlanPhase[];
  maturity: IncubationStage;
  /** 0–1 convergence intensity. Ranks; never promotes. */
  intensity: number;
  /** 0–1 how urgently a single steward is required. */
  stewardshipUrgency: number;
  evidence: string[];
}

interface KindClaim {
  kind: string;
  hubIds: string[];
  registries: { hubId: string; registry: HubRegistry }[];
}

/** Registry kinds claimed by two or more hubs. */
function contestedClaims(): KindClaim[] {
  const map = new Map<string, KindClaim>();
  for (const hub of INDUSTRY_HUBS) {
    for (const r of hub.registries) {
      const claim = map.get(r.kind) ?? { kind: r.kind, hubIds: [], registries: [] };
      claim.hubIds.push(hub.id);
      claim.registries.push({ hubId: hub.id, registry: r });
      map.set(r.kind, claim);
    }
  }
  return [...map.values()].filter((c) => c.hubIds.length > 1);
}

function describeKind(claim: KindClaim): ContestedKind {
  const prefixes = [...new Set(claim.registries.map((r) => r.registry.eventPrefix))];
  const pressures = claim.registries.map((r) => ({ hubId: r.hubId, pressure: r.registry.pressure }));
  const names = [...new Set(claim.registries.map((r) => r.registry.name))];

  const forked = prefixes.length > 1;
  const renamed = names.length > 1;
  const fracture = Math.min(
    1,
    (claim.hubIds.length - 1) * 0.3 + (forked ? 0.4 : 0) + (renamed ? 0.2 : 0),
  );

  const divergence = forked
    ? `One identity, ${prefixes.length} event namespaces (${prefixes.join(", ")}). History about the same thing is being written into separate streams and can never be replayed as one.`
    : renamed
      ? `Same kind, different names (${names.join(" / ")}). The naming disagreement is a stewardship disagreement wearing a label.`
      : `${claim.hubIds.length} hubs declare “${claim.kind}” identically, yet each owns a private write path. Agreement on the schema is not agreement on the truth.`;

  return {
    kind: claim.kind,
    hubIds: claim.hubIds,
    eventPrefixes: prefixes,
    pressures,
    divergence,
    fracture: Math.round(fracture * 100) / 100,
  };
}

/** Union–find over hubs connected by shared registry kinds. */
function clusterHubs(claims: KindClaim[]): string[][] {
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    const p = parent.get(x) ?? x;
    if (p === x) return x;
    const root = find(p);
    parent.set(x, root);
    return root;
  };
  const union = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };

  for (const claim of claims) {
    const [first, ...rest] = [...new Set(claim.hubIds)];
    for (const h of rest) union(first, h);
  }

  const groups = new Map<string, string[]>();
  for (const claim of claims) {
    for (const h of new Set(claim.hubIds)) {
      const root = find(h);
      const list = groups.get(root) ?? [];
      if (!list.includes(h)) list.push(h);
      groups.set(root, list);
    }
  }
  return [...groups.values()].filter((g) => g.length > 1).map((g) => g.sort());
}

function hubName(id: string) {
  return INDUSTRY_HUBS.find((h) => h.id === id)?.shortName ?? id;
}

function buildPlan(core: Omit<NexusCore, "plan">): NexusPlanPhase[] {
  const kinds = core.contested.map((c) => c.kind);
  const worst = [...core.contested].sort((a, b) => b.fracture - a.fracture)[0];
  const hubs = core.hubIds.map(hubName).join(" and ");

  const phases: Record<IncubationStage, Omit<NexusPlanPhase, "stage">> = {
    observe: {
      action: `Watch ${hubs} operate over ${kinds.length} shared kind${kinds.length === 1 ? "" : "s"} without intervening. Record every place they disagree about the same fact.`,
      entry: "A convergence has been detected. Nothing else is assumed.",
      exitTest: "A written list of concrete disagreements exists, each traced to a specific registry and event.",
    },
    record: {
      action: `Log the divergence itself as evidence — starting with ${worst ? `“${worst.kind}”` : "the most fractured kind"} — with provenance for which hub asserted what, and when.`,
      entry: "Disagreements are named rather than described.",
      exitTest: "Every contested claim carries provenance; no divergence is known only in conversation.",
    },
    relate: {
      action: "Map the relationships crossing the boundary: which identities are referenced from both sides, and which references are currently duplicated rather than shared.",
      entry: "Divergence is recorded with provenance.",
      exitTest: "Each cross-boundary reference resolves to exactly one identity, even if that identity still lives in two places.",
    },
    model: {
      action: "Model the Nexus identity explicitly — its own registry kind, event prefix and relationships — without yet migrating anything into it.",
      entry: "Cross-boundary references resolve to single identities.",
      exitTest: "The model can express every recorded historical event from both hubs with no field left over.",
    },
    challenge: {
      action: "Attempt to destroy the Nexus. Show that each participating hub could own this identity alone, or that the substrate already regenerates it from existing primitives.",
      entry: "A model exists that replays both histories.",
      exitTest: "The Nexus survives Gate 1 (Removability) and Gate 5 (Irreducible Responsibility), or it is dissolved back into an edge.",
    },
    refine: {
      action: "Reduce the model to the smallest identity that survived challenge. Delete every convenience field a participating hub could hold itself.",
      entry: "The Nexus survived challenge.",
      exitTest: "No attribute remains that belongs more naturally to a participating hub.",
    },
    steward: {
      action: `Name one accountable steward for the Nexus identity. ${hubs} become subscribers with read continuity and no independent write path.`,
      entry: "The reduced model is stable across a full operating cycle.",
      exitTest: "Both hubs read the Nexus rather than their private copies, and no duplicate write path remains.",
    },
    expand: {
      action: "Allow further hubs to join the Nexus only where they inherit its constitution rather than negotiate it.",
      entry: "Single steward, single write path, no orphaned history.",
      exitTest: "A third hub joins without amending the Nexus Core.",
    },
  };

  return INCUBATION_STAGES.map((stage) => ({ stage, ...phases[stage] }));
}

/**
 * Detect converging hubs and derive a dedicated Core for each convergence.
 * Everything is derived at call time from declared cores and registries.
 */
export function detectNexusCores(): NexusCore[] {
  const claims = contestedClaims();
  const clusters = clusterHubs(claims);
  const cores: NexusCore[] = [];

  for (const hubIds of clusters) {
    const inCluster = claims
      .filter((c) => c.hubIds.filter((h) => hubIds.includes(h)).length > 1)
      .map(describeKind)
      .sort((a, b) => b.fracture - a.fracture);
    if (!inCluster.length) continue;

    const hubCores = hubIds.map(getCore).filter(Boolean) as NonNullable<ReturnType<typeof getCore>>[];
    const sharedPrimitives = hubCores.length
      ? hubCores[0].leansOn.filter((p) => hubCores.every((c) => c.leansOn.includes(p)))
      : [];

    const label = hubIds.map(hubName).join(" × ");
    const meanFracture = inCluster.reduce((n, c) => n + c.fracture, 0) / inCluster.length;
    const intensity =
      Math.round(
        (Math.min(1, inCluster.length / 4) * 0.45 +
          Math.min(1, sharedPrimitives.length / 4) * 0.3 +
          Math.min(1, (hubIds.length - 1) / 3) * 0.25) * 100,
      ) / 100;
    if (intensity < 0.3) continue;

    const urgency = Math.round(Math.min(1, meanFracture * 0.6 + intensity * 0.4) * 100) / 100;

    const forked = inCluster.filter((c) => c.eventPrefixes.length > 1);
    const identity =
      `The continuity of ${inCluster.slice(0, 3).map((c) => `“${c.kind.replace(/_/g, " ")}”`).join(", ")}` +
      `${inCluster.length > 3 ? ` and ${inCluster.length - 3} further kinds` : ""} as one thing, across ${hubIds.length} hubs that each hold only part of its history.`;

    const coherence: NexusCoherenceTest[] = [
      {
        id: "single-write-path",
        name: "Single write path",
        test: "No contested kind is written independently by two hubs.",
        score: Math.round((1 - meanFracture) * 100) / 100,
      },
      {
        id: "replayable-history",
        name: "Replayable history",
        test: "Events about the identity can be replayed in one ordered stream.",
        score: Math.round((1 - Math.min(1, forked.length / Math.max(1, inCluster.length))) * 100) / 100,
      },
      {
        id: "primitive-agreement",
        name: "Primitive agreement",
        test: "Participating hubs stress the same primitives for this identity.",
        score: Math.round(Math.min(1, sharedPrimitives.length / 4) * 100) / 100,
      },
    ];

    const base: Omit<NexusCore, "plan"> = {
      id: `nexus-${slug(hubIds.join("-"))}`,
      label,
      hubIds,
      identity,
      purpose:
        "Hold, as one continuous identity, what several hubs each hold partially — so that history survives the boundary between them rather than being duplicated across it.",
      contested: inCluster,
      sharedPrimitives,
      boundaries: {
        inside: inCluster.slice(0, 6).map((c) => c.kind.replace(/_/g, " ")),
        outside: hubCores.flatMap((c) => c.stewardship).slice(0, 5),
      },
      responsibilities: [
        "Never allow the same fact to be written by two hubs with independent authority",
        "Never lose the ordering of events emitted from either side of the boundary",
        "Never resolve a disagreement by deleting one hub's account of it",
        ...(forked.length
          ? [`Never let ${forked.map((c) => c.kind).join(", ")} remain split across ${forked.flatMap((c) => c.eventPrefixes).length} event namespaces`]
          : []),
      ],
      risks: [
        `${hubIds.length} partial histories of one identity, none of them complete`,
        "Reconciliation performed by humans reading two screens, invisible to the event spine",
        meanFracture > 0.5
          ? "Divergence is already structural — the hubs no longer describe the same thing with the same words"
          : "Divergence is still shallow; the cost of waiting is currently low",
      ],
      coherence,
      frontiers: hubCores
        .flatMap((c) => c.frontiers)
        .filter((f) => inCluster.some((k) => f.question.toLowerCase().includes(k.kind.split("_")[0])))
        .slice(0, 4)
        .map((f) => ({ question: f.question, obstruction: f.obstruction })),
      maturity: "observe",
      intensity,
      stewardshipUrgency: urgency,
      evidence: [
        `${inCluster.length} registry kind${inCluster.length === 1 ? "" : "s"} declared by more than one hub in this cluster.`,
        sharedPrimitives.length
          ? `All participating cores lean on ${sharedPrimitives.join(", ")}.`
          : "No primitive is shared by every participating core — convergence is structural, not conceptual.",
        forked.length
          ? `${forked.length} kind${forked.length === 1 ? " is" : "s are"} emitting under more than one event prefix.`
          : "Event prefixes agree; the fracture is in ownership, not naming.",
      ],
    };

    cores.push({ ...base, plan: buildPlan(base) });
  }

  return cores.sort((a, b) => b.stewardshipUrgency - a.stewardshipUrgency);
}

export function getNexusCore(id: string): NexusCore | undefined {
  return detectNexusCores().find((n) => n.id === id);
}

/** Mean of a Nexus Core's coherence tests. Earned, not claimed. */
export function nexusCoherence(core: NexusCore): number {
  if (!core.coherence.length) return 0;
  return core.coherence.reduce((n, t) => n + t.score, 0) / core.coherence.length;
}
