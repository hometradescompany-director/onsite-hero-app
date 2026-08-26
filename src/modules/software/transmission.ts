// Automatic transmission-path linking.
//
// Doctrine: influence is only inferable where a *documented* route exists by
// which influence could have travelled. Resemblance, precedence and recurrence
// never create a route. This module therefore does not invent paths — it
// derives them from already-declared substrate:
//
//   RELATIONS   depends-on / calls / publishes-to / consumes-from / contains …
//   AGENTS      repository connections, write permissions, shared collaborators
//
// Every derived route carries the hops it travelled and the weakest confidence
// along it. Where the substrate is silent, absence is typed (C17) and the
// causal ceiling is lowered rather than the gap being filled.

import { AGENTS, RELATIONS, nodeLabel } from "./registry";
import type { ProvenanceConfidence, SoftwareRelation } from "./types";
import { k, u } from "./types";
import type {
  Attribution,
  InfluenceClaim,
  CausalStrength,
  Hypothesis,
  PatternObservation,
  TransmissionPath,
  TransmissionPathKind,
} from "./causality";
import { CAUSAL_LADDER } from "./causality";
export type { InfluenceClaim } from "./causality";

// ── Channels: the documented substrate ───────────────────────────────────

export interface TransmissionChannel {
  fromId: string;
  toId: string;
  kind: TransmissionPathKind;
  description: string;
  confidence: ProvenanceConfidence;
  /** Where the channel was read from. Never a narrative. */
  substrate: "relation" | "agent-connection" | "agent-permission" | "shared-collaborator";
}

/** Relation kinds that can carry influence, and the path kind they imply. */
const RELATION_CHANNEL: Partial<Record<SoftwareRelation["kind"], TransmissionPathKind>> = {
  "depends-on": "technical-dependency",
  "tested-by": "technical-dependency",
  calls: "api-interaction",
  "publishes-to": "api-interaction",
  "consumes-from": "api-interaction",
  contains: "repository-access",
  "deploys-to": "repository-access",
  "owned-by": "account-access",
  "documented-by": "transmitted-document",
  "generated-from": "transmitted-document",
};

/**
 * Governance and supersession are not transmission; they carry authority, not content.
 * The identity-ontology relations are likewise not transmission: founding and
 * parentage are historical provenance, stewardship is responsibility, and legal
 * ownership of an asset is a legal fact. None of them is a channel through which
 * influence travels, and none may be read as implying another.
 */
export const NON_TRANSMITTING: SoftwareRelation["kind"][] = [
  "governed-by",
  "supersedes",
  "founded-by",
  "parent-provenance",
  "stewarded-by",
  "legal-owner-of-asset",
];

export type RelationTransmissionClass = "transmitting" | "non-transmitting" | "unclassified";

export interface RelationClassification {
  kind: string;
  class: RelationTransmissionClass;
  /** Path kind opened, only when transmitting. */
  opens: TransmissionPathKind | null;
  reason: string;
}

/**
 * Fail-closed classification. A relation kind carries influence only when it is
 * listed in RELATION_CHANNEL; it is inert only when listed in NON_TRANSMITTING.
 * A kind in neither list is `unclassified` and opens no channel — so a newly
 * added RelationKind cannot leak into causality by omission. It must be
 * deliberately placed in one list or the other.
 */
export function classifyRelationKind(kind: string): RelationClassification {
  if (NON_TRANSMITTING.includes(kind as SoftwareRelation["kind"])) {
    return {
      kind,
      class: "non-transmitting",
      opens: null,
      reason: "Declared non-transmitting: it carries authority, provenance, responsibility or a legal fact — not content.",
    };
  }
  const opens = RELATION_CHANNEL[kind as SoftwareRelation["kind"]];
  if (opens) {
    return { kind, class: "transmitting", opens, reason: `Declared channel of kind ${opens}.` };
  }
  return {
    kind,
    class: "unclassified",
    opens: null,
    reason: "Not classified in RELATION_CHANNEL or NON_TRANSMITTING. Fail-closed: no channel is opened until classified explicitly.",
  };
}

/** Kinds present in the RelationKind union that no list has classified yet. */
export function unclassifiedRelationKinds(kinds: readonly string[]): string[] {
  return kinds.filter((k) => classifyRelationKind(k).class === "unclassified");
}

function channelsFromRelations(): TransmissionChannel[] {
  const out: TransmissionChannel[] = [];
  for (const r of RELATIONS) {
    const classification = classifyRelationKind(r.kind);
    if (classification.class !== "transmitting" || !classification.opens) continue;
    const kind = classification.opens;
    out.push({
      fromId: r.from,
      toId: r.to,
      kind,
      description: `${nodeLabel(r.from)} ${r.kind.replace(/-/g, " ")} ${nodeLabel(r.to)}${
        r.note ? ` — ${r.note}` : ""
      }`,
      confidence: r.confidence,
      substrate: "relation",
    });
  }
  return out;
}

const WRITE_PERMISSION = /(^|:)write|deploy|merge/i;

function channelsFromAgents(): TransmissionChannel[] {
  const out: TransmissionChannel[] = [];
  for (const a of AGENTS) {
    const canWrite = a.permissions.some((p) => WRITE_PERMISSION.test(p));
    for (const repoId of a.connectedRepositoryIds) {
      out.push({
        fromId: a.id,
        toId: repoId,
        kind: canWrite ? "account-access" : "repository-access",
        description: `${a.name} is connected to ${nodeLabel(repoId)} with authority "${a.currentAuthority}"${
          canWrite ? " and declared write permission" : " (read/propose only)"
        }.`,
        confidence: a.provenance.confidence,
        substrate: canWrite ? "agent-permission" : "agent-connection",
      });
    }
  }
  // A single agent connected to two repositories is a documented shared
  // collaborator between them.
  for (const a of AGENTS) {
    const repos = a.connectedRepositoryIds;
    for (let i = 0; i < repos.length; i += 1) {
      for (let j = i + 1; j < repos.length; j += 1) {
        out.push({
          fromId: repos[i]!,
          toId: repos[j]!,
          kind: "shared-collaborator",
          description: `${a.name} operates in both ${nodeLabel(repos[i]!)} and ${nodeLabel(repos[j]!)}.`,
          confidence: a.provenance.confidence,
          substrate: "shared-collaborator",
        });
      }
    }
  }
  return out;
}

/** Every documented channel Atlas can currently read. */
export const CHANNELS: TransmissionChannel[] = [...channelsFromRelations(), ...channelsFromAgents()];

export function channelsTouching(id: string): TransmissionChannel[] {
  return CHANNELS.filter((c) => c.fromId === id || c.toId === id);
}

// ── Route discovery ──────────────────────────────────────────────────────

export interface TransmissionRoute {
  fromId: string;
  toId: string;
  hops: TransmissionChannel[];
  /** Weakest confidence along the route governs the whole route. */
  weakestConfidence: ProvenanceConfidence;
  /** Route is demonstrated only when every hop is observed or declared. */
  demonstrated: boolean;
}

const CONFIDENCE_ORDER: ProvenanceConfidence[] = ["observed", "declared", "inferred", "mocked"];

function weakest(hops: TransmissionChannel[]): ProvenanceConfidence {
  return hops.reduce<ProvenanceConfidence>(
    (worst, h) =>
      CONFIDENCE_ORDER.indexOf(h.confidence) > CONFIDENCE_ORDER.indexOf(worst) ? h.confidence : worst,
    "observed",
  );
}

/**
 * Breadth-first search over documented channels. Channels are traversed
 * undirected: access, dependency and collaboration carry influence in either
 * direction. Nothing outside CHANNELS is ever traversed.
 */
export function findTransmissionRoutes(
  fromId: string,
  toId: string,
  maxHops = 3,
): TransmissionRoute[] {
  if (!fromId || !toId || fromId === toId) return [];
  const routes: TransmissionRoute[] = [];
  const queue: { at: string; hops: TransmissionChannel[] }[] = [{ at: fromId, hops: [] }];

  while (queue.length > 0) {
    const { at, hops } = queue.shift()!;
    if (hops.length >= maxHops) continue;
    for (const c of channelsTouching(at)) {
      if (hops.includes(c)) continue;
      const next = c.fromId === at ? c.toId : c.fromId;
      const path = [...hops, c];
      if (next === toId) {
        const w = weakest(path);
        routes.push({
          fromId,
          toId,
          hops: path,
          weakestConfidence: w,
          demonstrated: w === "observed" || w === "declared",
        });
        continue;
      }
      queue.push({ at: next, hops: path });
    }
  }

  return routes.sort((a, b) => {
    if (a.demonstrated !== b.demonstrated) return a.demonstrated ? -1 : 1;
    return a.hops.length - b.hops.length;
  });
}

/** Derived routes rendered in the same shape as a declared transmission path. */
export function routeToPath(route: TransmissionRoute): TransmissionPath {
  const kind = route.hops.length === 1 ? route.hops[0]!.kind : dominantKind(route.hops);
  const description = route.hops.map((h) => h.description).join(" → ");
  return {
    kind,
    description,
    demonstrated: route.demonstrated
      ? k(true, {
          source: `derived from ${route.hops.length} documented channel${route.hops.length > 1 ? "s" : ""}`,
          confidence: route.weakestConfidence,
        })
      : u<boolean>(
          "status-unknown",
          `Route exists but its weakest hop is ${route.weakestConfidence}. What would confirm it?`,
        ),
  };
}

function dominantKind(hops: TransmissionChannel[]): TransmissionPathKind {
  // Multi-hop routes are named by their weakest-privilege hop so a chain is
  // never described as stronger access than its narrowest link.
  const rank: TransmissionPathKind[] = [
    "account-access",
    "repository-access",
    "api-interaction",
    "shared-collaborator",
    "transmitted-document",
    "technical-dependency",
  ];
  return hops
    .map((h) => h.kind)
    .sort((a, b) => rank.indexOf(a) - rank.indexOf(b))
    .at(-1) ?? "none-known";
}

// ── The influence gate ───────────────────────────────────────────────────

export type InfluenceVerdict =
  | "not-an-influence-claim"
  | "path-demonstrated"
  | "path-undemonstrated"
  | "withheld-no-path";

export interface TransmissionAssessment {
  verdict: InfluenceVerdict;
  claim?: InfluenceClaim;
  routes: TransmissionRoute[];
  /** Declared paths carried on the record. */
  declaredPaths: TransmissionPath[];
  /** Paths derived automatically from documented substrate. */
  derivedPaths: TransmissionPath[];
  /** Highest causal strength this claim may hold given the routes found. */
  admissibleCeiling: CausalStrength;
  note: string;
  /** What would open a route where none exists. */
  question?: string;
}

const CEILING_NO_PATH: CausalStrength = "correlated";
const CEILING_UNDEMONSTRATED: CausalStrength = "plausibly-linked";

export function assessInfluence(
  claim: InfluenceClaim | undefined,
  declaredPaths: TransmissionPath[] = [],
): TransmissionAssessment {
  if (!claim) {
    return {
      verdict: "not-an-influence-claim",
      routes: [],
      declaredPaths,
      derivedPaths: [],
      admissibleCeiling: "causally-demonstrated",
      note: "No influence between an actor and an artifact is claimed, so no transmission path is required.",
    };
  }

  const routes = findTransmissionRoutes(claim.actorId, claim.artifactId);
  const derivedPaths = routes.map(routeToPath);
  const demonstrated = routes.some((r) => r.demonstrated);

  if (routes.length === 0) {
    return {
      verdict: "withheld-no-path",
      claim,
      routes,
      declaredPaths,
      derivedPaths,
      admissibleCeiling: CEILING_NO_PATH,
      note: `No documented communication, access, document, API interaction or dependency links ${nodeLabel(
        claim.actorId,
      )} to ${nodeLabel(claim.artifactId)}. Influence is withheld; the record stays an observation.`,
      question: `What communication, access grant, transmitted document, API interaction or dependency would connect ${nodeLabel(
        claim.actorId,
      )} to ${nodeLabel(claim.artifactId)}?`,
    };
  }

  return {
    verdict: demonstrated ? "path-demonstrated" : "path-undemonstrated",
    claim,
    routes,
    declaredPaths,
    derivedPaths,
    admissibleCeiling: demonstrated ? "causally-demonstrated" : CEILING_UNDEMONSTRATED,
    note: demonstrated
      ? `${routes.filter((r) => r.demonstrated).length} demonstrated route${
          routes.filter((r) => r.demonstrated).length > 1 ? "s" : ""
        } found in the documented substrate. Influence may be inferred up to the evidence available.`
      : `A route exists but every version of it rests on inferred or mocked substrate. Influence may not be raised above ${CEILING_UNDEMONSTRATED}.`,
  };
}

/** True when a strength sits above what the routes permit. */
export function exceedsCeiling(strength: CausalStrength, ceiling: CausalStrength): boolean {
  return CAUSAL_LADDER.indexOf(strength) > CAUSAL_LADDER.indexOf(ceiling);
}

export interface GatedRecord<T> {
  record: T;
  assessment: TransmissionAssessment;
  /** Strength after the gate is applied. Never raised, only lowered. */
  gatedStrength: CausalStrength;
  /** Set when the declared strength was reduced by the gate. */
  reduction?: { declared: CausalStrength; reason: string };
}

function gate<T extends { strength: CausalStrength }>(
  record: T,
  claim: InfluenceClaim | undefined,
  declaredPaths: TransmissionPath[],
): GatedRecord<T> {
  const assessment = assessInfluence(claim, declaredPaths);
  if (!exceedsCeiling(record.strength, assessment.admissibleCeiling)) {
    return { record, assessment, gatedStrength: record.strength };
  }
  return {
    record,
    assessment,
    gatedStrength: assessment.admissibleCeiling,
    reduction: { declared: record.strength, reason: assessment.note },
  };
}

export function gateHypothesis(h: Hypothesis): GatedRecord<Hypothesis> {
  return gate(h, h.influenceClaim, h.transmissionPaths);
}

export function gateAttribution(a: Attribution, hypothesis?: Hypothesis): GatedRecord<Attribution> {
  const claim = a.influenceClaim ?? hypothesis?.influenceClaim;
  return gate(a, claim, hypothesis?.transmissionPaths ?? []);
}

export function assessPattern(p: PatternObservation): TransmissionAssessment {
  return assessInfluence(p.influenceClaim, []);
}
