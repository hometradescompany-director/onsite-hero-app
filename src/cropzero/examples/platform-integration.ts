/**
 * CropZero example — a platform engineer's 20 lines.
 *
 * The caller owns: source dimensions, detections (from its own vision stack),
 * and the target frames it publishes to. CropZero owns: deterministic plans and
 * machine-readable integrity reasons. No network, no framework, no globals.
 *
 * Run with:  bunx tsx src/cropzero/examples/platform-integration.ts
 *        or: bun src/cropzero/examples/platform-integration.ts
 */

import { planTargets } from "../adapters/integrate";
import { customAspectFrame } from "../adapters/presets/generic-frames";
import type { DetectionResult } from "../adapters/detector";
import type { SourceDescriptor } from "../protocol/types";
import { PROTOCOL_VERSION } from "../protocol/version";

const source: SourceDescriptor = {
  protocolVersion: PROTOCOL_VERSION,
  sourceId: "asset-4711",
  width: 4000,
  height: 2250,
  mimeType: "image/jpeg",
};

/** Whatever your existing detector already produces, expressed as data. */
const detections: readonly DetectionResult[] = [
  {
    detectorId: "example-platform-vision/2.4",
    usedNetwork: false,
    proposals: [
      { kind: "face", rect: { x: 0.62, y: 0.2, w: 0.12, h: 0.2 }, confidence: 0.97 },
      { kind: "text", rect: { x: 0.06, y: 0.72, w: 0.4, h: 0.12 }, confidence: 0.91, label: "burned-in caption" },
      { kind: "salience", rect: { x: 0.3, y: 0.25, w: 0.5, h: 0.5 }, confidence: 0.6 },
    ],
    focalPoint: { x: 0.66, y: 0.3 },
  },
];

const response = planTargets({
  source,
  detections,
  targets: [
    customAspectFrame("feed_square", 1, 1),
    customAspectFrame("story_vertical", 9, 16),
    customAspectFrame("link_preview", 1.91, 1),
  ],
  mode: "STRICT",
});

for (const outcome of response.outcomes) {
  console.log(outcome.targetId, outcome.status, outcome.plan.strategy);
  for (const reason of outcome.reasons) console.log("   reason:", reason);
}

console.log("common preserved region:", response.preview.commonPreservationRegion);
console.log("needs review:", response.preview.needsReviewTargets);

export { response };
