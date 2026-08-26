import { describe, expect, it } from "vitest";
import { buildPreservationMap, DEFAULT_PRESERVATION_BY_KIND, requireDetector } from "../adapters/detector";
import { HEURISTIC_DETECTOR_ID, HeuristicGeometryDetector } from "../adapters/detectors/heuristic-detector";
import { planForExamplePlatform } from "../adapters/example-platform";
import { EXAMPLE_PLATFORM_PRESETS, GENERIC_FRAMES, customAspectFrame, explicitSizeFrame } from "../adapters/presets/generic-frames";
import { makeSource, region } from "../conformance/fixtures";
import { isCropZeroError } from "../protocol/errors";
import { PROTOCOL_VERSION } from "../protocol/version";

describe("CropZero detector adapters", () => {
  it("assigns defensible default preservation classes by kind", () => {
    expect(DEFAULT_PRESERVATION_BY_KIND.face).toBe("MUST_PRESERVE");
    expect(DEFAULT_PRESERVATION_BY_KIND.text).toBe("MUST_PRESERVE");
  });

  it("builds a preservation map from detector proposals", async () => {
    const source = makeSource("czs_det", 2000, 1000);
    const detector = new HeuristicGeometryDetector();
    const result = await detector.detect({ descriptor: source });
    expect(result.detectorId).toBe(HEURISTIC_DETECTOR_ID);
    const map = buildPreservationMap(source, [result]);
    expect(map.protocolVersion).toBe(PROTOCOL_VERSION);
    expect(map.sourceId).toBe(source.sourceId);
    expect(map.regions.length).toBeGreaterThan(0);
  });

  it("lets a human region outrank a detector region of the same id", () => {
    const source = makeSource("czs_human", 2000, 1000);
    const map = buildPreservationMap(source, [], {
      humanRegions: [region("hero", { x: 0.1, y: 0.1, w: 0.2, h: 0.2 }, "MUST_PRESERVE")],
      focalPoint: { x: 0.2, y: 0.2 },
    });
    expect(map.regions.find((r) => r.id === "hero")!.origin).toBe("human");
    expect(map.focalPoint!.origin).toBe("human");
  });

  it("operates with no detector at all", () => {
    const source = makeSource("czs_none", 800, 800);
    const map = buildPreservationMap(source, []);
    expect(map.regions).toEqual([]);
    expect(() => requireDetector(null)).toThrow();
    try {
      requireDetector(undefined);
    } catch (error) {
      expect(isCropZeroError(error)).toBe(true);
    }
  });
});

describe("CropZero platform presets", () => {
  it("marks preset verification status explicitly", () => {
    for (const preset of EXAMPLE_PLATFORM_PRESETS) {
      expect(["verified", "unverified", "stale", "unknown"]).toContain(preset.verificationStatus);
    }
  });

  it("builds frames from aspect ratios and explicit sizes", () => {
    expect(customAspectFrame("a", 4, 5).aspect).toEqual({ w: 4, h: 5 });
    expect(explicitSizeFrame("b", 1080, 1350).nominal).toEqual({ width: 1080, height: 1350 });
    expect(GENERIC_FRAMES.length).toBeGreaterThan(3);
  });

  it("plans every example-platform surface without platform-specific core logic", () => {
    const source = makeSource("czs_platform", 4000, 2250);
    const response = planForExamplePlatform({
      source,
      humanRegions: [region("face", { x: 0.45, y: 0.2, w: 0.1, h: 0.16 }, "MUST_PRESERVE", "face")],
      focalPoint: { x: 0.5, y: 0.28 },
    });
    expect(response.outcomes).toHaveLength(EXAMPLE_PLATFORM_PRESETS.length);
    for (const outcome of response.outcomes) {
      expect(outcome.plan.sourceId).toBe(source.sourceId);
      expect(typeof outcome.status).toBe("string");
    }
    expect(response.preview.plans.length).toBe(EXAMPLE_PLATFORM_PRESETS.length);
  });
});
