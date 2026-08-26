/**
 * CropZero — Semantic Reframing Protocol
 * Copyright © 2026 Home Trades Company Pty Ltd. Proprietary; all rights reserved.
 *
 * Platform-neutral protocol versioning. No Atlas, framework or vendor imports.
 */

export const PROTOCOL_VERSION = "cropzero/0.1" as const;
export type ProtocolVersion = typeof PROTOCOL_VERSION;

/** Versions this build can interpret. Unknown versions must fail closed. */
export const SUPPORTED_PROTOCOL_VERSIONS: readonly string[] = [PROTOCOL_VERSION];

export function isSupportedProtocolVersion(value: unknown): value is ProtocolVersion {
  return typeof value === "string" && SUPPORTED_PROTOCOL_VERSIONS.includes(value);
}

/** Planner identity is part of plan provenance: same inputs + same planner = same plan. */
export const PLANNER_VERSION = "cropzero-planner/0.1.0" as const;
