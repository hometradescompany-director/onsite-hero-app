// Provider credential registry V1 — runtime resolution. SERVER ONLY.
// Fails closed: anything other than a registered, unexpired binding whose
// stored value matches its fingerprint returns no value.

import { secretFingerprint } from "../key-derivation.server";
import type { SecretManagerTransport } from "../root.server";
import { secretRefFor, type BindingStatus, type CredentialProviderId, type CredentialPurposeId } from "./catalog";

export interface ActiveBinding {
  id: string;
  organisationId: string;
  provider: CredentialProviderId;
  purpose: CredentialPurposeId;
  secretRef: string;
  fingerprint: string;
  expiresAt: string;
  status: BindingStatus;
}

export type ProviderCredentialState =
  | "ready"
  | "no_tenant"
  | "not_registered"
  | "expired"
  | "revoked"
  | "reference_mismatch"
  | "cloud_identity_missing"
  | "secret_missing"
  | "permission_denied"
  | "unavailable"
  | "fingerprint_mismatch";

export interface ResolvedProviderCredential {
  /** In-process only. Never log, return over HTTP, or persist. */
  value: string | null;
  state: ProviderCredentialState;
  bindingId: string | null;
  fingerprint: string | null;
}

export interface ResolveProviderCredentialDeps {
  loadActiveBinding: (organisationId: string, provider: CredentialProviderId, purpose: CredentialPurposeId) => Promise<ActiveBinding | null>;
  transport: () => SecretManagerTransport;
  read: (name: string) => Promise<Uint8Array | null>;
  now?: () => Date;
}

export async function resolveProviderCredential(
  query: { organisationId: string | null; provider: CredentialProviderId; purpose: CredentialPurposeId },
  deps: ResolveProviderCredentialDeps,
): Promise<ResolvedProviderCredential> {
  const none = (state: ProviderCredentialState, b: ActiveBinding | null = null): ResolvedProviderCredential => ({
    value: null, state, bindingId: b?.id ?? null, fingerprint: b?.fingerprint ?? null,
  });
  if (!query.organisationId) return none("no_tenant");
  const b = await deps.loadActiveBinding(query.organisationId, query.provider, query.purpose);
  if (!b) return none("not_registered");
  if (b.status !== "active") return none("revoked", b);
  const now = (deps.now ?? (() => new Date()))();
  if (new Date(b.expiresAt).getTime() <= now.getTime()) return none("expired", b);
  if (
    b.organisationId !== query.organisationId || b.provider !== query.provider || b.purpose !== query.purpose ||
    b.secretRef !== secretRefFor(query.provider, query.purpose, query.organisationId)
  ) return none("reference_mismatch", b);
  if (deps.transport() === "none") return none("cloud_identity_missing", b);

  let bytes: Uint8Array | null;
  try {
    bytes = await deps.read(b.secretRef);
  } catch (error) {
    const code = (error as { detail?: { code?: string } })?.detail?.code;
    return none(code === "permission_denied" ? "permission_denied" : "unavailable", b);
  }
  const value = bytes && bytes.length ? new TextDecoder().decode(bytes).trim() : "";
  if (!value) return none("secret_missing", b);
  if ((await secretFingerprint(value)) !== b.fingerprint) return none("fingerprint_mismatch", b);
  return { value, state: "ready", bindingId: b.id, fingerprint: b.fingerprint };
}
