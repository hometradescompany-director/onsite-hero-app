/**
 * Commercial extraction seam: the evaluation package must stay self-contained.
 */

import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { planTargets } from "../adapters/integrate";
import { customAspectFrame, EXAMPLE_PLATFORM_PRESETS } from "../adapters/presets/generic-frames";
import type { DetectionResult } from "../adapters/detector";
import type { SourceDescriptor } from "../protocol/types";
import { PROTOCOL_VERSION } from "../protocol/version";
import { exportCropZero } from "../../../scripts/export-cropzero.mjs";

const ROOT = join(process.cwd(), "src/cropzero");

const source: SourceDescriptor = {
  protocolVersion: PROTOCOL_VERSION,
  sourceId: "eval-src",
  width: 4000,
  height: 2250,
  mimeType: "image/jpeg",
};

const detections: readonly DetectionResult[] = [
  {
    detectorId: "caller-vision/1.0",
    usedNetwork: false,
    proposals: [
      { kind: "face", rect: { x: 0.7, y: 0.18, w: 0.12, h: 0.2 }, confidence: 0.95 },
      { kind: "text", rect: { x: 0.05, y: 0.75, w: 0.4, h: 0.12 }, confidence: 0.9 },
    ],
  },
];

describe("generic platform integration", () => {
  it("plans exactly the caller-supplied frames", () => {
    const targets = [customAspectFrame("a_1x1", 1, 1), customAspectFrame("b_9x16", 9, 16)];
    const { outcomes } = planTargets({ source, detections, targets });
    expect(outcomes.map((o) => o.targetId)).toEqual(["a_1x1", "b_9x16"]);
  });

  it("uses the caller's detections rather than any bundled detector", () => {
    const targets = [customAspectFrame("a_1x1", 1, 1)];
    const withDetections = planTargets({ source, detections, targets });
    const without = planTargets({ source, targets });
    const ids = withDetections.preview.regions.map((r) => r.regionId);
    expect(ids.every((id) => id.startsWith("det_0_"))).toBe(true);
    expect(without.preview.regions).toHaveLength(0);
  });

  it("accepts presets and reports their preset id", () => {
    const { outcomes } = planTargets({ source, detections, targets: EXAMPLE_PLATFORM_PRESETS.slice(0, 2) });
    expect(outcomes[0]!.presetId).toBe(EXAMPLE_PLATFORM_PRESETS[0]!.presetId);
  });

  it("honours the selected integrity mode and is deterministic", () => {
    const targets = [customAspectFrame("a_1x1", 1, 1)];
    const strict = planTargets({ source, detections, targets, mode: "STRICT" });
    const again = planTargets({ source, detections, targets, mode: "STRICT" });
    const manual = planTargets({ source, detections, targets, mode: "MANUAL" });
    expect(strict.policy.mode).toBe("STRICT");
    expect(manual.policy.allowCanvasExtension).toBe(false);
    expect(JSON.stringify(strict.outcomes)).toBe(JSON.stringify(again.outcomes));
  });

  it("surfaces machine-readable integrity reasons", () => {
    const { outcomes } = planTargets({ source, detections, targets: [customAspectFrame("b_9x16", 9, 16)] });
    expect(Array.isArray(outcomes[0]!.reasons)).toBe(true);
    expect(typeof outcomes[0]!.status).toBe("string");
  });
});

describe("standalone package manifest", () => {
  const manifest = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));

  it("stays proprietary, ESM and dependency-free", () => {
    expect(manifest.license).toBe("UNLICENSED");
    expect(manifest.type).toBe("module");
    expect(Object.keys(manifest.dependencies ?? {})).toEqual([]);
    expect(Object.keys(manifest.peerDependencies ?? {})).toEqual([]);
  });

  it("only exports entrypoints that exist", () => {
    for (const target of Object.values(manifest.exports) as string[]) {
      expect(existsSync(join(ROOT, target))).toBe(true);
    }
  });

  it("ships the evaluation doc", () => {
    const doc = readFileSync(join(ROOT, "EVALUATION.md"), "utf8");
    expect(doc).toContain("15 minute evaluation");
    expect(doc.toLowerCase()).toContain("synthetic");
  });
});

describe("export seam", () => {
  it("produces a package with no host application files", async () => {
    const result = await exportCropZero("/tmp/cropzero-export-test/cropzero");
    expect(result.files).toContain("package.json");
    expect(result.files).toContain("EVALUATION.md");
    expect(result.files).toContain("sdk.ts");
    expect(result.files.some((f: string) => f.startsWith("examples/"))).toBe(true);
    for (const file of result.files) {
      expect(file.startsWith("src/")).toBe(false);
      expect(file.includes("routes/")).toBe(false);
      expect(file.includes("modules/")).toBe(false);
      expect(file.includes("integrations/")).toBe(false);
    }
  });
});
