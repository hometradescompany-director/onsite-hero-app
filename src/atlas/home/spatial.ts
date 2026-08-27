// Atlas Home — spatial layout.
//
// Pure geometry over the SAME AtlasHomeModel the operational view reads. This
// module invents no object, no standing and no signal: it only decides where a
// declared object sits, how bright it is, and which declared lines connect it.
//
// Determinism is a requirement, not a nicety: the same model must always
// produce the same map, so nothing here uses Math.random or Date.

import type {
  AtlasHomeModel,
  AtlasHomeObject,
  AtlasObjectKind,
  AtlasSignal,
  AtlasStanding,
  SignalTone,
} from "./model";

export const SPACE = 1000;
export const SPACE_CENTER = SPACE / 2;

/** Rendered brightness of a body. Read from standing only. */
export type SpatialLuminosity = "bright" | "lit" | "dim" | "dark";

export const STANDING_LIGHT: Record<AtlasStanding, SpatialLuminosity> = {
  "live-registered": "bright",
  "projected-or-derived": "dim",
  "known-not-registered": "lit",
  unknown: "dark",
};

export const LIGHT_OPACITY: Record<SpatialLuminosity, number> = {
  bright: 1,
  lit: 0.78,
  dim: 0.5,
  dark: 0.3,
};

/** Ring definition. Order is the depth order, innermost first. */
export interface SpatialRing {
  kind: AtlasObjectKind;
  label: string;
  radius: number;
  /** Parallax factor: outer rings move slightly more than inner ones. */
  depth: number;
}

export interface SpatialBody {
  object: AtlasHomeObject;
  x: number;
  y: number;
  /** Body radius in space units. */
  r: number;
  ring: SpatialRing;
  angle: number;
  luminosity: SpatialLuminosity;
  /** Signals declared against this object, worst first. */
  signals: AtlasSignal[];
  /** Worst declared tone, or null when nothing is declared against it. */
  tone: SignalTone | null;
}

export interface SpatialEdge {
  id: string;
  fromId: string;
  toId: string;
  /** Containment is the only relation Atlas Home can honestly assert here. */
  kind: "contains";
  /** Whether the child carries a degraded or unresolved signal. */
  strained: boolean;
}

export interface SpatialStar {
  x: number;
  y: number;
  r: number;
  o: number;
  /** Parallax layer, 0 = furthest. */
  layer: number;
}

export interface AtlasSpace {
  bodies: SpatialBody[];
  edges: SpatialEdge[];
  rings: SpatialRing[];
  stars: SpatialStar[];
  root: AtlasHomeObject;
}

const RING_ORDER: { kind: AtlasObjectKind; label: string; radius: number; depth: number }[] = [
  { kind: "hub", label: "Hubs", radius: 210, depth: 1 },
  { kind: "domain", label: "Domains", radius: 330, depth: 1.12 },
  { kind: "building", label: "Buildings", radius: 440, depth: 1.24 },
];

const TONE_RANK: Record<SignalTone, number> = {
  attention: 0,
  unresolved: 1,
  building: 2,
  steady: 3,
};

/** Deterministic 32-bit hash — used for starfield placement only. */
function hash(n: number): number {
  let x = (n ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

/** A fixed, reproducible starfield. Pure depth — carries no meaning. */
export function starfield(count = 140): SpatialStar[] {
  const out: SpatialStar[] = [];
  for (let i = 0; i < count; i += 1) {
    const layer = i % 3;
    out.push({
      x: hash(i * 3 + 1) * SPACE * 1.6 - SPACE * 0.3,
      y: hash(i * 3 + 2) * SPACE * 1.6 - SPACE * 0.3,
      r: 0.6 + hash(i * 3 + 3) * (layer === 2 ? 1.6 : 0.9),
      o: 0.08 + hash(i * 5 + 7) * (layer === 2 ? 0.32 : 0.16),
      layer,
    });
  }
  return out;
}

/** Signals declared against one object, worst first. */
export function signalsFor(model: AtlasHomeModel, objectId: string): AtlasSignal[] {
  return model.signals
    .filter((s) => s.objectId === objectId)
    .sort((a, b) => TONE_RANK[a.tone] - TONE_RANK[b.tone] || a.label.localeCompare(b.label));
}

/**
 * Place every declared object on its ring. Bodies on a ring are ordered by
 * their model order so the map is stable between renders and sessions.
 */
export function layoutAtlasSpace(model: AtlasHomeModel): AtlasSpace {
  const bodies: SpatialBody[] = [];
  const edges: SpatialEdge[] = [];

  const rings: SpatialRing[] = RING_ORDER.map((r) => {
    const count = model.objects.filter((o) => o.kind === r.kind).length;
    // Crowded rings push outward rather than overlapping.
    return { ...r, radius: r.radius + Math.max(0, count - 8) * 7 };
  });

  for (const ring of rings) {
    const members = model.objects.filter((o) => o.kind === ring.kind);
    members.forEach((object, i) => {
      const angle = (i / Math.max(1, members.length)) * Math.PI * 2 - Math.PI / 2;
      const signals = signalsFor(model, object.id);
      const tone = signals.length > 0 ? signals[0].tone : null;
      bodies.push({
        object,
        angle,
        x: SPACE_CENTER + Math.cos(angle) * ring.radius,
        y: SPACE_CENTER + Math.sin(angle) * ring.radius * 0.74,
        r: 11 + object.mass * 13,
        ring,
        luminosity: STANDING_LIGHT[object.standing],
        signals,
        tone,
      });

      edges.push({
        id: `edge:${object.parentId ?? "atlas"}->${object.id}`,
        fromId: object.parentId ?? "atlas",
        toId: object.id,
        kind: "contains",
        strained: tone === "attention" || tone === "unresolved",
      });
    });
  }

  return { bodies, edges, rings, stars: starfield(), root: model.root };
}

/** Ring-relative neighbours, for keyboard traversal. */
export function neighbourOf(
  space: AtlasSpace,
  currentId: string,
  direction: "next" | "prev" | "in" | "out",
): string | null {
  const idx = space.bodies.findIndex((b) => b.object.id === currentId);
  if (idx === -1) return space.bodies[0]?.object.id ?? null;
  const current = space.bodies[idx];
  const onRing = space.bodies.filter((b) => b.ring.kind === current.ring.kind);
  const ringIdx = onRing.findIndex((b) => b.object.id === currentId);

  if (direction === "next") return onRing[(ringIdx + 1) % onRing.length].object.id;
  if (direction === "prev") return onRing[(ringIdx - 1 + onRing.length) % onRing.length].object.id;

  const order = space.rings.map((r) => r.kind);
  const here = order.indexOf(current.ring.kind);
  const target = direction === "in" ? here - 1 : here + 1;
  if (target < 0 || target >= order.length) return null;
  const candidates = space.bodies.filter((b) => b.ring.kind === order[target]);
  if (candidates.length === 0) return null;
  // Nearest by angle keeps the movement spatially honest.
  return candidates.reduce((best, b) =>
    Math.abs(b.angle - current.angle) < Math.abs(best.angle - current.angle) ? b : best,
  ).object.id;
}

/** Counts by luminosity, for the map readout. */
export function surveySpace(space: AtlasSpace): Record<SpatialLuminosity, number> {
  const out: Record<SpatialLuminosity, number> = { bright: 0, lit: 0, dim: 0, dark: 0 };
  for (const b of space.bodies) out[b.luminosity] += 1;
  return out;
}
