/**
 * Witness Core — append-only hash chain and verification.
 *
 * Each entry names the hash of its predecessor. Any edit, deletion or
 * reordering changes a hash and breaks the link, and the break is reported
 * with the entry it occurred at rather than as a bare boolean.
 */

import { isAbsent } from "../protocol/absence";
import { WitnessError } from "../protocol/errors";
import type {
  DeviceIdentity,
  LedgerEntry,
  VerificationFinding,
  VerificationReport,
} from "../protocol/types";
import { isSupportedProtocolVersion, PROTOCOL_VERSION } from "../protocol/version";
import { computeEntryHash } from "./entry";
import { verifyEntrySignature } from "./identity";

export interface ChainHead {
  readonly sequence: number;
  readonly entryHash: string | null;
}

export function headOf(entries: readonly LedgerEntry[]): ChainHead {
  const last = entries[entries.length - 1];
  return last ? { sequence: last.sequence, entryHash: last.entryHash } : { sequence: -1, entryHash: null };
}

/** Next link context for a new entry. Guarantees strictly increasing sequence. */
export function nextLink(entries: readonly LedgerEntry[]): { sequence: number; previousEntryHash: string | null } {
  const head = headOf(entries);
  return { sequence: head.sequence + 1, previousEntryHash: head.entryHash };
}

export interface VerifyOptions {
  /** Known device public keys, by device id. Unknown devices are reported, not assumed valid. */
  readonly devices?: readonly DeviceIdentity[];
  readonly verifiedAt?: string;
}

export async function verifyChain(
  entries: readonly LedgerEntry[],
  options: VerifyOptions = {},
): Promise<VerificationReport> {
  const findings: VerificationFinding[] = [];
  const deviceMap = new Map((options.devices ?? []).map((d) => [d.deviceId, d]));
  const originalHashes = new Map<string, string>();
  let signaturesChecked = 0;
  let previousHash: string | null = null;
  let expectedSequence = 0;

  for (const entry of entries) {
    const at = { entryId: entry.entryId, sequence: entry.sequence };

    if (!isSupportedProtocolVersion(entry.protocolVersion))
      findings.push({ ...at, code: "UNSUPPORTED_VERSION", message: `Unknown protocol version ${String(entry.protocolVersion)}.` });

    if (entry.sequence !== expectedSequence)
      findings.push({ ...at, code: "SEQUENCE_BROKEN", message: `Expected sequence ${expectedSequence}, found ${entry.sequence}.` });

    if (entry.previousEntryHash !== previousHash)
      findings.push({
        ...at,
        code: "LINK_BROKEN",
        message: "This entry does not name the hash of the entry before it; the log has been reordered, edited or truncated.",
      });

    const recomputed = await computeEntryHash(entry);
    if (recomputed !== entry.entryHash)
      findings.push({ ...at, code: "HASH_MISMATCH", message: "Entry contents do not match the recorded hash." });

    if (isAbsent(entry.signature)) {
      findings.push({
        ...at,
        code: "SIGNATURE_ABSENT",
        message: `Not device-attributed: ${entry.signature.reason}`,
      });
    } else {
      const device = deviceMap.get(entry.signature.value ? entry.signature.deviceId : entry.deviceId);
      if (!device) {
        findings.push({ ...at, code: "UNKNOWN_DEVICE", message: `No public key known for device ${entry.deviceId}.` });
      } else {
        signaturesChecked += 1;
        const ok = await verifyEntrySignature(entry.entryHash, entry.signature.value, device.publicKeyJwk);
        if (!ok)
          findings.push({ ...at, code: "SIGNATURE_INVALID", message: "Device signature does not verify against the entry hash." });
      }
    }

    if (entry.type === "OBSERVATION") {
      for (const artifact of entry.observation.artifacts) {
        const seen = originalHashes.get(artifact.artifactId);
        if (seen && seen !== artifact.contentHash)
          findings.push({
            ...at,
            code: "ORIGINAL_REWRITTEN",
            message: `Original ${artifact.artifactId} appears twice with different content digests.`,
          });
        originalHashes.set(artifact.artifactId, artifact.contentHash);
      }
    }

    if (entry.type === "DERIVATIVE" && !originalHashes.has(entry.derivative.parentArtifactId))
      findings.push({
        ...at,
        code: "PARENT_NOT_ORIGINAL",
        message: `Derivative names parent ${entry.derivative.parentArtifactId}, which is not an original recorded earlier in this log.`,
      });

    previousHash = entry.entryHash;
    expectedSequence += 1;
  }

  return {
    protocolVersion: PROTOCOL_VERSION,
    verifiedAt: options.verifiedAt ?? new Date().toISOString(),
    entryCount: entries.length,
    headHash: previousHash,
    intact: findings.length === 0,
    signaturesChecked,
    findings,
  };
}

/** Guard used before appending: refuse to write onto a chain that is already broken. */
export function assertAppendable(entries: readonly LedgerEntry[], sequence: number): void {
  const head = headOf(entries);
  if (sequence !== head.sequence + 1)
    throw new WitnessError(
      "CHAIN_BROKEN",
      `Refusing to append at sequence ${sequence}; the log head is at ${head.sequence}.`,
    );
}
