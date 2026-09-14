// ForgeMediaHandoff/v1 — bounded evidence crossing from Forge into Atlas.
//
// WHAT THIS OWNS
//   Only the cross-boundary envelope Atlas may accept from World Weaver / Forge.
//
// WHAT THIS DOES NOT OWN
//   Forge's MediaManifest, provider registry, rendering planner, Continuity Loom,
//   CropZero internals, Diamond enforcement, raw media, prompt text or provider
//   credentials. Those remain outside this contract and outside Atlas truth.
//
// A valid handoff is evidence, not authority. It carries opaque references and
// typed standing so Atlas can preserve provenance without absorbing the product.

export const FORGE_MEDIA_HANDOFF_CONTRACT = "ForgeMediaHandoff/v1" as const;
export const FORGE_MEDIA_PRODUCER = "world-weaver" as const;

export type ForgeRightsStanding = "unknown" | "declared" | "verified";
export type ForgeProtectedRegionStatus =
  | "unchecked"
  | "preserved"
  | "violated"
  | "indeterminate";

export type ForgeDigestRef =
  | { readonly kind: "known"; readonly value: string; readonly algorithm?: string }
  | { readonly kind: "unknown"; readonly reason: string }
  | { readonly kind: "not_applicable" };

export type ForgeRecordedAt =
  | { readonly kind: "known"; readonly value: string }
  | { readonly kind: "unknown"; readonly reason: string };

export interface ForgeMediaHandoffV1 {
  readonly contract: typeof FORGE_MEDIA_HANDOFF_CONTRACT;
  readonly producerSoftwareId: typeof FORGE_MEDIA_PRODUCER;
  readonly handoffId: string;
  /** Opaque product-owned artifact identity. No media bytes cross here. */
  readonly artifactRef: string;
  readonly parentRefs: readonly string[];
  readonly transformationCount: number;
  readonly manifestDigest: ForgeDigestRef;
  readonly sidecarDigests: readonly ForgeDigestRef[];
  readonly rightsStanding: ForgeRightsStanding;
  readonly protectedRegionStatuses: readonly ForgeProtectedRegionStatus[];
  readonly recordedAt: ForgeRecordedAt;
  readonly privacy: {
    readonly containsRawMedia: false;
    readonly containsPromptText: false;
    readonly containsPii: false;
  };
  /** Structurally pinned false: evidence crossing never grants authority. */
  readonly grantsAuthority: false;
}

const RIGHTS = new Set<ForgeRightsStanding>(["unknown", "declared", "verified"]);
const REGION_STATES = new Set<ForgeProtectedRegionStatus>([
  "unchecked",
  "preserved",
  "violated",
  "indeterminate",
]);
const FORBIDDEN_TOP_LEVEL_KEYS = new Set([
  "rawMedia",
  "mediaBytes",
  "pixels",
  "promptText",
  "providerApiKey",
  "apiKey",
  "secret",
]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const nonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

function validateDigest(value: unknown, path: string, violations: string[]): void {
  if (!isRecord(value)) {
    violations.push(`${path} must be a typed digest reference.`);
    return;
  }
  if (value.kind === "known") {
    if (!nonEmptyString(value.value)) violations.push(`${path}.value must be non-empty when known.`);
    if (value.algorithm !== undefined && !nonEmptyString(value.algorithm)) {
      violations.push(`${path}.algorithm must be non-empty when present.`);
    }
    return;
  }
  if (value.kind === "unknown") {
    if (!nonEmptyString(value.reason)) violations.push(`${path}.reason must explain an unknown digest.`);
    return;
  }
  if (value.kind === "not_applicable") return;
  violations.push(`${path}.kind must be known, unknown or not_applicable.`);
}

/**
 * Runtime-safe validation for an otherwise declarative contract. It returns all
 * violations and never promotes a malformed handoff into a trusted record.
 */
export function validateForgeMediaHandoff(input: unknown): string[] {
  const violations: string[] = [];
  if (!isRecord(input)) return ["handoff must be an object."];

  for (const key of FORBIDDEN_TOP_LEVEL_KEYS) {
    if (key in input) violations.push(`forbidden top-level field: ${key}.`);
  }

  if (input.contract !== FORGE_MEDIA_HANDOFF_CONTRACT) {
    violations.push(`contract must equal ${FORGE_MEDIA_HANDOFF_CONTRACT}.`);
  }
  if (input.producerSoftwareId !== FORGE_MEDIA_PRODUCER) {
    violations.push(`producerSoftwareId must equal ${FORGE_MEDIA_PRODUCER}.`);
  }
  if (!nonEmptyString(input.handoffId)) violations.push("handoffId must be non-empty.");
  if (!nonEmptyString(input.artifactRef)) violations.push("artifactRef must be non-empty.");

  if (!Array.isArray(input.parentRefs) || !input.parentRefs.every(nonEmptyString)) {
    violations.push("parentRefs must be an array of non-empty opaque references.");
  }
  if (!Number.isInteger(input.transformationCount) || Number(input.transformationCount) < 0) {
    violations.push("transformationCount must be a non-negative integer.");
  }

  validateDigest(input.manifestDigest, "manifestDigest", violations);
  if (!Array.isArray(input.sidecarDigests)) {
    violations.push("sidecarDigests must be an array.");
  } else {
    input.sidecarDigests.forEach((digest, index) =>
      validateDigest(digest, `sidecarDigests[${index}]`, violations),
    );
  }

  if (!RIGHTS.has(input.rightsStanding as ForgeRightsStanding)) {
    violations.push("rightsStanding must be unknown, declared or verified.");
  }
  if (
    !Array.isArray(input.protectedRegionStatuses) ||
    !input.protectedRegionStatuses.every((state) => REGION_STATES.has(state as ForgeProtectedRegionStatus))
  ) {
    violations.push("protectedRegionStatuses contains an unsupported state.");
  }

  if (!isRecord(input.recordedAt)) {
    violations.push("recordedAt must be typed known/unknown.");
  } else if (input.recordedAt.kind === "known") {
    if (!nonEmptyString(input.recordedAt.value)) {
      violations.push("recordedAt.value must be non-empty when known.");
    }
  } else if (input.recordedAt.kind === "unknown") {
    if (!nonEmptyString(input.recordedAt.reason)) {
      violations.push("recordedAt.reason must explain an unknown timestamp.");
    }
  } else {
    violations.push("recordedAt.kind must be known or unknown.");
  }

  if (!isRecord(input.privacy)) {
    violations.push("privacy boundary must be explicit.");
  } else {
    if (input.privacy.containsRawMedia !== false) violations.push("raw media may not cross this contract.");
    if (input.privacy.containsPromptText !== false) violations.push("prompt text may not cross this contract.");
    if (input.privacy.containsPii !== false) violations.push("PII may not cross this contract.");
  }
  if (input.grantsAuthority !== false) {
    violations.push("grantsAuthority must be false.");
  }

  return violations;
}
