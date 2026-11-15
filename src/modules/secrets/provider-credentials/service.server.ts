// Provider credential registry V1 — save. SERVER ONLY.
// Value goes to Secret Manager under the tenant-derived name; the registry row
// holds the reference and a one-way fingerprint. Never returns, logs or audits the value.

import { secretFingerprint } from "../key-derivation.server";
import type { SecretManagerTransport } from "../root.server";
import {
  credentialProvider,
  expiryFromDays,
  isCredentialPurpose,
  isCredentialType,
  secretRefFor,
  validateCredentialValue,
  type CredentialProvider,
  type CredentialPurposeId,
  type CredentialProviderId,
  type CredentialTypeId,
} from "./catalog";
import { classifySecretManagerWriteError, describeSecretManagerBlocker } from "./secret-manager-errors";

export interface RegisterInput {
  provider: CredentialProviderId;
  purpose: CredentialPurposeId;
  credentialType: CredentialTypeId;
  fingerprint: string;
  expiresAt: string;
}

export interface SaveProviderCredentialDeps {
  /** Cloud-admin + provider roles + active-organisation stewardship. Throws when refused. */
  authorize: (provider: CredentialProvider) => Promise<void>;
  activeOrganisationId: () => Promise<string | null>;
  transport: () => SecretManagerTransport;
  projectId: () => string | null;
  write: (name: string, bytes: Uint8Array) => Promise<void>;
  /** Atomic supersede-and-insert, as the caller (RLS applies). */
  register: (input: RegisterInput) => Promise<{ id: string }>;
  now?: () => Date;
}

export interface SaveProviderCredentialInput {
  provider: unknown;
  purpose: unknown;
  credentialType?: unknown;
  value: unknown;
  expiresInDays?: number;
}

export interface SaveProviderCredentialResult {
  saved: true;
  bindingId: string;
  provider: CredentialProviderId;
  purpose: CredentialPurposeId;
  secretRef: string;
  fingerprint: string;
  expiresAt: string;
}

export async function saveProviderCredential(
  input: SaveProviderCredentialInput,
  deps: SaveProviderCredentialDeps,
): Promise<SaveProviderCredentialResult> {
  const provider = credentialProvider(input.provider);
  if (!provider) throw new Error("Unknown provider.");
  await deps.authorize(provider);

  if (!isCredentialPurpose(provider, input.purpose)) throw new Error(`Unknown purpose for ${provider.label}.`);
  const credentialType = input.credentialType ?? "api_key";
  if (!isCredentialType(provider, credentialType)) throw new Error(`Unsupported credential type for ${provider.label}.`);
  const purpose = input.purpose;
  const value = validateCredentialValue(provider.id, input.value);
  const now = (deps.now ?? (() => new Date()))();
  const expiresAt = expiryFromDays(input.expiresInDays, now).toISOString();

  const organisationId = await deps.activeOrganisationId();
  if (!organisationId) throw new Error("No active organisation: switch into the organisation that owns this credential first.");
  if (deps.transport() === "none") {
    throw new Error("Not saved: Atlas has no Google Cloud identity. Link the Google Cloud connector with Secret Manager access first.");
  }

  const secretRef = secretRefFor(provider.id, purpose, organisationId);
  try {
    await deps.write(secretRef, new TextEncoder().encode(value));
  } catch (error) {
    throw new Error(describeSecretManagerBlocker(classifySecretManagerWriteError(error), { projectId: deps.projectId(), secretRef }));
  }

  const fingerprint = await secretFingerprint(value);
  let bindingId: string;
  try {
    ({ id: bindingId } = await deps.register({ provider: provider.id, purpose, credentialType, fingerprint, expiresAt }));
  } catch {
    throw new Error("The key reached Secret Manager but was not registered, so Atlas will not use it. Save it again.");
  }
  return { saved: true, bindingId, provider: provider.id, purpose, secretRef, fingerprint, expiresAt };
}
