/**
 * CropZero Adapters — generic platform integration entrypoint.
 *
 * One call for an integrating platform: supply a source descriptor, whatever
 * detections your own vision stack already produces (or human-pinned regions),
 * the target frames you actually publish to, and an integrity mode. You get
 * deterministic plans plus machine-readable integrity reasons back.
 *
 * This is a thin composition of buildPreservationMap + planMany. It contains no
 * planning logic of its own and no platform-specific names.
 */

import { planMany, type UniversalPreservationPreview } from "../core/multi-target";
import { policyForMode } from "../core/policy";
import type {
  ContentRegion,
  IntegrityMode,
  IntegrityStatus,
  NormalisedPoint,
  NormalisedRect,
  SourceDescriptor,
  TargetFrame,
  TargetPreset,
  TransformConstraint,
  TransformPlan,
} from "../protocol/types";
import { buildPreservationMap, type DetectionResult } from "./detector";

export interface PlanTargetsRequest {
  readonly source: SourceDescriptor;
  /** Output of the caller's own detector(s). Optional. */
  readonly detections?: readonly DetectionResult[];
  /** Human-pinned protected regions. These outrank detector proposals. */
  readonly protectedRegions?: readonly ContentRegion[];
  readonly focalPoint?: NormalisedPoint;
  readonly exclusions?: readonly NormalisedRect[];
  /** Caller-supplied frames and/or presets. CropZero ships no mandatory frames. */
  readonly targets: readonly (TargetFrame | TargetPreset)[];
  readonly mode?: IntegrityMode;
  /** Explicit policy overrides the mode when supplied. */
  readonly policy?: TransformConstraint;
}

export interface PlanTargetsOutcome {
  readonly targetId: string;
  /** Present only when the caller supplied a preset. */
  readonly presetId?: string;
  readonly plan: TransformPlan;
  readonly status: IntegrityStatus;
  readonly reasons: readonly string[];
}

export interface PlanTargetsResponse {
  readonly outcomes: readonly PlanTargetsOutcome[];
  readonly preview: UniversalPreservationPreview;
  readonly policy: TransformConstraint;
}

function isPreset(target: TargetFrame | TargetPreset): target is TargetPreset {
  return (target as TargetPreset).presetId !== undefined;
}

/** Plan every caller-supplied target against one preservation map. */
export function planTargets(request: PlanTargetsRequest): PlanTargetsResponse {
  const frames = request.targets.map((t) => (isPreset(t) ? t.frame : t));
  const presetIds = request.targets.map((t) => (isPreset(t) ? t.presetId : undefined));

  const preservationMap = buildPreservationMap(request.source, request.detections ?? [], {
    ...(request.protectedRegions ? { humanRegions: request.protectedRegions } : {}),
    ...(request.focalPoint ? { focalPoint: request.focalPoint } : {}),
    ...(request.exclusions ? { exclusions: request.exclusions } : {}),
  });

  const policy = request.policy ?? policyForMode(request.mode ?? "STRICT");
  const preview = planMany({ source: request.source, preservationMap, targets: frames, policy });

  const outcomes = preview.plans.map((plan, index) => ({
    targetId: plan.targetId,
    ...(presetIds[index] ? { presetId: presetIds[index]! } : {}),
    plan,
    status: plan.integrity.status,
    reasons: plan.integrity.reasons,
  }));

  return { outcomes, preview, policy };
}
