/**
 * Witness — Tamper-Evident Field Observation Protocol.
 * Copyright © 2026 Home Trades Company Pty Ltd. Proprietary; all rights reserved.
 *
 * Platform-neutral versioning. No host-system, framework or vendor imports.
 */

export const PROTOCOL_VERSION = "witness/0.1" as const;
export type ProtocolVersion = typeof PROTOCOL_VERSION;

/** Versions this build can interpret. Unknown versions fail closed. */
export const SUPPORTED_PROTOCOL_VERSIONS: readonly string[] = [PROTOCOL_VERSION];

export function isSupportedProtocolVersion(value: unknown): value is ProtocolVersion {
  return typeof value === "string" && SUPPORTED_PROTOCOL_VERSIONS.includes(value);
}

/** Recorder identity is part of entry provenance: same inputs + same recorder = same hash. */
export const RECORDER_VERSION = "witness-recorder/0.1.0" as const;

/** Digest and signature suites are named in every entry so verification is never guessed. */
export const DIGEST_SUITE = "SHA-256" as const;
export const SIGNATURE_SUITE = "ECDSA-P256-SHA256" as const;
