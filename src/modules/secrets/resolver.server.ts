// Atlas secret bootstrap — resolver, posture and bootstrap. SERVER ONLY.
//
// resolveSecret returns a value for in-process use plus a value-free receipt.
// secretPosture and bootstrapMissingSecrets return receipts and statuses only:
// no caller of those two can ever obtain secret material.

import {
  encodeBase64Url,
  encodeHex,
  hkdfSha256,
  secretFingerprint,
} from "../../witness/protocol/key-derivation.server";
import { SECRET_DESCRIPTORS, descriptor, isDerivable } from "./registry";
import { buildSecretReceipt } from "./receipts";
import { deployment, resolveRoot } from "./root.server";
import type { RootResolution } from "./root.server";
import type {
  BootstrapResult,
  SecretClass,
  SecretDescriptor,
  SecretPosture,
  SecretPostureEntry,
  SecretReceipt,
  SecretSource,
  SecretState,
} from "./types";

export interface ResolvedSecret {
  descriptorId: string;
  /** In-process only. Never log, return over HTTP, or persist. */
  value: string | null;
  receipt: SecretReceipt;
}

function envValue(id: string): string | undefined {
  const v = process.env[id];
  return v && v.trim() !== "" ? v : undefined;
}

function remainingActionFor(d: SecretDescriptor, state: SecretState): string | null {
  switch (state) {
    case "external_required":
      return d.class === "cloud_mintable"
        ? `Provide a root cloud identity so Atlas can ${d.mintPlan ?? "provision this"}.`
        : `Obtain ${d.id} from its issuing authority and store it in the platform secret store.`;
    case "root_not_configured":
      return "Configure ATLAS_ROOT_SECRET or a root cloud identity with Secret Manager access.";
    case "permission_denied":
      return "The root identity exists but lacks permission for this operation.";
    case "rotation_required":
      return `${d.id} is suspected exposed. Rotate it at the issuing authority.`;
    default:
      return null;
  }
}

/**
 * Resolve one descriptor. Derivation happens only for derived_internal
 * descriptors; a provider-issued credential is never manufactured.
 */
export async function resolveSecret(
  descriptorId: string,
  options: { root?: RootResolution; allowMintRoot?: boolean } = {},
): Promise<ResolvedSecret> {
  const d = descriptor(descriptorId);
  if (!d) throw new Error(`Unknown secret descriptor: ${descriptorId}`);

  const deploy = deployment();
  const resolvedAt = new Date().toISOString();
  const existing = envValue(d.id);

  const finish = async (
    value: string | null,
    source: SecretSource,
    state: SecretState,
    root: RootResolution | null,
    derivationVersion: number | null,
  ): Promise<ResolvedSecret> => {
    const receipt = await buildSecretReceipt({
      descriptor: d,
      source,
      state,
      fingerprint: value === null ? null : await secretFingerprint(value),
      rootFingerprint: root?.fingerprint ?? null,
      rootVersion: root?.available ? root.version : null,
      derivationVersion,
      deployment: deploy,
      resolvedAt,
      remainingAction: remainingActionFor(d, state),
    });
    return { descriptorId: d.id, value, receipt };
  };

  // An explicitly supplied value always wins: Atlas never shadows operator config.
  if (existing) {
    return finish(existing, "external_env", "ready", null, null);
  }

  if (!isDerivable(d)) {
    // public_config / root_external / cloud_mintable / provider_external.
    const state: SecretState = d.class === "deprecated" ? "unused" : "external_required";
    return finish(null, "absent", state, null, null);
  }

  const root = options.root ?? (await resolveRoot({ allowMint: options.allowMintRoot === true }));
  if (!root.available || !root.bytes) {
    return finish(null, "absent", "root_not_configured", null, null);
  }

  const version = d.derivationVersion ?? 1;
  const bytes = await hkdfSha256(
    root.bytes,
    { descriptorId: d.id, deployment: deploy, version },
    d.derivedLengthBytes ?? 32,
  );
  const value = d.encoding === "hex" ? encodeHex(bytes) : encodeBase64Url(bytes);
  return finish(value, "derived_internal", "derived", root, version);
}

/** Names, states and fingerprints only. Structurally incapable of leaking a value. */
export async function secretPosture(): Promise<SecretPosture> {
  const root = await resolveRoot({ allowMint: false });
  const entries: SecretPostureEntry[] = [];
  const counts = emptyCounts();
  const states: Record<string, number> = {};

  for (const d of SECRET_DESCRIPTORS) {
    const { receipt } = await resolveSecret(d.id, { root });
    counts[d.class] += 1;
    states[receipt.state] = (states[receipt.state] ?? 0) + 1;
    entries.push({
      descriptorId: d.id,
      class: d.class,
      state: receipt.state,
      source: receipt.source,
      present: receipt.fingerprint !== null,
      fingerprint: receipt.fingerprint,
      derivationVersion: receipt.derivationVersion,
      required: d.required,
      consumers: d.consumers,
      remainingAction: receipt.remainingAction,
    });
  }

  return {
    deployment: deployment(),
    rootFingerprint: root.fingerprint,
    rootVersion: root.available ? root.version : null,
    rootState: root.available ? "configured" : "root_not_configured",
    counts,
    states,
    entries,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Resolve or derive everything lawfully possible. dryRun (the default) never
 * mints a root and never calls a provider; it reports what would happen.
 */
export async function bootstrapMissingSecrets(
  options: { dryRun?: boolean } = {},
): Promise<BootstrapResult> {
  const dryRun = options.dryRun !== false;
  const root = await resolveRoot({ allowMint: !dryRun });
  const receipts: SecretReceipt[] = [];

  for (const d of SECRET_DESCRIPTORS) {
    const { receipt } = await resolveSecret(d.id, { root });
    receipts.push(receipt);
  }

  const posture = await secretPosture();
  return {
    dryRun,
    posture,
    receipts,
    externalRequired: receipts.filter((r) => r.state === "external_required").map((r) => r.descriptorId),
    rotationRequired: receipts.filter((r) => r.state === "rotation_required").map((r) => r.descriptorId),
  };
}

/** Rotate a derived internal secret by bumping its derivation version. */
export async function rotateDerivedSecret(
  descriptorId: string,
  nextVersion: number,
): Promise<{ previousFingerprint: string | null; currentFingerprint: string | null }> {
  const d = descriptor(descriptorId);
  if (!d) throw new Error(`Unknown secret descriptor: ${descriptorId}`);
  if (!isDerivable(d) || !d.rotatable) {
    throw new Error(`${descriptorId} is not an Atlas-derived secret and cannot be rotated by Atlas.`);
  }
  const root = await resolveRoot({ allowMint: false });
  if (!root.available || !root.bytes) {
    throw new Error("root_not_configured");
  }
  const deploy = deployment();
  const prev = await hkdfSha256(root.bytes, {
    descriptorId,
    deployment: deploy,
    version: d.derivationVersion ?? 1,
  });
  const next = await hkdfSha256(root.bytes, { descriptorId, deployment: deploy, version: nextVersion });
  return {
    previousFingerprint: await secretFingerprint(prev),
    currentFingerprint: await secretFingerprint(next),
  };
}

function emptyCounts(): Record<SecretClass, number> {
  return {
    public_config: 0,
    root_external: 0,
    derived_internal: 0,
    cloud_mintable: 0,
    provider_external: 0,
    deprecated: 0,
  };
}
