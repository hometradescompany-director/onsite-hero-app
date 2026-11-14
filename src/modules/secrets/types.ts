// Atlas secret bootstrap — typed vocabulary. Pure, browser-safe (no values).

/** Where a value legitimately comes from. */
export type SecretClass =
  | "public_config"
  | "root_external"
  | "derived_internal"
  | "cloud_mintable"
  | "provider_external"
  | "deprecated";

/** Resolution outcome. Never carries a value. */
export type SecretState =
  | "ready"
  | "derived"
  | "minted"
  | "external_required"
  | "root_not_configured"
  | "permission_denied"
  | "rotation_required"
  | "cloud_identity_missing"
  | "unavailable"
  | "unused";

/** Where a resolved value actually came from at resolution time. */
export type SecretSource =
  | "derived_internal"
  | "secret_manager"
  | "external_env"
  | "provider_external"
  | "absent";

export interface SecretDescriptor {
  /** Environment-variable name. Stable identity for derivation context. */
  id: string;
  class: SecretClass;
  /** Plain-language purpose. Never contains a value or a hint of one. */
  purpose: string;
  /** Modules that read it. */
  consumers: readonly string[];
  /** Only meaningful for derived_internal. */
  derivationVersion?: number;
  /** Derived output length in bytes. */
  derivedLengthBytes?: number;
  /** Encoding handed to the consumer. */
  encoding?: "base64url" | "hex";
  /** True when Atlas cannot function without it. */
  required: boolean;
  /** For cloud_mintable: what the root cloud authority would create. */
  mintPlan?: string;
  /** Non-secret configuration identifier rather than a credential. */
  configOnly?: boolean;
  /** Automatic rotation permitted (derived internal only). */
  rotatable: boolean;
}

/** Tamper-evident, value-free record of a resolution. */
export interface SecretReceipt {
  descriptorId: string;
  class: SecretClass;
  source: SecretSource;
  state: SecretState;
  derivationVersion: number | null;
  /** Non-reversible fingerprint of the resolved value, or null when absent. */
  fingerprint: string | null;
  /** Fingerprint of the root secret in use, never the root bytes. */
  rootFingerprint: string | null;
  rootVersion: number | null;
  deployment: string;
  consumers: readonly string[];
  resolvedAt: string;
  /** Witness canonical digest over the receipt body. */
  digest: string;
  /** Human-actionable next step when the state is not ready/derived/minted. */
  remainingAction: string | null;
}

export interface SecretPostureEntry {
  descriptorId: string;
  class: SecretClass;
  state: SecretState;
  source: SecretSource;
  present: boolean;
  fingerprint: string | null;
  derivationVersion: number | null;
  required: boolean;
  consumers: readonly string[];
  remainingAction: string | null;
}

export interface SecretPosture {
  deployment: string;
  rootFingerprint: string | null;
  rootVersion: number | null;
  rootState: "configured" | "root_not_configured";
  counts: Record<SecretClass, number>;
  states: Record<string, number>;
  entries: SecretPostureEntry[];
  generatedAt: string;
}

export interface BootstrapResult {
  dryRun: boolean;
  posture: SecretPosture;
  receipts: SecretReceipt[];
  /** Descriptors that no lawful authority in this runtime can satisfy. */
  externalRequired: string[];
  /** Descriptors flagged for rotation. */
  rotationRequired: string[];
}
