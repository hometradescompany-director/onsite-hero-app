/** CropZero Core — pure geometry helpers. No side effects, no globals. */

import type { NormalisedRect } from "../protocol/types";

export const EPS = 1e-6;

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function area(rect: NormalisedRect): number {
  return Math.max(0, rect.w) * Math.max(0, rect.h);
}

export function intersect(a: NormalisedRect, b: NormalisedRect): NormalisedRect | null {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const right = Math.min(a.x + a.w, b.x + b.w);
  const bottom = Math.min(a.y + a.h, b.y + b.h);
  if (right - x <= 0 || bottom - y <= 0) return null;
  return { x, y, w: right - x, h: bottom - y };
}

export function contains(outer: NormalisedRect, inner: NormalisedRect): boolean {
  return (
    inner.x >= outer.x - EPS &&
    inner.y >= outer.y - EPS &&
    inner.x + inner.w <= outer.x + outer.w + EPS &&
    inner.y + inner.h <= outer.y + outer.h + EPS
  );
}

export function union(rects: readonly NormalisedRect[]): NormalisedRect | null {
  if (rects.length === 0) return null;
  let x = Infinity;
  let y = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const rect of rects) {
    x = Math.min(x, rect.x);
    y = Math.min(y, rect.y);
    right = Math.max(right, rect.x + rect.w);
    bottom = Math.max(bottom, rect.y + rect.h);
  }
  return { x, y, w: right - x, h: bottom - y };
}

export function centre(rect: NormalisedRect): { x: number; y: number } {
  return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
}

/**
 * Retention of `region` inside `visible`, expressed as the surviving fraction
 * of the region's own area.
 */
export function retention(region: NormalisedRect, visible: NormalisedRect): number {
  const regionArea = area(region);
  if (regionArea <= 0) return 0;
  const overlap = intersect(region, visible);
  return overlap ? clamp(area(overlap) / regionArea, 0, 1) : 0;
}

/**
 * Largest rect of the given pixel aspect ratio that fits inside the source,
 * expressed in normalised source coordinates.
 */
export function maxAspectRect(
  sourceWidth: number,
  sourceHeight: number,
  aspectW: number,
  aspectH: number,
): { w: number; h: number } {
  const sourceAspect = sourceWidth / sourceHeight;
  const targetAspect = aspectW / aspectH;
  if (targetAspect > sourceAspect) {
    // Width-limited: full width, reduced height.
    return { w: 1, h: sourceAspect / targetAspect };
  }
  return { w: targetAspect / sourceAspect, h: 1 };
}

/**
 * Smallest rect of the given target aspect (in normalised source coordinates)
 * that contains `must`. May exceed the unit square — the caller decides whether
 * that means extension or rejection.
 */
export function minAspectRectContaining(
  must: NormalisedRect,
  sourceWidth: number,
  sourceHeight: number,
  aspectW: number,
  aspectH: number,
): { w: number; h: number } {
  const targetAspect = aspectW / aspectH;
  const mustPixelW = must.w * sourceWidth;
  const mustPixelH = must.h * sourceHeight;
  const mustAspect = mustPixelW / mustPixelH;
  if (mustAspect > targetAspect) {
    const pixelH = mustPixelW / targetAspect;
    return { w: must.w, h: pixelH / sourceHeight };
  }
  const pixelW = mustPixelH * targetAspect;
  return { w: pixelW / sourceWidth, h: must.h };
}

/** Position a rect of size w/h so it contains `must` and stays inside 0..1 where possible. */
export function positionRect(
  size: { w: number; h: number },
  must: NormalisedRect | null,
  focal: { x: number; y: number },
): NormalisedRect {
  let x = focal.x - size.w / 2;
  let y = focal.y - size.h / 2;
  if (must) {
    if (size.w >= must.w) x = clamp(x, must.x + must.w - size.w, must.x);
    else x = clamp(x, must.x, must.x + must.w - size.w);
    if (size.h >= must.h) y = clamp(y, must.y + must.h - size.h, must.y);
    else y = clamp(y, must.y, must.y + must.h - size.h);
  }
  if (size.w <= 1) x = clamp(x, 0, 1 - size.w);
  else x = (1 - size.w) / 2;
  if (size.h <= 1) y = clamp(y, 0, 1 - size.h);
  else y = (1 - size.h) / 2;
  return { x, y, w: size.w, h: size.h };
}

export function roundRect(rect: NormalisedRect, precision = 6): NormalisedRect {
  const f = (n: number) => Number(n.toFixed(precision));
  return { x: f(rect.x), y: f(rect.y), w: f(rect.w), h: f(rect.h) };
}
