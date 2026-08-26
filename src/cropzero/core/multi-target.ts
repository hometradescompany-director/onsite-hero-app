/**
 * CropZero Core — multi-target reasoning.
 *
 * "What composition survives this entire publication family?" rather than
 * "what does each crop look like independently?".
 */

import { intersect, retention } from "./geometry";
import { plan, type PlanRequest } from "./planner";
import type {
  NormalisedRect,
  PreservationMap,
  SourceDescriptor,
  TargetFrame,
  TransformConstraint,
  TransformPlan,
} from "../protocol/types";

export type SurvivalScope = "all" | "some" | "one" | "none";

export interface RegionSurvival {
  readonly regionId: string;
  readonly preservation: string;
  readonly scope: SurvivalScope;
  readonly survivingTargets: readonly string[];
  readonly lostTargets: readonly string[];
}

export interface UniversalPreservationPreview {
  readonly plans: readonly TransformPlan[];
  readonly regions: readonly RegionSurvival[];
  /** Intersection of every plan's visible source rect, when one exists. */
  readonly commonPreservationRegion: NormalisedRect | null;
  readonly needsReviewTargets: readonly string[];
  readonly rejectedTargets: readonly string[];
}

export interface PlanManyRequest {
  readonly source: SourceDescriptor;
  readonly preservationMap: PreservationMap;
  readonly targets: readonly TargetFrame[];
  readonly policy?: TransformConstraint;
}

const RETAINED = 0.995;

export function planMany(request: PlanManyRequest): UniversalPreservationPreview {
  const plans = request.targets.map((target) =>
    plan({
      source: request.source,
      preservationMap: request.preservationMap,
      target,
      policy: request.policy,
    } satisfies PlanRequest),
  );

  const regions: RegionSurvival[] = request.preservationMap.regions.map((region) => {
    const surviving: string[] = [];
    const lost: string[] = [];
    for (const p of plans) {
      if (retention(region.rect, p.sourceRect) >= RETAINED) surviving.push(p.targetId);
      else lost.push(p.targetId);
    }
    const scope: SurvivalScope =
      surviving.length === 0
        ? "none"
        : surviving.length === plans.length
          ? "all"
          : surviving.length === 1
            ? "one"
            : "some";
    return { regionId: region.id, preservation: region.preservation, scope, survivingTargets: surviving, lostTargets: lost };
  });

  let common: NormalisedRect | null = plans.length > 0 ? plans[0]!.sourceRect : null;
  for (const p of plans.slice(1)) {
    if (!common) break;
    common = intersect(common, p.sourceRect);
  }

  return {
    plans,
    regions,
    commonPreservationRegion: common,
    needsReviewTargets: plans.filter((p) => p.integrity.status === "NEEDS_REVIEW").map((p) => p.targetId),
    rejectedTargets: plans.filter((p) => p.integrity.status === "REJECTED").map((p) => p.targetId),
  };
}
