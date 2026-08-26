/**
 * Witness Protocol v0.1 — the wire contract.
 *
 * Three invariants govern every shape below:
 *   1. An original capture is immutable. It is hashed once and never rewritten.
 *   2. A derivative is a separate record that names its parent original; it
 *      never replaces the parent and never claims to be one.
 *   3. Absence is typed. Missing location, failed audio, deleted derivative —
 *      each carries a reason, not a null.
 */

import type { Absence, Known } from "./absence";
import type { ProtocolVersion } from "./version";

export const ARTIFACT_KINDS = ["photo", "audio", "video", "document", "note"] as const;
export type ArtifactKind = (typeof ARTIFACT_KINDS)[number];

export const ENTRY_TYPES = ["OBSERVATION", "DERIVATIVE", "ABSENCE_DECLARATION"] as const;
export type EntryType = (typeof ENTRY_TYPES)[number];

/** A device-held signing identity. The private key never appears in the log. */
export interface DeviceIdentity {
  readonly deviceId: string;
  readonly publicKeyJwk: JsonWebKey;
  readonly signatureSuite: string;
  readonly createdAt: string;
  readonly label: Known<string>;
}

export interface EntrySignature {
  readonly suite: string;
  readonly deviceId: string;
  /** Hex signature over the entry hash. */
  readonly value: string;
}

export interface GeoFix {
  readonly latitude: number;
  readonly longitude: number;
  readonly accuracyMetres: number;
  readonly fixedAt: string;
}

/**
 * An immutable original capture. `contentHash` is taken at capture time over
 * the exact bytes; any later byte change is detectable and the record is never
 * edited in place.
 */
export interface OriginalArtifact {
  readonly artifactId: string;
  readonly kind: ArtifactKind;
  readonly mimeType: string;
  readonly byteLength: number;
  readonly contentHash: string;
  readonly capturedAt: string;
  readonly immutable: true;
  /** Device-reported capture metadata, each field typed when absent. */
  readonly capturedBy: string;
  readonly location: Known<GeoFix>;
  readonly durationSeconds: Known<number>;
  readonly pixelSize: Known<{ readonly width: number; readonly height: number }>;
}

/**
 * A transformation of an original: redaction, compression, crop, transcript.
 * It carries its own hash and provenance and can be deleted without touching
 * the original — deletion is then declared as a typed absence.
 */
export interface DerivativeArtifact {
  readonly derivativeId: string;
  readonly parentArtifactId: string;
  readonly relation: "DERIVED_FROM_ORIGINAL";
  readonly transform: string;
  readonly transformParameters: Record<string, unknown>;
  readonly producedBy: string;
  readonly producedAt: string;
  readonly mimeType: string;
  readonly byteLength: number;
  readonly contentHash: Known<string>;
  readonly immutable: false;
}

export interface ObservationBody {
  readonly subject: Known<string>;
  readonly note: Known<string>;
  readonly location: Known<GeoFix>;
  readonly artifacts: readonly OriginalArtifact[];
  readonly tags: readonly string[];
}

interface EntryBase {
  readonly protocolVersion: ProtocolVersion;
  readonly entryId: string;
  readonly sequence: number;
  /** Hash of the previous entry, or null for the genesis entry. */
  readonly previousEntryHash: string | null;
  readonly recordedAt: string;
  readonly recorderVersion: string;
  readonly deviceId: string;
  /** SHA-256 over the canonical entry payload, excluding hash and signature. */
  readonly entryHash: string;
  /** Absent only when the device could not sign; the reason is then typed. */
  readonly signature: Known<EntrySignature>;
}

export interface ObservationEntry extends EntryBase {
  readonly type: "OBSERVATION";
  readonly observation: ObservationBody;
}

export interface DerivativeEntry extends EntryBase {
  readonly type: "DERIVATIVE";
  readonly derivative: DerivativeArtifact;
}

/** Declares that something expected is missing, and why. */
export interface AbsenceDeclarationEntry extends EntryBase {
  readonly type: "ABSENCE_DECLARATION";
  readonly targetKind: "original" | "derivative" | "metadata" | "entry";
  readonly targetId: string;
  readonly absence: Absence;
}

export type LedgerEntry = ObservationEntry | DerivativeEntry | AbsenceDeclarationEntry;

export const VERIFICATION_FAILURES = [
  "HASH_MISMATCH",
  "LINK_BROKEN",
  "SEQUENCE_BROKEN",
  "SIGNATURE_INVALID",
  "SIGNATURE_ABSENT",
  "UNKNOWN_DEVICE",
  "UNSUPPORTED_VERSION",
  "PARENT_NOT_ORIGINAL",
  "ORIGINAL_REWRITTEN",
] as const;
export type VerificationFailureCode = (typeof VERIFICATION_FAILURES)[number];

export interface VerificationFinding {
  readonly code: VerificationFailureCode;
  readonly entryId: string;
  readonly sequence: number;
  readonly message: string;
}

export interface VerificationReport {
  readonly protocolVersion: ProtocolVersion;
  readonly verifiedAt: string;
  readonly entryCount: number;
  readonly headHash: string | null;
  readonly intact: boolean;
  readonly signaturesChecked: number;
  readonly findings: readonly VerificationFinding[];
}

export interface EngineCapabilities {
  readonly protocolVersion: ProtocolVersion;
  readonly recorderVersion: string;
  readonly digestSuite: string;
  readonly signatureSuite: string;
  readonly entryTypes: readonly EntryType[];
  readonly artifactKinds: readonly ArtifactKind[];
  readonly absenceTypes: readonly string[];
  readonly offlineFirst: true;
  readonly requiresNetwork: false;
  readonly originalsImmutable: true;
}
