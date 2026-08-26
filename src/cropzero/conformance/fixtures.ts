/**
 * CropZero Conformance — synthetic, repository-safe fixtures.
 * No third-party imagery; geometry only.
 */

import type { ContentRegion, PreservationMap, SourceDescriptor } from "../protocol/types";
import { PROTOCOL_VERSION } from "../protocol/version";
import { GENERIC_FRAMES } from "../adapters/presets/generic-frames";
import type { ConformanceFixture } from "./suite";

export function makeSource(sourceId: string, width: number, height: number): SourceDescriptor {
  return { protocolVersion: PROTOCOL_VERSION, sourceId, width, height, mimeType: "image/jpeg" };
}

export function region(
  id: string,
  rect: { x: number; y: number; w: number; h: number },
  preservation: ContentRegion["preservation"],
  kind: ContentRegion["kind"] = "object",
  origin: ContentRegion["origin"] = "human",
): ContentRegion {
  return { id, kind, rect, preservation, origin, confidence: origin === "detector" ? 0.8 : undefined };
}

export function makeMap(sourceId: string, regions: readonly ContentRegion[], focal?: { x: number; y: number }): PreservationMap {
  return {
    protocolVersion: PROTOCOL_VERSION,
    sourceId,
    regions,
    ...(focal ? { focalPoint: { ...focal, origin: "human" as const } } : {}),
  };
}

/** Landscape source, centred face + bottom text line. */
export const CENTRED_SUBJECT_FIXTURE: ConformanceFixture = {
  source: makeSource("czs_centred", 4000, 2250),
  preservationMap: makeMap("czs_centred", [
    region("face", { x: 0.44, y: 0.22, w: 0.12, h: 0.2 }, "MUST_PRESERVE", "face", "detector"),
    region("body", { x: 0.38, y: 0.22, w: 0.24, h: 0.6 }, "SHOULD_PRESERVE", "person", "detector"),
    region("caption", { x: 0.2, y: 0.86, w: 0.6, h: 0.08 }, "SHOULD_PRESERVE", "text", "detector"),
  ]),
  targets: GENERIC_FRAMES,
};

/** Two distant subjects — an intentionally hard multi-target case. */
export const TWO_SUBJECT_FIXTURE: ConformanceFixture = {
  source: makeSource("czs_two", 4000, 1600),
  preservationMap: makeMap("czs_two", [
    region("left_face", { x: 0.04, y: 0.3, w: 0.1, h: 0.28 }, "MUST_PRESERVE", "face", "detector"),
    region("right_logo", { x: 0.86, y: 0.6, w: 0.1, h: 0.18 }, "MUST_PRESERVE", "logo", "detector"),
    region("unknown_band", { x: 0, y: 0, w: 1, h: 0.15 }, "UNKNOWN", "custom", "detector"),
  ]),
  targets: GENERIC_FRAMES,
};

export const CONFORMANCE_FIXTURES: readonly { readonly id: string; readonly fixture: ConformanceFixture }[] = [
  { id: "centred_subject", fixture: CENTRED_SUBJECT_FIXTURE },
  { id: "two_distant_subjects", fixture: TWO_SUBJECT_FIXTURE },
];
