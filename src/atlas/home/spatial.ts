// Atlas Home — spatial layout.
//
// Pure geometry over the SAME AtlasHomeModel the operational view reads. This
// module invents no object, no standing and no signal: it only decides where a
// declared object sits, how bright it is, and which declared lines connect it.
//
// Determinism is a requirement, not a nicety: the same model must always
// produce the same map, so nothing here uses Math.random or Date.

import { PILLAR_LABEL, PILLAR_ORDER } from "./model";
import type {
  AtlasHomeModel,
  AtlasHomeObject,
  AtlasObjectKind,
  AtlasPillar,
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

/** One pillar's arc of the module band. Geometry only. */
export interface SpatialSector {
  pillar: AtlasPillar;
  label: string;
  count: number;
  /** Mid-angle of the arc, for the label. */
  angle: number;
  x: number;
  y: number;
}

export interface AtlasSpace {
  bodies: SpatialBody[];
  sectors: SpatialSector[];
  edges: SpatialEdge[];
  rings: SpatialRing[];
  stars: SpatialStar[];
  root: AtlasHomeObject;
}

const RING_ORDER: { kind: AtlasObjectKind; label: string; radius: number; depth: number }[] = [
  { kind: "hub", label: "Hubs", radius: 140, depth: 1 },
  { kind: "domain", label: "Domains", radius: 225, depth: 1.12 },
  { kind: "building", label: "Buildings", radius: 285, depth: 1.24 },
];

/** Modules sit in a band of staggered rows beyond the buildings. */
const MODULE_RING = { kind: "module" as const, label: "Modules", radius: 437, depth: 1.36 };
const MODULE_ROWS = [400, 437, 474] as const;
/** Empty slots left between two pillars so the arcs read as separate. */
const SECTOR_GAP = 1.5;
const SECTOR_LABEL_RADIUS = 370;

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
    return { ...r, radius: r.radius + Math.max(0, count - 8) * 4 };
  });

  const push = (object: AtlasHomeObject, ring: SpatialRing, angle: number) => {
    const signals = signalsFor(model, object.id);
    const tone = signals[0]?.tone ?? null;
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
  };

  for (const ring of rings) {
    const members = model.objects.filter((o) => o.kind === ring.kind);
    members.forEach((object, i) => {
      push(object, ring, (i / Math.max(1, members.length)) * Math.PI * 2 - Math.PI / 2);
    });
  }

  // Modules: one arc per pillar, in pillar order, staggered across rows so a
  // crowded band stays legible. Order inside an arc is the model order.
  const sectors: SpatialSector[] = [];
  const modules = model.objects.filter((o) => o.kind === "module");
  if (modules.length > 0) {
    const groups = PILLAR_ORDER.map((pillar) => ({
      pillar,
      members: modules.filter((o) => (o.pillar ?? "unresolved") === pillar),
    })).filter((g) => g.members.length > 0);
    const slots = modules.length + groups.length * SECTOR_GAP;
    const step = (Math.PI * 2) / slots;
    let slot = SECTOR_GAP / 2;
    let placed = 0;
    for (const g of groups) {
      const start = slot;
      for (const object of g.members) {
        const radius = MODULE_ROWS[placed % MODULE_ROWS.length] ?? MODULE_RING.radius;
        push(object, { ...MODULE_RING, radius }, slot * step - Math.PI / 2);
        slot += 1;
        placed += 1;
      }
      const angle = ((start + slot - 1) / 2) * step - Math.PI / 2;
      sectors.push({
        pillar: g.pillar,
        label: PILLAR_LABEL[g.pillar],
        count: g.members.length,
        angle,
        x: SPACE_CENTER + Math.cos(angle) * SECTOR_LABEL_RADIUS,
        y: SPACE_CENTER + Math.sin(angle) * SECTOR_LABEL_RADIUS * 0.74,
      });
      slot += SECTOR_GAP;
    }
    rings.push({ ...MODULE_RING });
  }

  return { bodies, edges, rings, sectors, stars: starfield(), root: model.root };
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
