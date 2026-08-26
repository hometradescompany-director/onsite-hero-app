/** CropZero Core — integrity policy presets. Configuration, not hard-coded logic. */

import type { IntegrityMode, TransformConstraint } from "../protocol/types";

export const DEFAULT_MAX_SOURCE_PIXELS = 80_000_000;

export const STRICT_POLICY: TransformConstraint = {
  mode: "STRICT",
  mustPreserveRetention: 1,
  shouldPreserveRetention: 0.9,
  allowCanvasExtension: true,
  extensionStrategy: "BLURRED_SOURCE",
  maxSyntheticArea: 0.6,
  maxUpscale: 2,
  maxSourcePixels: DEFAULT_MAX_SOURCE_PIXELS,
};

export const BALANCED_POLICY: TransformConstraint = {
  ...STRICT_POLICY,
  mode: "BALANCED",
  mustPreserveRetention: 0.98,
  shouldPreserveRetention: 0.6,
  maxSyntheticArea: 0.35,
};

/** MANUAL never auto-approves: everything above SAFE goes to a human. */
export const MANUAL_POLICY: TransformConstraint = {
  ...STRICT_POLICY,
  mode: "MANUAL",
  mustPreserveRetention: 1,
  shouldPreserveRetention: 0.95,
  allowCanvasExtension: false,
  maxSyntheticArea: 0,
};

export function policyForMode(mode: IntegrityMode): TransformConstraint {
  if (mode === "BALANCED") return BALANCED_POLICY;
  if (mode === "MANUAL") return MANUAL_POLICY;
  return STRICT_POLICY;
}
