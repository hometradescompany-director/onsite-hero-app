// Cosmos scene-window projection.
//
// This module is the rendering seam that keeps client work bounded. It owns
// no Atlas truth and emits no events. Today it projects from the local focused
// node; a future remote spatial source can satisfy the same request without
// shipping the complete universe to the device.

import type { CosmosNode } from "./types";

export type CosmosSceneLod = "overview" | "standard" | "detail";

export interface CosmosSceneBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface CosmosPlacedBody {
  node: CosmosNode;
  x: number;
  y: number;
  r: number;
  ring: number;
}

export interface CosmosSceneRequest {
  bounds: CosmosSceneBounds;
  /** Effective world-to-screen scale after fit and user zoom. */
  scale: number;
  /** World-space margin around the visible frame. */
  overscan?: number;
  /** Hard client rendering ceiling. */
  maxBodies?: number;
  /** A selected identity remains inspectable even when just outside the frame. */
  selectedId?: string;
}

export interface CosmosSceneWindow {
  focusId: string;
  lod: CosmosSceneLod;
  bodies: CosmosPlacedBody[];
  candidateCount: number;
  inBoundsCount: number;
  omittedOutOfBounds: number;
  omittedByBudget: number;
  maxBodies: number;
}

/**
 * Source-neutral candidate packet.
 *
 * A local adapter may populate this from a CosmosNode. A remote spatial source
 * may populate it from an index without materialising the complete focus tree
 * on the client. If the source already culled bodies outside the requested
 * window, it must report that number through upstreamOmittedOutOfBounds.
 */
export interface CosmosSceneCandidates {
  focusId: string;
  bodies: readonly CosmosPlacedBody[];
  upstreamOmittedOutOfBounds?: number;
}

const VIEW = 900;
const CENTER = VIEW / 2;
export const DEFAULT_SCENE_BUDGET = 96;
export const DEFAULT_SCENE_OVERSCAN = 72;

const LIGHT_PRIORITY: Record<CosmosNode["luminosity"], number> = {
  bright: 4,
  lit: 3,
  dim: 2,
  dark: 1,
};

/** Deterministic orbital geometry for the immediate children of a focus. */
export function layoutSceneBodies(focus: CosmosNode): CosmosPlacedBody[] {
  const inner = focus.children.filter((child) => child.kind !== "belt");
  const belt = focus.children.filter((child) => child.kind === "belt");
  const out: CosmosPlacedBody[] = [];

  const ringFor = (count: number, base: number) =>
    count <= 6 ? base : base + Math.min(120, (count - 6) * 8);

  const innerRing = ringFor(inner.length, focus.kind === "universe" ? 250 : 200);

  inner.forEach((node, index) => {
    const angle =
      (index / Math.max(1, inner.length)) * Math.PI * 2 - Math.PI / 2;
    out.push({
      node,
      x: CENTER + Math.cos(angle) * innerRing,
      y: CENTER + Math.sin(angle) * innerRing * 0.72,
      r: 16 + node.mass * 10,
      ring: innerRing,
    });
  });

  const beltRing = innerRing + 130;
  belt.forEach((node, index) => {
    const angle =
      (index / Math.max(1, belt.length)) * Math.PI * 2 -
      Math.PI / 2 +
      0.18;
    out.push({
      node,
      x: CENTER + Math.cos(angle) * beltRing,
      y: CENTER + Math.sin(angle) * beltRing * 0.72,
      r: 6 + node.mass * 4,
      ring: beltRing,
    });
  });

  return out;
}

export function sceneLodForScale(scale: number): CosmosSceneLod {
  if (!Number.isFinite(scale) || scale <= 0) return "overview";
  if (scale < 0.85) return "overview";
  if (scale < 2.1) return "standard";
  return "detail";
}

function intersects(
  body: CosmosPlacedBody,
  bounds: CosmosSceneBounds,
  overscan: number,
): boolean {
  const margin = Math.max(0, overscan) + body.r;
  return (
    body.x >= bounds.minX - margin &&
    body.x <= bounds.maxX + margin &&
    body.y >= bounds.minY - margin &&
    body.y <= bounds.maxY + margin
  );
}

function finiteBudget(value: number | undefined): number {
  if (!Number.isFinite(value)) return DEFAULT_SCENE_BUDGET;
  return Math.max(1, Math.min(512, Math.floor(value!)));
}

/**
 * Project an already-sourced candidate packet into the bounded render window.
 *
 * This is the source-neutral contract. The caller may source candidates from
 * local Cosmos geometry, a server-side spatial index, a cache, or another
 * bounded transport. No CosmosNode tree is required here.
 */
export function projectSceneCandidates(
  candidates: CosmosSceneCandidates,
  request: CosmosSceneRequest,
): CosmosSceneWindow {
  const all = [...candidates.bodies];
  const maxBodies = finiteBudget(request.maxBodies);
  const overscan = Number.isFinite(request.overscan)
    ? Math.max(0, request.overscan!)
    : DEFAULT_SCENE_OVERSCAN;

  const selected = request.selectedId
    ? all.find((body) => body.node.id === request.selectedId)
    : undefined;

  const inBounds = all.filter((body) =>
    intersects(body, request.bounds, overscan),
  );

  if (selected && !inBounds.some((body) => body.node.id === selected.node.id)) {
    inBounds.push(selected);
  }

  const centerX = (request.bounds.minX + request.bounds.maxX) / 2;
  const centerY = (request.bounds.minY + request.bounds.maxY) / 2;
  const originalIndex = new Map(all.map((body, index) => [body.node.id, index]));

  const ranked = [...inBounds].sort((a, b) => {
    const aSelected = a.node.id === request.selectedId ? 1 : 0;
    const bSelected = b.node.id === request.selectedId ? 1 : 0;
    if (aSelected !== bSelected) return bSelected - aSelected;

    const light =
      LIGHT_PRIORITY[b.node.luminosity] - LIGHT_PRIORITY[a.node.luminosity];
    if (light !== 0) return light;

    if (a.node.mass !== b.node.mass) return b.node.mass - a.node.mass;

    const da = Math.hypot(a.x - centerX, a.y - centerY);
    const db = Math.hypot(b.x - centerX, b.y - centerY);
    if (da !== db) return da - db;

    return a.node.id.localeCompare(b.node.id);
  });

  const chosenIds = new Set(
    ranked.slice(0, maxBodies).map((body) => body.node.id),
  );

  const bodies = inBounds
    .filter((body) => chosenIds.has(body.node.id))
    .sort(
      (a, b) =>
        (originalIndex.get(a.node.id) ?? 0) -
        (originalIndex.get(b.node.id) ?? 0),
    );

  const upstreamOmittedOutOfBounds = Number.isFinite(
    candidates.upstreamOmittedOutOfBounds,
  )
    ? Math.max(0, Math.floor(candidates.upstreamOmittedOutOfBounds!))
    : 0;
  const locallyOmittedOutOfBounds = Math.max(0, all.length - inBounds.length);

  return {
    focusId: candidates.focusId,
    lod: sceneLodForScale(request.scale),
    bodies,
    candidateCount: all.length + upstreamOmittedOutOfBounds,
    inBoundsCount: inBounds.length,
    omittedOutOfBounds:
      upstreamOmittedOutOfBounds + locallyOmittedOutOfBounds,
    omittedByBudget: Math.max(0, inBounds.length - bodies.length),
    maxBodies,
  };
}

/**
 * Local compatibility adapter.
 *
 * Current Atlas Cosmos is still small enough to derive candidates from the
 * focused node in memory. Keeping that derivation here prevents the renderer
 * from depending on local tree materialisation once a remote source exists.
 */
export function projectSceneWindow(
  focus: CosmosNode,
  request: CosmosSceneRequest,
): CosmosSceneWindow {
  return projectSceneCandidates(
    {
      focusId: focus.id,
      bodies: layoutSceneBodies(focus),
    },
    request,
  );
}

export function worldBoundsForCamera(input: {
  viewMinX: number;
  viewMinY: number;
  viewWidth: number;
  viewHeight: number;
  offsetX: number;
  offsetY: number;
  scale: number;
}): CosmosSceneBounds {
  const scale =
    Number.isFinite(input.scale) && input.scale > 0 ? input.scale : 1;

  const invertX = (screenX: number) =>
    CENTER + (screenX - input.offsetX - CENTER) / scale;
  const invertY = (screenY: number) =>
    CENTER + (screenY - input.offsetY - CENTER) / scale;

  const minX = invertX(input.viewMinX);
  const minY = invertY(input.viewMinY);
  const maxX = invertX(input.viewMinX + input.viewWidth);
  const maxY = invertY(input.viewMinY + input.viewHeight);

  return {
    minX: Math.min(minX, maxX),
    minY: Math.min(minY, maxY),
    maxX: Math.max(minX, maxX),
    maxY: Math.max(minY, maxY),
  };
}
