// Alice Solitaire Chamber — receipts on the existing Witness protocol.
//
// Each chamber event is sealed as a Witness observation: hash-chained, signed
// by this device's key, and checkable with the ordinary Witness verifier. The
// chamber keeps its own small ledger in browser storage so card games never
// mix into the Witness field log. Nothing here writes to the Atlas event
// spine or the relationships registry: the relationships a receipt names are
// declarations inside the receipt, not registry rows.

import {
  Recorder,
  WitnessError,
  absent,
  canonicalJson,
  type DeviceIdentity,
  type LedgerEntry,
  type StoredBlob,
  type VerificationReport,
  type WitnessStore,
} from "@/witness";
import { ENGINE_VERSION } from "./engine";
import { PLAYER_VERSION } from "./player";

export const CHAMBER_SLUG = "alice-solitaire";
/** Browser storage is small; the ledger refuses new receipts past this rather than failing later. */
export const MAX_RECEIPTS = 400;

export type ChamberEvent =
  | "run.started"
  | "run.paused"
  | "run.resumed"
  | "run.stopped"
  | "run.completed"
  | "game.finished";

export interface ReceiptRelationship {
  readonly from: string;
  readonly kind: string;
  readonly to: string;
}

export interface ChamberReceiptInput {
  readonly event: ChamberEvent;
  /** The run or game this receipt belongs to. */
  readonly subjectId: string;
  readonly facts: Readonly<Record<string, string | number | boolean>>;
  readonly relationships?: readonly ReceiptRelationship[];
}

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

interface StoredDevice {
  readonly identity: DeviceIdentity;
  readonly privateKeyJwk: JsonWebKey | null;
}

/** An append-only Witness store over browser key-value storage. */
export class LocalWitnessStore implements WitnessStore {
  readonly name = "alice-solitaire-local";
  constructor(
    private readonly storage: KeyValueStorage,
    private readonly prefix = `${CHAMBER_SLUG}:witness:v1`,
  ) {}

  private read<T>(key: string): T[] {
    const raw = this.storage.getItem(`${this.prefix}:${key}`);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new WitnessError("STORE_FAILURE", `Stored ${key} are not a list.`);
    return parsed as T[];
  }

  private write(key: string, value: unknown): void {
    this.storage.setItem(`${this.prefix}:${key}`, JSON.stringify(value));
  }

  async appendEntry(entry: LedgerEntry): Promise<void> {
    const entries = this.read<LedgerEntry>("entries");
    if (entries.some((existing) => existing.entryId === entry.entryId))
      throw new WitnessError("STORE_FAILURE", `Entry ${entry.entryId} already exists; the log is append-only.`);
    if (entries.length >= MAX_RECEIPTS)
      throw new WitnessError("STORE_FAILURE", `This chamber ledger holds its limit of ${MAX_RECEIPTS} receipts.`);
    this.write("entries", [...entries, entry]);
  }

  async listEntries(): Promise<readonly LedgerEntry[]> {
    return this.read<LedgerEntry>("entries").sort((a, b) => a.sequence - b.sequence);
  }

  async putBlob(_blob: StoredBlob): Promise<void> {
    throw new WitnessError("STORE_FAILURE", "The chamber ledger stores receipts only, not media.");
  }

  async getBlob(): Promise<StoredBlob | null> {
    return null;
  }

  async deleteBlob(): Promise<void> {}

  async saveDevice(identity: DeviceIdentity, privateKeyJwk: JsonWebKey | null): Promise<void> {
    const devices = this.read<StoredDevice>("devices").filter((d) => d.identity.deviceId !== identity.deviceId);
    this.write("devices", [...devices, { identity, privateKeyJwk }]);
  }

  async loadDevices(): Promise<readonly DeviceIdentity[]> {
    return this.read<StoredDevice>("devices").map((d) => d.identity);
  }

  async loadPrivateKeyJwk(deviceId: string): Promise<JsonWebKey | null> {
    return this.read<StoredDevice>("devices").find((d) => d.identity.deviceId === deviceId)?.privateKeyJwk ?? null;
  }
}

/** The relationships every run declares about itself. */
export function runRelationships(runId: string): ReceiptRelationship[] {
  return [
    { from: `run:${runId}`, kind: "played-on", to: `engine:${ENGINE_VERSION}` },
    { from: `run:${runId}`, kind: "played-by", to: `player:${PLAYER_VERSION}` },
    { from: `run:${runId}`, kind: "held-in", to: `chamber:${CHAMBER_SLUG}` },
  ];
}

/** One writer at a time, so two receipts can never claim the same place in the chain. */
export class ChamberLedger {
  private tail: Promise<unknown> = Promise.resolve();

  private constructor(private readonly recorder: Recorder) {}

  static async open(store: WitnessStore): Promise<ChamberLedger> {
    return new ChamberLedger(await Recorder.open(store, "Alice Solitaire Chamber"));
  }

  record(input: ChamberReceiptInput, recordedAt = new Date().toISOString()): Promise<LedgerEntry> {
    const relationships = input.relationships ?? [];
    const write = this.tail.then(() =>
      this.recorder.recordObservation({
        subject: `${CHAMBER_SLUG}:${input.event}:${input.subjectId}`,
        note: canonicalJson({ event: input.event, facts: input.facts, relationships }),
        locationAbsence: absent("NEVER_EXISTED", "A card game has no place to fix.", recordedAt),
        tags: [CHAMBER_SLUG, input.event, ...relationships.map((r) => `rel:${r.kind}`)],
        recordedAt,
      }),
    );
    this.tail = write.catch(() => undefined);
    return write;
  }

  entries(): Promise<readonly LedgerEntry[]> {
    return this.recorder.entries();
  }

  verify(): Promise<VerificationReport> {
    return this.recorder.verify();
  }
}
