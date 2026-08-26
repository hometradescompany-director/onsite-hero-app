/**
 * CropZero SDK — thin integration surface.
 *
 *   const plan = cropZero.plan({ source, preservationMap, target, policy });
 *   const result = await renderer.render({ descriptor, image }, plan);
 *
 * No Atlas concepts, no framework, no network.
 */

import { capabilities } from "./core/capabilities";
import { buildDerivativeManifest, type BuildManifestInput } from "./core/manifest";
import { planMany, type PlanManyRequest, type UniversalPreservationPreview } from "./core/multi-target";
import { buildCandidates, plan as planOne, type PlanRequest } from "./core/planner";
import { BALANCED_POLICY, MANUAL_POLICY, STRICT_POLICY, policyForMode } from "./core/policy";
import { buildPreservationMap } from "./adapters/detector";
import { CropZeroError, isCropZeroError } from "./protocol/errors";
import { PROTOCOL_VERSION, PLANNER_VERSION, isSupportedProtocolVersion } from "./protocol/version";
import type { DerivativeManifest, EngineCapabilities, TransformCandidate, TransformPlan } from "./protocol/types";

export interface CropZeroEngine {
  readonly protocolVersion: typeof PROTOCOL_VERSION;
  readonly plannerVersion: typeof PLANNER_VERSION;
  plan(request: PlanRequest): TransformPlan;
  planMany(request: PlanManyRequest): UniversalPreservationPreview;
  candidates(request: PlanRequest): readonly TransformCandidate[];
  manifest(input: BuildManifestInput): DerivativeManifest;
  capabilities(options?: Parameters<typeof capabilities>[0]): EngineCapabilities;
  policies: { STRICT: typeof STRICT_POLICY; BALANCED: typeof BALANCED_POLICY; MANUAL: typeof MANUAL_POLICY };
}

export const cropZero: CropZeroEngine = {
  protocolVersion: PROTOCOL_VERSION,
  plannerVersion: PLANNER_VERSION,
  plan: planOne,
  planMany,
  candidates: buildCandidates,
  manifest: buildDerivativeManifest,
  capabilities,
  policies: { STRICT: STRICT_POLICY, BALANCED: BALANCED_POLICY, MANUAL: MANUAL_POLICY },
};

export {
  buildPreservationMap,
  policyForMode,
  CropZeroError,
  isCropZeroError,
  isSupportedProtocolVersion,
  PROTOCOL_VERSION,
  PLANNER_VERSION,
};
export type { PlanRequest, PlanManyRequest, UniversalPreservationPreview, BuildManifestInput };
export * from "./protocol/types";
