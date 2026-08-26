/**
 * CropZero Benchmark — baseline strategies to compare against.
 * These are deliberately conventional: they begin with the rectangle.
 */

import { clamp, maxAspectRect } from "../core/geometry";
import type { NormalisedRect, PreservationMap, SourceDescriptor, TargetFrame } from "../protocol/types";

export type BaselineId = "CENTER_CROP" | "FOCAL_POINT_CROP" | "FIT_WITH_PADDING" | "SALIENCE_CROP";

export interface BaselineOutcome {
  readonly baseline: BaselineId;
  /** Visible source region. */
  readonly sourceRect: NormalisedRect;
  /** Fraction of the output that is padding. */
  readonly syntheticArea: number;
}

export function runBaseline(
  baseline: BaselineId,
  source: SourceDescriptor,
  map: PreservationMap,
  target: TargetFrame,
): BaselineOutcome {
  const size = maxAspectRect(source.width, source.height, target.aspect.w, target.aspect.h);
  if (baseline === "FIT_WITH_PADDING") {
    const sourceAspect = source.width / source.height;
    const targetAspect = target.aspect.w / target.aspect.h;
    const destArea = sourceAspect > targetAspect ? targetAspect / sourceAspect : sourceAspect / targetAspect;
    return { baseline, sourceRect: { x: 0, y: 0, w: 1, h: 1 }, syntheticArea: clamp(1 - destArea, 0, 1) };
  }
  let focal = { x: 0.5, y: 0.5 };
  if (baseline === "FOCAL_POINT_CROP" && map.focalPoint) focal = { x: map.focalPoint.x, y: map.focalPoint.y };
  if (baseline === "SALIENCE_CROP") {
    const salience = map.regions.filter((r) => r.kind === "salience" || r.preservation === "SHOULD_PRESERVE");
    if (salience.length > 0) {
      const sx = salience.reduce((s, r) => s + (r.rect.x + r.rect.w / 2), 0) / salience.length;
      const sy = salience.reduce((s, r) => s + (r.rect.y + r.rect.h / 2), 0) / salience.length;
      focal = { x: sx, y: sy };
    }
  }
  const x = clamp(focal.x - size.w / 2, 0, 1 - size.w);
  const y = clamp(focal.y - size.h / 2, 0, 1 - size.h);
  return { baseline, sourceRect: { x, y, w: size.w, h: size.h }, syntheticArea: 0 };
}

export const BASELINES: readonly BaselineId[] = ["CENTER_CROP", "FOCAL_POINT_CROP", "FIT_WITH_PADDING", "SALIENCE_CROP"];
