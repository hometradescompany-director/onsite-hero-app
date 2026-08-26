/**
 * CropZero Core — portable derivative manifest.
 *
 * Contains no pixels, no base64, no Atlas provenance structures. Every
 * derivative records the immutable parent source, never another derivative.
 */

import { stableDigest } from "../protocol/hash";
import type {
  DerivativeManifest,
  PreservationMap,
  RendererIdentity,
  SourceDescriptor,
  SourceMimeType,
  TargetFrame,
  TransformPlan,
} from "../protocol/types";
import { PROTOCOL_VERSION } from "../protocol/version";

export interface BuildManifestInput {
  readonly source: SourceDescriptor;
  readonly preservationMap: PreservationMap;
  readonly target: TargetFrame;
  readonly plan: TransformPlan;
  readonly renderer: RendererIdentity;
  readonly output: { readonly width: number; readonly height: number; readonly mimeType: SourceMimeType };
  readonly outputHash?: string;
  /** Injected so manifest building stays deterministic and testable. */
  readonly createdAt: string;
}

export function buildDerivativeManifest(input: BuildManifestInput): DerivativeManifest {
  const derivativeId = `czd_${stableDigest({
    plan: input.plan.planId,
    renderer: input.renderer,
    output: input.output,
    createdAt: input.createdAt,
  })}`;
  return {
    protocolVersion: PROTOCOL_VERSION,
    derivativeId,
    source: input.source,
    preservationMap: input.preservationMap,
    target: input.target,
    plan: input.plan,
    integrity: input.plan.integrity,
    renderer: input.renderer,
    output: input.output,
    ...(input.outputHash ? { outputHash: input.outputHash } : {}),
    createdAt: input.createdAt,
    parent: { sourceId: input.source.sourceId, relation: "DERIVED_FROM_SOURCE" },
  };
}

/** Reconstruction completeness check used by the conformance suite. */
export function manifestHasReconstructionData(manifest: DerivativeManifest): boolean {
  return (
    manifest.protocolVersion === PROTOCOL_VERSION &&
    !!manifest.source.sourceId &&
    manifest.source.width > 0 &&
    manifest.source.height > 0 &&
    !!manifest.plan.planId &&
    !!manifest.plan.strategy &&
    !!manifest.plan.sourceRect &&
    !!manifest.plan.placement?.dest &&
    manifest.output.width > 0 &&
    manifest.output.height > 0 &&
    manifest.parent.sourceId === manifest.source.sourceId
  );
}
