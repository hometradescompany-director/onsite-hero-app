// Provider credential registry V1 — provider/type/purpose metadata. Pure, browser-safe.
// Holds no values. Mirrors the CHECK constraints on public.provider_credential_bindings:
// adding a provider here also needs a migration widening those constraints.

export const CREDENTIAL_PROVIDER_IDS = ["openai", "gemini"] as const;
export type CredentialProviderId = (typeof CREDENTIAL_PROVIDER_IDS)[number];

export const CREDENTIAL_PURPOSE_IDS = ["companion_chat", "model_inference"] as const;
export type CredentialPurposeId = (typeof CREDENTIAL_PURPOSE_IDS)[number];

export const CREDENTIAL_TYPE_IDS = ["api_key"] as const;
export type CredentialTypeId = (typeof CREDENTIAL_TYPE_IDS)[number];

export type CredentialStewardRole = "owner" | "admin";

export interface CredentialProvider {
  id: CredentialProviderId;
  label: string;
  /** The authority that issues the credential. Atlas never mints or derives it. */
  issuer: string;
  credentialTypes: readonly CredentialTypeId[];
  purposes: readonly CredentialPurposeId[];
  /** Roles (global and in the active organisation) that may manage this provider's credentials. */
  allowedRoles: readonly CredentialStewardRole[];
  /** Shape check only; never a guarantee the provider will accept it. */
  shape: RegExp;
  shapeHint: string;
  /**
   * Runtime code that reads tenant bindings for this provider. Empty means
   * stored and governed but not yet consumed: a typed absence, not a claim.
   */
  runtimeConsumers: readonly string[];
  /** Platform-level descriptor that predates this registry, if any. */
  legacyDescriptorId?: string;
}

export const CREDENTIAL_PURPOSE_LABELS: Readonly<Record<CredentialPurposeId, string>> = {
  companion_chat: "Companion chat",
  model_inference: "Model calls",
};

export const CREDENTIAL_PROVIDERS: Readonly<Record<CredentialProviderId, CredentialProvider>> = {
  openai: {
    id: "openai",
    label: "OpenAI",
    issuer: "OpenAI",
    credentialTypes: ["api_key"],
    purposes: ["companion_chat", "model_inference"],
    allowedRoles: ["owner", "admin"],
    shape: /^sk-[A-Za-z0-9_-]{20,300}$/,
    shapeHint: "OpenAI keys start with sk-.",
    runtimeConsumers: [],
    legacyDescriptorId: "OPENAI_API_KEY",
  },
  gemini: {
    id: "gemini",
    label: "Google Gemini",
    issuer: "Google AI Studio",
    credentialTypes: ["api_key"],
    purposes: ["companion_chat", "model_inference"],
    allowedRoles: ["owner", "admin"],
    shape: /^AIza[0-9A-Za-z_-]{35}$/,
    shapeHint: "Gemini keys start with AIza and are 39 characters.",
    runtimeConsumers: [],
  },
};

export const DEFAULT_EXPIRY_DAYS = 90;
export const MAX_EXPIRY_DAYS = 365;
const DAY_MS = 86_400_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function credentialProvider(id: unknown): CredentialProvider | undefined {
  return typeof id === "string" && Object.prototype.hasOwnProperty.call(CREDENTIAL_PROVIDERS, id)
    ? CREDENTIAL_PROVIDERS[id as CredentialProviderId]
    : undefined;
}

export function isCredentialPurpose(p: CredentialProvider, purpose: unknown): purpose is CredentialPurposeId {
  return typeof purpose === "string" && (p.purposes as readonly string[]).includes(purpose);
}

export function isCredentialType(p: CredentialProvider, type: unknown): type is CredentialTypeId {
  return typeof type === "string" && (p.credentialTypes as readonly string[]).includes(type);
}

/** Expiry from a whole number of days (default 90, 1..365). */
export function expiryFromDays(days: number | undefined, now: Date): Date {
  const d = days ?? DEFAULT_EXPIRY_DAYS;
  if (!Number.isInteger(d) || d < 1 || d > MAX_EXPIRY_DAYS) {
    throw new Error(`Expiry must be a whole number of days from 1 to ${MAX_EXPIRY_DAYS}.`);
  }
  return new Date(now.getTime() + d * DAY_MS);
}

/**
 * The only Secret Manager name a binding may use. Derived from an allowlisted
 * provider + purpose and a server-resolved tenant id; the database enforces the
 * same formula. No caller-supplied path can reach Secret Manager.
 */
export function secretRefFor(provider: CredentialProviderId, purpose: CredentialPurposeId, organisationId: string): string {
  const p = credentialProvider(provider);
  if (!p || !isCredentialPurpose(p, purpose)) throw new Error("Unknown provider or purpose.");
  if (!UUID.test(organisationId)) throw new Error("Invalid organisation id.");
  return `atlas-cred-${p.id}-${purpose.replace(/_/g, "-")}-${organisationId}`;
}

/** Returns the trimmed value or throws a message that never contains it. */
export function validateCredentialValue(provider: CredentialProviderId, value: unknown): string {
  const p = credentialProvider(provider);
  if (!p) throw new Error("Unknown provider.");
  const v = typeof value === "string" ? value.trim() : "";
  if (!p.shape.test(v)) throw new Error(`That doesn't look like a ${p.label} key. ${p.shapeHint}`);
  return v;
}

export type BindingStatus = "active" | "revoked" | "superseded";
export type BindingDisplayState = BindingStatus | "expired";

export function bindingDisplayState(status: BindingStatus, expiresAt: string, now: Date): BindingDisplayState {
  if (status !== "active") return status;
  return new Date(expiresAt).getTime() <= now.getTime() ? "expired" : "active";
}
