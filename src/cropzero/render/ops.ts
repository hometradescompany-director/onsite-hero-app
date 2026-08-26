/**
 * CropZero Render — pure plan→operation compilation.
 *
 * Kept separate from any canvas so operations are testable in a plain runtime
 * and so server/native renderers can execute the identical instructions.
 */

import { CropZeroError } from "../protocol/errors";
import { validateTransformPlan } from "../protocol/validate";
import type { ExtensionStrategy, PixelSize, SourceDescriptor, TransformPlan } from "../protocol/types";

export interface PixelRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface RenderOps {
  readonly canvas: PixelSize;
  /** Background/extension fill executed before the source draw, if any. */
  readonly extension: { readonly strategy: ExtensionStrategy } | null;
  /** Region of the IMMUTABLE source to read. */
  readonly src: PixelRect;
  /** Where that region lands in the output. */
  readonly dest: PixelRect;
  readonly syntheticAreaFraction: number;
}

export function compileRenderOps(source: SourceDescriptor, plan: TransformPlan): RenderOps {
  validateTransformPlan(plan);
  if (plan.sourceId !== source.sourceId) {
    throw new CropZeroError("PLAN_TAMPERED", "plan does not belong to the supplied source", [
      { field: "sourceId", message: `${plan.sourceId} != ${source.sourceId}` },
    ]);
  }
  if (plan.integrity.status === "REJECTED") {
    throw new CropZeroError("NO_SAFE_TRANSFORM", "plan was rejected by the integrity engine", [
      { field: "reasons", message: plan.integrity.reasons.join(",") },
    ]);
  }

  const src: PixelRect = {
    x: Math.round(plan.sourceRect.x * source.width),
    y: Math.round(plan.sourceRect.y * source.height),
    width: Math.max(1, Math.round(plan.sourceRect.w * source.width)),
    height: Math.max(1, Math.round(plan.sourceRect.h * source.height)),
  };
  if (src.x + src.width > source.width + 1 || src.y + src.height > source.height + 1) {
    throw new CropZeroError("PLAN_TAMPERED", "plan source rect exceeds source bounds");
  }

  const dest: PixelRect = {
    x: Math.round(plan.placement.dest.x * plan.output.width),
    y: Math.round(plan.placement.dest.y * plan.output.height),
    width: Math.max(1, Math.round(plan.placement.dest.w * plan.output.width)),
    height: Math.max(1, Math.round(plan.placement.dest.h * plan.output.height)),
  };

  const destArea = dest.width * dest.height;
  const canvasArea = plan.output.width * plan.output.height;

  return {
    canvas: plan.output,
    extension: plan.extension,
    src,
    dest,
    syntheticAreaFraction: Math.max(0, 1 - destArea / canvasArea),
  };
}
