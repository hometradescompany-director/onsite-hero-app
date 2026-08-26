/**
 * Witness Core — capture and derivation.
 *
 * An original is hashed at capture and never altered afterwards. A derivative
 * is a separate, separately-provenanced record that names its parent original;
 * it can never overwrite the parent, and a derivative of a derivative is
 * refused because it would break the chain back to captured reality.
 */

import { absent, present, type Known } from "../protocol/absence";
import { WitnessError } from "../protocol/errors";
import { digestBytes } from "../protocol/hash";
import type {
  ArtifactKind,
  DerivativeArtifact,
  GeoFix,
  OriginalArtifact,
} from "../protocol/types";
import { mintArtifactId, mintDerivativeId } from "./entry-identity";

export interface CaptureInput {
  readonly kind: ArtifactKind;
  readonly mimeType: string;
  readonly bytes: Uint8Array | ArrayBuffer;
  readonly capturedAt: string;
  readonly capturedBy: string;
  readonly location?: Known<GeoFix>;
  readonly durationSeconds?: Known<number>;
  readonly pixelSize?: Known<{ readonly width: number; readonly height: number }>;
}

function defaultAbsence(field: string, at: string, by: string): Known<never> {
  return absent(
    "NEVER_EXISTED",
    `No ${field} was reported by the capture device for this artifact.`,
    at,
    by,
  ) as Known<never>;
}

/** Hash the exact captured bytes once. This digest is the artifact's immutability. */
export async function captureOriginal(input: CaptureInput): Promise<OriginalArtifact> {
  const view = input.bytes instanceof Uint8Array ? input.bytes : new Uint8Array(input.bytes);
  if (view.byteLength === 0)
    throw new WitnessError("INVALID_ARTIFACT", "An empty capture cannot be recorded as an original observation.");
  return {
    artifactId: mintArtifactId(input.capturedAt),
    kind: input.kind,
    mimeType: input.mimeType,
    byteLength: view.byteLength,
    contentHash: await digestBytes(view),
    capturedAt: input.capturedAt,
    immutable: true,
    capturedBy: input.capturedBy,
    location: input.location ?? defaultAbsence("location fix", input.capturedAt, input.capturedBy),
    durationSeconds: input.durationSeconds ?? defaultAbsence("duration", input.capturedAt, input.capturedBy),
    pixelSize: input.pixelSize ?? defaultAbsence("pixel size", input.capturedAt, input.capturedBy),
  };
}

/** Byte-level integrity check for a stored original. */
export async function verifyOriginalBytes(
  artifact: OriginalArtifact,
  bytes: Uint8Array | ArrayBuffer,
): Promise<boolean> {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (view.byteLength !== artifact.byteLength) return false;
  return (await digestBytes(view)) === artifact.contentHash;
}

export interface DeriveInput {
  readonly parent: OriginalArtifact;
  readonly transform: string;
  readonly transformParameters?: Record<string, unknown>;
  readonly producedBy: string;
  readonly producedAt: string;
  readonly mimeType: string;
  /** Absent when the derivative was planned but not produced or not retained. */
  readonly bytes?: Uint8Array | ArrayBuffer;
  readonly unproducedReason?: { readonly type: Parameters<typeof absent>[0]; readonly reason: string };
}

export async function deriveFromOriginal(input: DeriveInput): Promise<DerivativeArtifact> {
  if (input.parent.immutable !== true)
    throw new WitnessError(
      "DERIVATIVE_PARENT_INVALID",
      "A derivative must descend from an immutable original, never from another derivative.",
    );
  if (!input.transform.trim())
    throw new WitnessError("INVALID_ARTIFACT", "A derivative must name the transform that produced it.");

  const view = input.bytes
    ? input.bytes instanceof Uint8Array
      ? input.bytes
      : new Uint8Array(input.bytes)
    : null;

  const contentHash: Known<string> = view
    ? present(await digestBytes(view))
    : absent(
        input.unproducedReason?.type ?? "STATUS_UNKNOWN",
        input.unproducedReason?.reason ??
          "The derivative was declared but its bytes were not supplied, so no content digest exists.",
        input.producedAt,
        input.producedBy,
      );

  return {
    derivativeId: mintDerivativeId(input.producedAt),
    parentArtifactId: input.parent.artifactId,
    relation: "DERIVED_FROM_ORIGINAL",
    transform: input.transform,
    transformParameters: input.transformParameters ?? {},
    producedBy: input.producedBy,
    producedAt: input.producedAt,
    mimeType: input.mimeType,
    byteLength: view?.byteLength ?? 0,
    contentHash,
    immutable: false,
  };
}

/**
 * Refuse in one place, loudly: nothing in Witness may edit an original. Callers
 * that want a modified image record a derivative instead.
 */
export function refuseOriginalMutation(artifactId: string): never {
  throw new WitnessError(
    "ORIGINAL_IMMUTABLE",
    `Original ${artifactId} cannot be modified. Record a derivative that names it as parent instead.`,
  );
}
