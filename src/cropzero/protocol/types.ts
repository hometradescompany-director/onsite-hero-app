/**
 * CropZero Protocol v0.1 — portable, serialisable structures.
 *
 * All geometry is expressed in NORMALISED source coordinates (0..1) so a
 * descriptor stays valid across resolutions and renderers.
 */

import type { ProtocolVersion } from "./version";

export interface NormalisedRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface NormalisedPoint {
  readonly x: number;
  readonly y: number;
}

export interface PixelSize {
  readonly width: number;
  readonly height: number;
}

export type SourceMimeType = "image/jpeg" | "image/png" | "image/webp";

export interface SourceDescriptor {
  readonly protocolVersion: ProtocolVersion;
  /** Stable identity of the immutable source. Never a data URL. */
  readonly sourceId: string;
  readonly width: number;
  readonly height: number;
  readonly mimeType: SourceMimeType;
  readonly byteSize?: number;
  /** Content hash when the integrator can supply one. */
  readonly sha256?: string;
  /** EXIF orientation 1..8 when known. */
  readonly orientation?: number;
}

export type PreservationClass =
  | "MUST_PRESERVE"
  | "SHOULD_PRESERVE"
  | "OPTIONAL"
  | "SAFE_TO_LOSE"
  | "UNKNOWN";

export const PRESERVATION_CLASSES: readonly PreservationClass[] = [
  "MUST_PRESERVE",
  "SHOULD_PRESERVE",
  "OPTIONAL",
  "SAFE_TO_LOSE",
  "UNKNOWN",
];

export type ContentKind =
  | "face"
  | "person"
  | "text"
  | "logo"
  | "primary_subject"
  | "secondary_subject"
  | "object"
  | "salience"
  | "horizon"
  | "composition_line"
  | "custom";

export type RegionOrigin = "detector" | "human" | "inherited" | "default";

export interface ContentRegion {
  readonly id: string;
  readonly kind: ContentKind;
  readonly rect: NormalisedRect;
  readonly preservation: PreservationClass;
  /** 0..1. Absent means "not stated" — never treat as zero. */
  readonly confidence?: number;
  readonly origin: RegionOrigin;
  readonly detectorId?: string;
  readonly label?: string;
}

export interface PreservationMap {
  readonly protocolVersion: ProtocolVersion;
  readonly sourceId: string;
  readonly regions: readonly ContentRegion[];
  /** Human focal point outranks detector proposals. */
  readonly focalPoint?: NormalisedPoint & { readonly origin: RegionOrigin };
  /** Regions the human explicitly declared expendable. */
  readonly exclusions?: readonly NormalisedRect[];
}

export interface FrameInset {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export interface TargetFrame {
  readonly protocolVersion: ProtocolVersion;
  readonly targetId: string;
  /** Aspect ratio numerator/denominator. */
  readonly aspect: { readonly w: number; readonly h: number };
  /** Optional explicit output pixels. When absent the planner derives them. */
  readonly nominal?: PixelSize;
  /** Normalised safe-area inset within the target frame. */
  readonly safeArea?: FrameInset;
  readonly label?: string;
}

export type SpecVerificationStatus = "verified" | "unverified" | "stale" | "unknown";

/** Platform specifications are mutable configuration — never Core logic. */
export interface TargetPreset {
  readonly presetId: string;
  readonly platform: string;
  readonly surface: string;
  readonly frame: TargetFrame;
  readonly notes?: string;
  readonly specSource?: string;
  readonly verifiedAt?: string;
  readonly verificationStatus: SpecVerificationStatus;
}

export type ExtensionStrategy =
  | "NEUTRAL_BACKGROUND"
  | "DOMINANT_COLOUR"
  | "SAMPLED_BACKGROUND"
  | "BLURRED_SOURCE"
  | "MIRRORED_EDGE"
  | "REPEATED_EDGE";

export const EXTENSION_STRATEGIES: readonly ExtensionStrategy[] = [
  "NEUTRAL_BACKGROUND",
  "DOMINANT_COLOUR",
  "SAMPLED_BACKGROUND",
  "BLURRED_SOURCE",
  "MIRRORED_EDGE",
  "REPEATED_EDGE",
];

export type TransformStrategy =
  | "DIRECT_FIT"
  | "SAFE_CROP"
  | "COMPOSITION_SHIFT"
  | "SCALE_REPOSITION"
  | "CANVAS_EXTENSION"
  | "REVIEW_REQUIRED";

export const TRANSFORM_STRATEGIES: readonly TransformStrategy[] = [
  "DIRECT_FIT",
  "SAFE_CROP",
  "COMPOSITION_SHIFT",
  "SCALE_REPOSITION",
  "CANVAS_EXTENSION",
  "REVIEW_REQUIRED",
];

export type IntegrityMode = "STRICT" | "BALANCED" | "MANUAL";

export interface TransformConstraint {
  readonly mode: IntegrityMode;
  /** Fraction of each MUST_PRESERVE region that must survive. */
  readonly mustPreserveRetention: number;
  /** Aggregate SHOULD_PRESERVE retention below this triggers review. */
  readonly shouldPreserveRetention: number;
  readonly allowCanvasExtension: boolean;
  readonly extensionStrategy: ExtensionStrategy;
  /** Maximum fraction of the output that may be synthetic padding. */
  readonly maxSyntheticArea: number;
  /** Maximum upscale factor of source pixels into the output. */
  readonly maxUpscale: number;
  /** Guard against pathological decodes. */
  readonly maxSourcePixels: number;
}

export interface Placement {
  /** Where the visible source rect lands inside the output, normalised to output. */
  readonly dest: NormalisedRect;
}

export interface TransformCandidate {
  readonly strategy: TransformStrategy;
  /** Visible region of the immutable source, normalised source coordinates. */
  readonly sourceRect: NormalisedRect;
  readonly output: PixelSize;
  readonly placement: Placement;
  readonly extension: { readonly strategy: ExtensionStrategy } | null;
  readonly integrity: IntegrityAssessment;
}

export interface TransformPlan {
  readonly protocolVersion: ProtocolVersion;
  readonly planId: string;
  readonly plannerVersion: string;
  readonly sourceId: string;
  readonly targetId: string;
  readonly strategy: TransformStrategy;
  readonly sourceRect: NormalisedRect;
  readonly output: PixelSize;
  readonly placement: Placement;
  readonly extension: { readonly strategy: ExtensionStrategy } | null;
  readonly integrity: IntegrityAssessment;
  /** Candidates considered, least destructive first. Explainability, not pixels. */
  readonly consideredStrategies: readonly TransformStrategy[];
}

export type IntegrityStatus =
  | "SAFE"
  | "SAFE_WITH_REFRAME"
  | "PADDED"
  | "NEEDS_REVIEW"
  | "REJECTED";

export interface IntegrityFactor {
  readonly factor: string;
  /** 0..1 where 1 is ideal. */
  readonly value: number;
  readonly detail?: string;
}

export interface IntegrityAssessment {
  readonly status: IntegrityStatus;
  /** 0..1 explainable aggregate. Never the only output. */
  readonly score: number;
  readonly factors: readonly IntegrityFactor[];
  readonly reasons: readonly string[];
  readonly mode: IntegrityMode;
}

export interface RendererIdentity {
  readonly rendererId: string;
  readonly version: string;
}

export interface TransformResult {
  readonly protocolVersion: ProtocolVersion;
  readonly plan: TransformPlan;
  readonly output: PixelSize & { readonly mimeType: SourceMimeType };
  readonly outputHash?: string;
  readonly renderer: RendererIdentity;
  readonly renderedAt: string;
}

/** Portable manifest. Contains no pixels, no base64, no Atlas structures. */
export interface DerivativeManifest {
  readonly protocolVersion: ProtocolVersion;
  readonly derivativeId: string;
  readonly source: SourceDescriptor;
  readonly preservationMap: PreservationMap;
  readonly target: TargetFrame;
  readonly plan: TransformPlan;
  readonly integrity: IntegrityAssessment;
  readonly renderer: RendererIdentity;
  readonly output: PixelSize & { readonly mimeType: SourceMimeType };
  readonly outputHash?: string;
  readonly createdAt: string;
  readonly parent: { readonly sourceId: string; readonly relation: "DERIVED_FROM_SOURCE" };
}

export interface EngineCapabilities {
  readonly protocolVersion: ProtocolVersion;
  readonly plannerVersion: string;
  readonly strategies: readonly TransformStrategy[];
  readonly extensions: readonly ExtensionStrategy[];
  readonly inputFormats: readonly SourceMimeType[];
  readonly outputFormats: readonly SourceMimeType[];
  readonly renderers: readonly RendererIdentity[];
  readonly detectors: readonly string[];
  readonly deterministicPlanning: true;
  readonly requiresNetwork: false;
}
