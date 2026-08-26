/**
 * Witness SDK — the integration surface.
 *
 *   const recorder = await Recorder.open(new IndexedDbStore());
 *   await recorder.recordObservation({ subject: "Roof cavity", artifacts: [...] });
 *   const report = await recorder.verify();
 *
 * Offline by construction: nothing here reaches the network, and no host
 * system, framework or vendor concept appears in this package.
 */

import { absent, present, type Absence, type Known } from "./protocol/absence";
import { WitnessError } from "./protocol/errors";
import type {
  AbsenceDeclarationEntry,
  DeviceIdentity,
  GeoFix,
  LedgerEntry,
  OriginalArtifact,
  VerificationReport,
} from "./protocol/types";
import { validateEntry } from "./protocol/validate";
import { capabilities } from "./core/capabilities";
import { buildEvidenceBundle, type EvidenceBundle } from "./core/bundle";
import { nextLink, verifyChain } from "./core/chain";
import { sealEntry } from "./core/entry";
import { captureOriginal, deriveFromOriginal, verifyOriginalBytes, type CaptureInput, type DeriveInput } from "./core/artifact";
import { createDeviceIdentity, importPrivateKey } from "./core/identity";
import { MemoryStore } from "./storage/memory-store";
import type { StoredBlob, WitnessStore } from "./storage/store";

export interface RecordObservationInput {
  readonly subject?: string;
  readonly note?: string;
  readonly location?: GeoFix;
  readonly locationAbsence?: Absence;
  readonly tags?: readonly string[];
  /** Captures already hashed via `capture()`, paired with their bytes for storage. */
  readonly artifacts?: readonly OriginalArtifact[];
  readonly recordedAt?: string;
}

export class Recorder {
  private constructor(
    readonly store: WitnessStore,
    private identity: DeviceIdentity,
    private privateKey: CryptoKey | null,
    private keyAbsence: Absence | null,
  ) {}

  /** Open a recorder, reusing the device identity already held on this device. */
  static async open(store: WitnessStore = new MemoryStore(), label?: string): Promise<Recorder> {
    const devices = await store.loadDevices();
    const existing = devices[0];
    if (existing) {
      const jwk = await store.loadPrivateKeyJwk(existing.deviceId);
      if (jwk) return new Recorder(store, existing, await importPrivateKey(jwk), null);
      return new Recorder(
        store,
        existing,
        null,
        absent(
          "NOT_LOCATED",
          "This device identity is known but its private signing key is not present in local storage; new entries can be chained but not signed.",
          new Date().toISOString(),
          existing.deviceId,
        ),
      );
    }
    const created = await createDeviceIdentity(label ? { label } : undefined);
    await store.saveDevice(created.identity, created.privateKeyJwk);
    return new Recorder(store, created.identity, created.privateKey, null);
  }

  get device(): DeviceIdentity {
    return this.identity;
  }

  /** Why entries are unsigned, when they are. Never a silent null. */
  get signingStatus(): Known<string> {
    return this.privateKey
      ? present(this.identity.signatureSuite)
      : (this.keyAbsence ?? absent("STATUS_UNKNOWN", "Signing key state unknown.", new Date().toISOString()));
  }

  async entries(): Promise<readonly LedgerEntry[]> {
    return this.store.listEntries();
  }

  /** Hash bytes at capture time and persist the immutable original. */
  async capture(input: Omit<CaptureInput, "capturedBy"> & { capturedBy?: string }): Promise<OriginalArtifact> {
    const artifact = await captureOriginal({ ...input, capturedBy: input.capturedBy ?? this.identity.deviceId });
    const view = input.bytes instanceof Uint8Array ? input.bytes : new Uint8Array(input.bytes);
    await this.store.putBlob({ artifactId: artifact.artifactId, mimeType: artifact.mimeType, bytes: view });
    return artifact;
  }

  private async seal(body: Parameters<typeof sealEntry>[0], recordedAt: string): Promise<LedgerEntry> {
    const existing = await this.store.listEntries();
    const link = nextLink(existing);
    const entry = await sealEntry(body, {
      ...link,
      deviceId: this.identity.deviceId,
      recordedAt,
      ...(this.privateKey ? { privateKey: this.privateKey } : {}),
    });
    validateEntry(entry);
    await this.store.appendEntry(entry);
    return entry;
  }

  async recordObservation(input: RecordObservationInput): Promise<LedgerEntry> {
    const recordedAt = input.recordedAt ?? new Date().toISOString();
    const missing = (field: string, type: Parameters<typeof absent>[0] = "NEVER_EXISTED") =>
      absent(type, `No ${field} was supplied for this observation.`, recordedAt, this.identity.deviceId);
    return this.seal(
      {
        type: "OBSERVATION",
        observation: {
          subject: input.subject ? present(input.subject) : missing("subject"),
          note: input.note ? present(input.note) : missing("note"),
          location: input.location
            ? present(input.location)
            : (input.locationAbsence ??
              missing("location fix", "NOT_LOCATED")),
          artifacts: input.artifacts ?? [],
          tags: input.tags ?? [],
        },
      },
      recordedAt,
    );
  }

  /** Record a derivative of an original. The original is never touched. */
  async recordDerivative(input: Omit<DeriveInput, "producedBy" | "producedAt"> & {
    readonly producedBy?: string;
    readonly producedAt?: string;
    readonly store?: boolean;
  }): Promise<LedgerEntry> {
    const producedAt = input.producedAt ?? new Date().toISOString();
    const derivative = await deriveFromOriginal({
      ...input,
      producedBy: input.producedBy ?? this.identity.deviceId,
      producedAt,
    });
    if (input.bytes && input.store !== false) {
      const view = input.bytes instanceof Uint8Array ? input.bytes : new Uint8Array(input.bytes);
      await this.store.putBlob({ artifactId: derivative.derivativeId, mimeType: derivative.mimeType, bytes: view });
    }
    return this.seal({ type: "DERIVATIVE", derivative }, producedAt);
  }

  /** Declare that something expected is missing, and why. */
  async declareAbsence(input: {
    readonly targetKind: AbsenceDeclarationEntry["targetKind"];
    readonly targetId: string;
    readonly absence: Absence;
  }): Promise<LedgerEntry> {
    return this.seal(
      { type: "ABSENCE_DECLARATION", targetKind: input.targetKind, targetId: input.targetId, absence: input.absence },
      input.absence.observedAt,
    );
  }

  /**
   * Delete derivative bytes while preserving the record of them. Originals are
   * refused: deleting captured reality is not a Witness operation.
   */
  async discardDerivativeBytes(derivativeId: string, reason: string, observedBy?: string): Promise<LedgerEntry> {
    if (!derivativeId.startsWith("wder_"))
      throw new WitnessError("ORIGINAL_IMMUTABLE", "Only derivative bytes may be discarded; originals are immutable.");
    await this.store.deleteBlob(derivativeId);
    return this.declareAbsence({
      targetKind: "derivative",
      targetId: derivativeId,
      absence: absent("DELIBERATELY_DELETED", reason, new Date().toISOString(), observedBy ?? this.identity.deviceId),
    });
  }

  /** Re-hash stored bytes against the recorded digest. */
  async verifyArtifactBytes(artifact: OriginalArtifact): Promise<Known<boolean>> {
    const blob = await this.store.getBlob(artifact.artifactId);
    if (!blob)
      return absent(
        "NOT_LOCATED",
        `Bytes for ${artifact.artifactId} are not present in this device's store; the record survives, the media does not.`,
        new Date().toISOString(),
        this.identity.deviceId,
      );
    return present(await verifyOriginalBytes(artifact, blob.bytes));
  }

  async verify(): Promise<VerificationReport> {
    const [entries, devices] = await Promise.all([this.store.listEntries(), this.store.loadDevices()]);
    return verifyChain(entries, { devices });
  }

  async exportBundle(exportedAt = new Date().toISOString()): Promise<EvidenceBundle> {
    const [entries, devices] = await Promise.all([this.store.listEntries(), this.store.loadDevices()]);
    return buildEvidenceBundle({ entries, devices, exportedBy: this.identity.deviceId, exportedAt });
  }
}

export const witness = {
  capabilities,
  open: Recorder.open,
  verifyChain,
  buildEvidenceBundle,
} as const;

export type { EvidenceBundle, StoredBlob, WitnessStore, CaptureInput, DeriveInput };
