/**
 * CropZero Adapters — generic target frames.
 *
 * Core contains no platform logic. Frames are data; platform specifications are
 * mutable configuration that must declare its own verification status.
 */

import type { TargetFrame, TargetPreset } from "../../protocol/types";
import { PROTOCOL_VERSION } from "../../protocol/version";

export function frame(targetId: string, w: number, h: number, label?: string, nominal?: { width: number; height: number }): TargetFrame {
  return {
    protocolVersion: PROTOCOL_VERSION,
    targetId,
    aspect: { w, h },
    ...(nominal ? { nominal } : {}),
    ...(label ? { label } : {}),
  };
}

export const GENERIC_FRAMES: readonly TargetFrame[] = [
  frame("square_1x1", 1, 1, "Square 1:1"),
  frame("portrait_4x5", 4, 5, "Portrait 4:5"),
  frame("vertical_9x16", 9, 16, "Vertical 9:16"),
  frame("landscape_16x9", 16, 9, "Landscape 16:9"),
  frame("link_1_91x1", 1.91, 1, "Link preview 1.91:1"),
];

export function customAspectFrame(targetId: string, aspectW: number, aspectH: number): TargetFrame {
  return frame(targetId, aspectW, aspectH, `Custom ${aspectW}:${aspectH}`);
}

export function explicitSizeFrame(targetId: string, width: number, height: number): TargetFrame {
  return frame(targetId, width, height, `${width}x${height}`, { width, height });
}

/**
 * ExamplePlatform — a deliberately boring generic integrator used to prove the
 * commercial boundary. Not any real company's specification.
 */
export const EXAMPLE_PLATFORM_PRESETS: readonly TargetPreset[] = [
  {
    presetId: "exampleplatform.feed_square",
    platform: "ExamplePlatform",
    surface: "feed_square",
    frame: frame("feed_square", 1, 1, "Feed square", { width: 1080, height: 1080 }),
    verificationStatus: "unverified",
    notes: "Illustrative preset supplied by the integrator, not by CropZero Core.",
  },
  {
    presetId: "exampleplatform.feed_portrait",
    platform: "ExamplePlatform",
    surface: "feed_portrait",
    frame: frame("feed_portrait", 4, 5, "Feed portrait", { width: 1080, height: 1350 }),
    verificationStatus: "unverified",
  },
  {
    presetId: "exampleplatform.story_vertical",
    platform: "ExamplePlatform",
    surface: "story_vertical",
    frame: {
      ...frame("story_vertical", 9, 16, "Story vertical", { width: 1080, height: 1920 }),
      safeArea: { top: 0.14, right: 0.06, bottom: 0.16, left: 0.06 },
    },
    verificationStatus: "unverified",
  },
  {
    presetId: "exampleplatform.link_preview",
    platform: "ExamplePlatform",
    surface: "link_preview",
    frame: frame("link_preview", 1.91, 1, "Link preview", { width: 1200, height: 628 }),
    verificationStatus: "unverified",
  },
];

export function presetFrames(presets: readonly TargetPreset[]): readonly TargetFrame[] {
  return presets.map((preset) => preset.frame);
}
