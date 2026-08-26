/**
 * CropZero Adapters — ExamplePlatform integration.
 *
 * A generic global platform requests four derivatives. It supplies the source,
 * optionally its own detector output, and inspects integrity outcomes. It never
 * needs to know that Atlas exists.
 */

import { planMany, type UniversalPreservationPreview } from "../core/multi-target";
import { policyForMode } from "../core/policy";
import type { ContentRegion, IntegrityMode, NormalisedPoint, SourceDescriptor, TransformPlan } from "../protocol/types";
import { buildPreservationMap, type DetectionResult } from "./detector";
import { EXAMPLE_PLATFORM_PRESETS, presetFrames } from "./presets/generic-frames";

export interface ExamplePlatformRequest {
  readonly source: SourceDescriptor;
  /** The platform's own vision stack output, if it has one. */
  readonly detections?: readonly DetectionResult[];
  readonly humanRegions?: readonly ContentRegion[];
  readonly focalPoint?: NormalisedPoint;
  readonly mode?: IntegrityMode;
  /** Subset of surfaces; defaults to all four. */
  readonly surfaces?: readonly string[];
}

export interface ExamplePlatformOutcome {
  readonly surface: string;
  readonly plan: TransformPlan;
  readonly status: string;
  readonly reasons: readonly string[];
}

export interface ExamplePlatformResponse {
  readonly outcomes: readonly ExamplePlatformOutcome[];
  readonly preview: UniversalPreservationPreview;
}

export function planForExamplePlatform(request: ExamplePlatformRequest): ExamplePlatformResponse {
  const presets = request.surfaces
    ? EXAMPLE_PLATFORM_PRESETS.filter((preset) => request.surfaces!.includes(preset.surface))
    : EXAMPLE_PLATFORM_PRESETS;

  const preservationMap = buildPreservationMap(request.source, request.detections ?? [], {
    ...(request.humanRegions ? { humanRegions: request.humanRegions } : {}),
    ...(request.focalPoint ? { focalPoint: request.focalPoint } : {}),
  });

  const preview = planMany({
    source: request.source,
    preservationMap,
    targets: presetFrames(presets),
    policy: policyForMode(request.mode ?? "STRICT"),
  });

  const outcomes = preview.plans.map((plan, index) => ({
    surface: presets[index]!.surface,
    plan,
    status: plan.integrity.status,
    reasons: plan.integrity.reasons,
  }));

  return { outcomes, preview };
}
