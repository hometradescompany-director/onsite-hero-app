/**
 * CropZero Adapters — detector interface.
 *
 * A detector PROPOSES content; it is never source truth. Any vision stack
 * (browser heuristic, local ML, OpenAI, Google, Apple, a platform's internal
 * CV, or human annotation) can implement this without touching Core.
 */

import { CropZeroError } from "../protocol/errors";
import type {
  ContentKind,
  ContentRegion,
  NormalisedPoint,
  NormalisedRect,
  PreservationClass,
  PreservationMap,
  SourceDescriptor,
} from "../protocol/types";
import { PROTOCOL_VERSION } from "../protocol/version";

export interface DetectionProposal {
  readonly kind: ContentKind;
  readonly rect: NormalisedRect;
  readonly confidence?: number;
  readonly label?: string;
  /** Optional detector hint; the mapping policy decides the final class. */
  readonly suggestedPreservation?: PreservationClass;
}

export interface DetectionResult {
  readonly detectorId: string;
  readonly proposals: readonly DetectionProposal[];
  readonly focalPoint?: NormalisedPoint;
  /** True when the detector crossed a network boundary — always explicit. */
  readonly usedNetwork: boolean;
}

export interface Detector {
  readonly detectorId: string;
  readonly usesNetwork: boolean;
  detect(source: DetectorInput, options?: { readonly signal?: { readonly aborted: boolean } }): Promise<DetectionResult>;
}

export interface DetectorInput {
  readonly descriptor: SourceDescriptor;
  /** Runtime-specific handle. Local detectors may read pixels; remote ones must not by default. */
  readonly image?: unknown;
}

/** Default kind→class mapping. Configurable per integrator. */
export const DEFAULT_PRESERVATION_BY_KIND: Readonly<Record<ContentKind, PreservationClass>> = {
  face: "MUST_PRESERVE",
  person: "MUST_PRESERVE",
  text: "MUST_PRESERVE",
  logo: "MUST_PRESERVE",
  primary_subject: "MUST_PRESERVE",
  secondary_subject: "SHOULD_PRESERVE",
  object: "SHOULD_PRESERVE",
  salience: "SHOULD_PRESERVE",
  horizon: "OPTIONAL",
  composition_line: "OPTIONAL",
  custom: "UNKNOWN",
};

export interface BuildMapOptions {
  readonly preservationByKind?: Partial<Record<ContentKind, PreservationClass>>;
  /** Human-pinned regions outrank detector proposals. */
  readonly humanRegions?: readonly ContentRegion[];
  readonly exclusions?: readonly NormalisedRect[];
  readonly focalPoint?: NormalisedPoint;
}

/**
 * Compose a preservation map from detector output plus human overrides.
 * Human input always wins; absent detections never imply an empty image.
 */
export function buildPreservationMap(
  source: SourceDescriptor,
  detections: readonly DetectionResult[],
  options: BuildMapOptions = {},
): PreservationMap {
  const mapping = { ...DEFAULT_PRESERVATION_BY_KIND, ...(options.preservationByKind ?? {}) };
  const detectorRegions: ContentRegion[] = [];
  detections.forEach((result, resultIndex) => {
    result.proposals.forEach((proposal, index) => {
      detectorRegions.push({
        id: `det_${resultIndex}_${index}_${proposal.kind}`,
        kind: proposal.kind,
        rect: proposal.rect,
        preservation: proposal.suggestedPreservation ?? mapping[proposal.kind] ?? "UNKNOWN",
        ...(proposal.confidence !== undefined ? { confidence: proposal.confidence } : {}),
        origin: "detector" as const,
        detectorId: result.detectorId,
        ...(proposal.label ? { label: proposal.label } : {}),
      });
    });
  });

  const humanRegions = options.humanRegions ?? [];
  const detectorFocal = detections.find((d) => d.focalPoint)?.focalPoint;
  const focal = options.focalPoint
    ? { ...options.focalPoint, origin: "human" as const }
    : detectorFocal
      ? { ...detectorFocal, origin: "detector" as const }
      : undefined;

  return {
    protocolVersion: PROTOCOL_VERSION,
    sourceId: source.sourceId,
    regions: [...detectorRegions, ...humanRegions],
    ...(focal ? { focalPoint: focal } : {}),
    ...(options.exclusions && options.exclusions.length > 0 ? { exclusions: options.exclusions } : {}),
  };
}

export function requireDetector(detector: Detector | null | undefined): Detector {
  if (!detector) throw new CropZeroError("DETECTOR_UNAVAILABLE", "no detector adapter configured");
  return detector;
}
