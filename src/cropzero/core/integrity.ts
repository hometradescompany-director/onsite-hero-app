/**
 * CropZero Core — explainable integrity evaluator.
 *
 * There is no single mysterious score: every classification is derived from
 * named, machine-readable factors and reasons.
 */

import { area, intersect, retention } from "./geometry";
import type {
  ContentRegion,
  IntegrityAssessment,
  IntegrityFactor,
  IntegrityStatus,
  NormalisedRect,
  PreservationMap,
  TransformConstraint,
  TransformStrategy,
} from "../protocol/types";

export interface IntegrityInput {
  readonly preservationMap: PreservationMap;
  /** Visible region of the source in the derivative. */
  readonly sourceRect: NormalisedRect;
  /** Fraction of the output that is synthetic padding (0..1). */
  readonly syntheticArea: number;
  /** Output pixels per source pixel along the longest axis. */
  readonly scale: number;
  readonly strategy: TransformStrategy;
  readonly policy: TransformConstraint;
  /** Focal displacement (0..1) between requested focal point and output centre. */
  readonly focalDisplacement: number;
}

const CLIP_THRESHOLD = 0.995;

function classRegions(map: PreservationMap, cls: ContentRegion["preservation"]): readonly ContentRegion[] {
  return map.regions.filter((region) => region.preservation === cls);
}

function averageRetention(regions: readonly ContentRegion[], visible: NormalisedRect): number | null {
  if (regions.length === 0) return null;
  const total = regions.reduce((sum, region) => sum + retention(region.rect, visible), 0);
  return total / regions.length;
}

function clippedKinds(regions: readonly ContentRegion[], visible: NormalisedRect): string[] {
  const kinds = new Set<string>();
  for (const region of regions) {
    const kept = retention(region.rect, visible);
    if (kept < CLIP_THRESHOLD) kinds.add(region.kind);
  }
  return [...kinds].sort();
}

export function evaluateIntegrity(input: IntegrityInput): IntegrityAssessment {
  const { preservationMap: map, sourceRect: visible, policy } = input;
  const factors: IntegrityFactor[] = [];
  const reasons: string[] = [];

  const must = classRegions(map, "MUST_PRESERVE");
  const should = classRegions(map, "SHOULD_PRESERVE");
  const unknown = classRegions(map, "UNKNOWN");

  const mustRetention = averageRetention(must, visible);
  const shouldRetention = averageRetention(should, visible);
  const unknownRetention = averageRetention(unknown, visible);

  factors.push({
    factor: "must_preserve_retention",
    value: mustRetention ?? 1,
    detail: must.length === 0 ? "no MUST_PRESERVE regions declared" : `${must.length} region(s)`,
  });
  factors.push({
    factor: "should_preserve_retention",
    value: shouldRetention ?? 1,
    detail: should.length === 0 ? "no SHOULD_PRESERVE regions declared" : `${should.length} region(s)`,
  });
  factors.push({
    factor: "unknown_region_retention",
    value: unknownRetention ?? 1,
    detail: "UNKNOWN is never treated as SAFE_TO_LOSE",
  });

  const salience = map.regions.filter((r) => r.kind === "salience");
  const salienceRetention = averageRetention(salience, visible);
  factors.push({ factor: "salience_retention", value: salienceRetention ?? 1 });

  const mustClipped = clippedKinds(must, visible);
  const shouldClipped = clippedKinds(should, visible);
  const allClipped = clippedKinds([...must, ...should], visible);
  for (const kind of allClipped) {
    if (kind === "face") reasons.push("face_region_clipped");
    else if (kind === "person") reasons.push("person_region_clipped");
    else if (kind === "text") reasons.push("text_region_clipped");
    else if (kind === "logo") reasons.push("logo_region_clipped");
    else reasons.push(`object_boundary_clipped:${kind}`);
  }

  factors.push({ factor: "synthetic_area", value: 1 - input.syntheticArea, detail: `${(input.syntheticArea * 100).toFixed(1)}% padded` });
  factors.push({ factor: "unused_frame_area", value: 1 - input.syntheticArea });
  factors.push({ factor: "focal_point_retention", value: 1 - input.focalDisplacement });
  factors.push({
    factor: "source_to_output_scale",
    value: input.scale > policy.maxUpscale ? 0 : 1,
    detail: `${input.scale.toFixed(3)}x (max ${policy.maxUpscale}x)`,
  });
  const complexity: Record<TransformStrategy, number> = {
    DIRECT_FIT: 1,
    SAFE_CROP: 0.9,
    COMPOSITION_SHIFT: 0.8,
    SCALE_REPOSITION: 0.7,
    CANVAS_EXTENSION: 0.6,
    REVIEW_REQUIRED: 0,
  };
  factors.push({ factor: "transformation_complexity", value: complexity[input.strategy], detail: input.strategy });

  const visibleArea = area(visible);
  factors.push({ factor: "composition_displacement", value: visibleArea > 0 ? Math.min(1, visibleArea) : 0 });

  let status: IntegrityStatus;
  const mustLoss = mustRetention !== null && mustRetention < policy.mustPreserveRetention - 1e-9;
  const mustHardLoss = must.some((region) => retention(region.rect, visible) < 0.5);
  const mustBoundaryTouch = must.some((region) => {
    const kept = retention(region.rect, visible);
    return kept < CLIP_THRESHOLD;
  });

  if (input.strategy === "REVIEW_REQUIRED") {
    status = mustHardLoss ? "REJECTED" : "NEEDS_REVIEW";
    reasons.push("no_non_destructive_transform_available");
  } else if (mustHardLoss) {
    status = "REJECTED";
    reasons.push("must_preserve_region_majority_lost");
  } else if (mustLoss || mustBoundaryTouch) {
    status = "NEEDS_REVIEW";
    reasons.push("must_preserve_region_intersects_crop_boundary");
  } else if (input.scale > policy.maxUpscale) {
    status = "NEEDS_REVIEW";
    reasons.push("upscale_exceeds_policy");
  } else if (input.syntheticArea > policy.maxSyntheticArea + 1e-9) {
    status = "NEEDS_REVIEW";
    reasons.push("synthetic_area_exceeds_policy");
  } else if (shouldRetention !== null && shouldRetention < policy.shouldPreserveRetention - 1e-9) {
    status = "NEEDS_REVIEW";
    reasons.push("detected_should_preserve_retention_below_threshold");
  } else if (input.syntheticArea > 1e-6) {
    status = "PADDED";
    reasons.push("representation_extended_rather_than_cropped");
  } else if (input.strategy === "DIRECT_FIT" || input.strategy === "SAFE_CROP") {
    status = "SAFE";
  } else {
    status = "SAFE_WITH_REFRAME";
    reasons.push("composition_repositioned_to_retain_protected_content");
  }

  if (policy.mode === "MANUAL" && status !== "SAFE") {
    if (status !== "REJECTED") {
      status = "NEEDS_REVIEW";
      reasons.push("manual_mode_requires_human_approval");
    }
  }

  if (mustClipped.length > 0) reasons.push("must_preserve_region_clipped");
  if (shouldClipped.length > 0) reasons.push("should_preserve_region_clipped");
  if (unknownRetention !== null && unknownRetention < 1) reasons.push("unknown_region_partially_lost");

  const weighted =
    0.4 * (mustRetention ?? 1) +
    0.2 * (shouldRetention ?? 1) +
    0.1 * (unknownRetention ?? 1) +
    0.1 * (1 - input.syntheticArea) +
    0.1 * (1 - input.focalDisplacement) +
    0.1 * complexity[input.strategy];

  const score = status === "REJECTED" ? 0 : Number(Math.max(0, Math.min(1, weighted)).toFixed(6));

  return {
    status,
    score,
    factors: factors.map((f) => ({ ...f, value: Number(Math.max(0, Math.min(1, f.value)).toFixed(6)) })),
    reasons: [...new Set(reasons)].sort(),
    mode: policy.mode,
  };
}

/** Guard used by the conformance suite: SAFE is impossible under MUST loss. */
export function assessmentContradictsProtectedLoss(
  assessment: IntegrityAssessment,
  map: PreservationMap,
  visible: NormalisedRect,
): boolean {
  const safeStatuses: IntegrityStatus[] = ["SAFE", "SAFE_WITH_REFRAME", "PADDED"];
  if (!safeStatuses.includes(assessment.status)) return false;
  return map.regions.some(
    (region) =>
      region.preservation === "MUST_PRESERVE" &&
      (intersect(region.rect, visible) === null || retention(region.rect, visible) < CLIP_THRESHOLD),
  );
}
