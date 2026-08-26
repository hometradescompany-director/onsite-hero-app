/**
 * Witness Core — evidence bundles.
 *
 * A bundle is what leaves the device: the log, the public device identities,
 * and a manifest of artifact digests. It carries no private keys and no pixels;
 * media travels alongside and is matched back by digest.
 */

import { digestStructure } from "../protocol/hash";
import type { DeviceIdentity, LedgerEntry, VerificationReport } from "../protocol/types";
import { PROTOCOL_VERSION } from "../protocol/version";
import { verifyChain } from "./chain";

export interface BundleArtifactRef {
  readonly artifactId: string;
  readonly role: "original" | "derivative";
  readonly mimeType: string;
  readonly contentHash: string | null;
  readonly byteLength: number;
  readonly parentArtifactId: string | null;
}

export interface EvidenceBundle {
  readonly protocolVersion: typeof PROTOCOL_VERSION;
  readonly bundleId: string;
  readonly exportedAt: string;
  readonly exportedBy: string;
  readonly entries: readonly LedgerEntry[];
  readonly devices: readonly DeviceIdentity[];
  readonly artifacts: readonly BundleArtifactRef[];
  readonly headHash: string | null;
  readonly verification: VerificationReport;
}

export function artifactManifest(entries: readonly LedgerEntry[]): BundleArtifactRef[] {
  const refs: BundleArtifactRef[] = [];
  for (const entry of entries) {
    if (entry.type === "OBSERVATION") {
      for (const a of entry.observation.artifacts) {
        refs.push({
          artifactId: a.artifactId,
          role: "original",
          mimeType: a.mimeType,
          contentHash: a.contentHash,
          byteLength: a.byteLength,
          parentArtifactId: null,
        });
      }
    }
    if (entry.type === "DERIVATIVE") {
      const d = entry.derivative;
      refs.push({
        artifactId: d.derivativeId,
        role: "derivative",
        mimeType: d.mimeType,
        contentHash: d.contentHash.absent ? null : d.contentHash.value,
        byteLength: d.byteLength,
        parentArtifactId: d.parentArtifactId,
      });
    }
  }
  return refs;
}

export async function buildEvidenceBundle(input: {
  readonly entries: readonly LedgerEntry[];
  readonly devices: readonly DeviceIdentity[];
  readonly exportedBy: string;
  readonly exportedAt: string;
}): Promise<EvidenceBundle> {
  const verification = await verifyChain(input.entries, {
    devices: input.devices,
    verifiedAt: input.exportedAt,
  });
  const entries = input.entries;
  const bundleId = `wbun_${(await digestStructure({ head: verification.headHash, at: input.exportedAt })).slice(0, 24)}`;
  return {
    protocolVersion: PROTOCOL_VERSION,
    bundleId,
    exportedAt: input.exportedAt,
    exportedBy: input.exportedBy,
    entries,
    devices: input.devices,
    artifacts: artifactManifest(entries),
    headHash: verification.headHash,
    verification,
  };
}
