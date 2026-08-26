/** CropZero Core — capability discovery for integrators. */

import { EXTENSION_STRATEGIES, TRANSFORM_STRATEGIES, type EngineCapabilities, type RendererIdentity } from "../protocol/types";
import { PLANNER_VERSION, PROTOCOL_VERSION } from "../protocol/version";

export function capabilities(options?: {
  readonly renderers?: readonly RendererIdentity[];
  readonly detectors?: readonly string[];
}): EngineCapabilities {
  return {
    protocolVersion: PROTOCOL_VERSION,
    plannerVersion: PLANNER_VERSION,
    strategies: TRANSFORM_STRATEGIES,
    extensions: EXTENSION_STRATEGIES,
    inputFormats: ["image/jpeg", "image/png", "image/webp"],
    outputFormats: ["image/jpeg", "image/png", "image/webp"],
    renderers: options?.renderers ?? [],
    detectors: options?.detectors ?? [],
    deterministicPlanning: true,
    requiresNetwork: false,
  };
}
