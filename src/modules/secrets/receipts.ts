// Atlas secret bootstrap — value-free, tamper-evident receipts.
//
// A receipt proves that a resolution happened and which version produced it.
// It must never make a secret recoverable, so it carries fingerprints only.

import { digestStructure } from "../../witness/protocol/hash";
import type { SecretDescriptor, SecretReceipt, SecretSource, SecretState } from "./types";

export interface ReceiptInput {
  descriptor: SecretDescriptor;
  source: SecretSource;
  state: SecretState;
  fingerprint: string | null;
  rootFingerprint: string | null;
  rootVersion: number | null;
  derivationVersion: number | null;
  deployment: string;
  resolvedAt: string;
  remainingAction?: string | null;
}

/** Fingerprints look like "sha256:<16 hex>" and are the only digest shape allowed. */
const FINGERPRINT = /^sha256:[0-9a-f]{16}$/;

export function isFingerprint(value: unknown): value is string {
  return typeof value === "string" && FINGERPRINT.test(value);
}

export async function buildSecretReceipt(input: ReceiptInput): Promise<SecretReceipt> {
  if (input.fingerprint !== null && !isFingerprint(input.fingerprint)) {
    throw new Error("Refusing to build a receipt: fingerprint is not a truncated SHA-256 marker.");
  }
  if (input.rootFingerprint !== null && !isFingerprint(input.rootFingerprint)) {
    throw new Error("Refusing to build a receipt: root fingerprint is not a truncated SHA-256 marker.");
  }
  const body = {
    descriptorId: input.descriptor.id,
    class: input.descriptor.class,
    source: input.source,
    state: input.state,
    derivationVersion: input.derivationVersion,
    fingerprint: input.fingerprint,
    rootFingerprint: input.rootFingerprint,
    rootVersion: input.rootVersion,
    deployment: input.deployment,
    consumers: input.descriptor.consumers,
    resolvedAt: input.resolvedAt,
    remainingAction: input.remainingAction ?? null,
  };
  const digest = await digestStructure(body);
  return { ...body, digest } as SecretReceipt;
}

/** Recompute the digest and compare. Any edit to a receipt body breaks this. */
export async function verifySecretReceipt(receipt: SecretReceipt): Promise<boolean> {
  const { digest, ...body } = receipt;
  return (await digestStructure(body)) === digest;
}

/**
 * Defence in depth: assert a candidate secret value does not appear anywhere in
 * a structure destined for a log, an event or a user-facing report.
 */
export function containsSecretValue(structure: unknown, secretValue: string): boolean {
  if (secretValue.length < 8) return false;
  return JSON.stringify(structure ?? null).includes(secretValue);
}
