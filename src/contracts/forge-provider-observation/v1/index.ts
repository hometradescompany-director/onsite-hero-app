// ForgeProviderObservation/v1 — bounded provider/model lifecycle evidence from Media Forge.
//
// Media Forge owns provider/model lifecycle and media execution truth. Atlas owns
// only the evidence receipt crossing this seam. A valid observation grants no
// authority and carries no media, prompt text, PII, credentials or provider
// execution state beyond the declared observation.

export const FORGE_PROVIDER_OBSERVATION_CONTRACT = "ForgeProviderObservation/v1" as const;
export const FORGE_PROVIDER_OBSERVATION_PRODUCER = "world-weaver" as const;

export type ForgeProviderLifecycleStanding =
  | "available"
  | "deprecated"
  | "retired"
  | "unknown";

export type ForgeProviderServiceHealth =
  | "healthy"
  | "degraded"
  | "unavailable"
  | "unknown";

export type ForgeMediaCapability =
  | "video.generate"
  | "image.generate"
  | "image.edit"
  | "audio.generate"
  | "audio.transcribe"
  | "realtime.control";

export type ForgeProviderReplacementRef =
  | { readonly kind: "known"; readonly modelRefs: readonly string[] }
  | { readonly kind: "unknown"; readonly reason: string }
  | { readonly kind: "not_applicable" };

export interface ForgeProviderObservationV1 {
  readonly contract: typeof FORGE_PROVIDER_OBSERVATION_CONTRACT;
  readonly producerSoftwareId: typeof FORGE_PROVIDER_OBSERVATION_PRODUCER;
  readonly observationId: string;
  /** Product-owned provider identity. Atlas treats this as an opaque reference. */
  readonly providerRef: string;
  /** Product-owned model/endpoint identity. Atlas treats this as an opaque reference. */
  readonly modelRef: string;
  readonly capabilities: readonly ForgeMediaCapability[];
  readonly lifecycle: {
    readonly standing: ForgeProviderLifecycleStanding;
    /** Calendar date only; no shutdown time is inferred if the provider publishes none. */
    readonly scheduledEndDate?: string;
  };
  readonly serviceHealth: ForgeProviderServiceHealth;
  readonly replacement: ForgeProviderReplacementRef;
  readonly source: {
    readonly kind:
      | "first_party_docs"
      | "provider_status"
      | "runtime_probe"
      | "operator"
      | "unknown";
    readonly ref: string;
    readonly observedAt: string;
  };
  readonly privacy: {
    readonly containsRawMedia: false;
    readonly containsPromptText: false;
    readonly containsPii: false;
    readonly containsCredentials: false;
  };
  readonly grantsAuthority: false;
}

const LIFECYCLE = new Set<ForgeProviderLifecycleStanding>([
  "available",
  "deprecated",
  "retired",
  "unknown",
]);
const HEALTH = new Set<ForgeProviderServiceHealth>([
  "healthy",
  "degraded",
  "unavailable",
  "unknown",
]);
const CAPABILITIES = new Set<ForgeMediaCapability>([
  "video.generate",
  "image.generate",
  "image.edit",
  "audio.generate",
  "audio.transcribe",
  "realtime.control",
]);

const FORBIDDEN_KEYS = new Set([
  "rawMedia",
  "mediaBytes",
  "pixels",
  "promptText",
  "providerApiKey",
  "apiKey",
  "secret",
  "credentials",
]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const nonEmpty = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

const validTimestamp = (value: unknown): value is string =>
  nonEmpty(value) && !Number.isNaN(Date.parse(value));

const validDate = (value: unknown): value is string =>
  nonEmpty(value) &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(value + "T00:00:00Z"));

export function validateForgeProviderObservation(input: unknown): string[] {
  const violations: string[] = [];
  if (!isRecord(input)) return ["observation must be an object."];

  for (const key of FORBIDDEN_KEYS) {
    if (key in input) violations.push(`forbidden top-level field: ${key}.`);
  }

  if (input.contract !== FORGE_PROVIDER_OBSERVATION_CONTRACT) {
    violations.push(`contract must equal ${FORGE_PROVIDER_OBSERVATION_CONTRACT}.`);
  }
  if (input.producerSoftwareId !== FORGE_PROVIDER_OBSERVATION_PRODUCER) {
    violations.push(`producerSoftwareId must equal ${FORGE_PROVIDER_OBSERVATION_PRODUCER}.`);
  }
  if (!nonEmpty(input.observationId)) violations.push("observationId must be non-empty.");
  if (!nonEmpty(input.providerRef)) violations.push("providerRef must be non-empty.");
  if (!nonEmpty(input.modelRef)) violations.push("modelRef must be non-empty.");

  if (
    !Array.isArray(input.capabilities) ||
    input.capabilities.length === 0 ||
    !input.capabilities.every((value) => CAPABILITIES.has(value as ForgeMediaCapability))
  ) {
    violations.push("capabilities must contain supported media capabilities.");
  }

  if (!isRecord(input.lifecycle)) {
    violations.push("lifecycle must be an object.");
  } else {
    if (!LIFECYCLE.has(input.lifecycle.standing as ForgeProviderLifecycleStanding)) {
      violations.push("lifecycle.standing is unsupported.");
    }
    if (
      input.lifecycle.scheduledEndDate !== undefined &&
      !validDate(input.lifecycle.scheduledEndDate)
    ) {
      violations.push("lifecycle.scheduledEndDate must be YYYY-MM-DD when present.");
    }
  }

  if (!HEALTH.has(input.serviceHealth as ForgeProviderServiceHealth)) {
    violations.push("serviceHealth is unsupported.");
  }

  if (!isRecord(input.replacement)) {
    violations.push("replacement must be typed.");
  } else if (input.replacement.kind === "known") {
    if (
      !Array.isArray(input.replacement.modelRefs) ||
      input.replacement.modelRefs.length === 0 ||
      !input.replacement.modelRefs.every(nonEmpty)
    ) {
      violations.push("known replacement requires non-empty modelRefs.");
    }
  } else if (input.replacement.kind === "unknown") {
    if (!nonEmpty(input.replacement.reason)) {
      violations.push("unknown replacement must explain the absence.");
    }
  } else if (input.replacement.kind !== "not_applicable") {
    violations.push("replacement.kind must be known, unknown or not_applicable.");
  }

  if (!isRecord(input.source)) {
    violations.push("source must be explicit.");
  } else {
    if (!nonEmpty(input.source.ref)) violations.push("source.ref must be non-empty.");
    if (!validTimestamp(input.source.observedAt)) {
      violations.push("source.observedAt must be a timestamp.");
    }
  }

  if (!isRecord(input.privacy)) {
    violations.push("privacy boundary must be explicit.");
  } else {
    if (input.privacy.containsRawMedia !== false) violations.push("raw media may not cross.");
    if (input.privacy.containsPromptText !== false) violations.push("prompt text may not cross.");
    if (input.privacy.containsPii !== false) violations.push("PII may not cross.");
    if (input.privacy.containsCredentials !== false) violations.push("credentials may not cross.");
  }

  if (input.grantsAuthority !== false) violations.push("grantsAuthority must be false.");
  return violations;
}
