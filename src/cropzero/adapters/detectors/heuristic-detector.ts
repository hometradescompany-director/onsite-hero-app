/**
 * CropZero Adapters — deterministic, local, network-free reference detector.
 *
 * Intentionally simple: it proves the adapter boundary. A platform is expected
 * to substitute its own vision stack.
 */

import type { Detector, DetectionResult, DetectorInput } from "../detector";

export const HEURISTIC_DETECTOR_ID = "cropzero-heuristic/0.1";

/**
 * Proposes rule-of-thirds salience regions and a centre focal point derived only
 * from the frame geometry. It never claims to have found faces or text.
 */
export class HeuristicGeometryDetector implements Detector {
  readonly detectorId = HEURISTIC_DETECTOR_ID;
  readonly usesNetwork = false;

  async detect(source: DetectorInput): Promise<DetectionResult> {
    const { width, height } = source.descriptor;
    const landscape = width >= height;
    const central = { x: 0.25, y: 0.25, w: 0.5, h: 0.5 };
    const thirds = landscape
      ? { x: 0.28, y: 0.18, w: 0.44, h: 0.64 }
      : { x: 0.18, y: 0.28, w: 0.64, h: 0.44 };
    return {
      detectorId: this.detectorId,
      usedNetwork: false,
      proposals: [
        { kind: "salience", rect: central, confidence: 0.4, label: "central salience (geometric)" },
        { kind: "composition_line", rect: thirds, confidence: 0.3, label: "rule-of-thirds band" },
        { kind: "custom", rect: { x: 0, y: 0, w: 1, h: 1 }, confidence: 0.1, label: "undetermined content", suggestedPreservation: "UNKNOWN" },
      ],
      focalPoint: { x: 0.5, y: landscape ? 0.5 : 0.42 },
    };
  }
}
