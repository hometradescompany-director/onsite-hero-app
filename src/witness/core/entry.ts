/**
 * Witness Core — entry construction.
 *
 * The entry hash is computed over the canonical payload with `entryHash` and
 * `signature` removed, so hashing is reproducible and signing cannot alter what
 * was hashed.
 */

import { absent, present, type Known } from "../protocol/absence";
import { WitnessError } from "../protocol/errors";
import { digestStructure } from "../protocol/hash";
import type {
  AbsenceDeclarationEntry,
  DerivativeArtifact,
  DerivativeEntry,
  EntrySignature,
  LedgerEntry,
  ObservationBody,
  ObservationEntry,
} from "../protocol/types";
import { PROTOCOL_VERSION, RECORDER_VERSION } from "../protocol/version";
import { signEntryHash } from "./identity";
import { mintEntryId } from "./entry-identity";

export type UnsealedEntry =
  | { readonly type: "OBSERVATION"; readonly observation: ObservationBody }
  | { readonly type: "DERIVATIVE"; readonly derivative: DerivativeArtifact }
  | {
      readonly type: "ABSENCE_DECLARATION";
      readonly targetKind: AbsenceDeclarationEntry["targetKind"];
      readonly targetId: string;
      readonly absence: AbsenceDeclarationEntry["absence"];
    };

export interface SealContext {
  readonly sequence: number;
  readonly previousEntryHash: string | null;
  readonly deviceId: string;
  readonly recordedAt: string;
  /** Absent when the device holds no usable key; the entry then records why. */
  readonly privateKey?: CryptoKey;
  readonly entryId?: string;
}

/** Everything the hash covers. Never includes the hash or the signature itself. */
export function hashablepayload(entry: LedgerEntry): Record<string, unknown> {
  const { entryHash: _hash, signature: _signature, ...rest } = entry as Record<string, unknown> & LedgerEntry;
  return rest;
}

export async function computeEntryHash(entry: LedgerEntry): Promise<string> {
  return digestStructure(hashableputSafe(entry));
}

function hashableputSafe(entry: LedgerEntry): Record<string, unknown> {
  return hashablePayloadOf(entry);
}

function hashablePayloadOf(entry: LedgerEntry): Record<string, unknown> {
  return hashablePayload(entry);
}

function hashablePayload(entry: LedgerEntry): Record<string, unknown> {
  return hashableFields(entry);
}

function hashableFields(entry: LedgerEntry): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...(entry as unknown as Record<string, unknown>) };
  delete copy.entryHash;
  delete copy.signature;
  return copy;
}

/** Build, hash and sign an entry in one step. */
export async function sealEntry(body: UnsealedEntry, context: SealContext): Promise<LedgerEntry> {
  if (context.sequence < 0 || !Number.isInteger(context.sequence))
    throw new WitnessError("INVALID_ENTRY", "Sequence must be a non-negative integer.");
  if (context.sequence === 0 && context.previousEntryHash !== null)
    throw new WitnessError("CHAIN_BROKEN", "The genesis entry must not name a predecessor.");
  if (context.sequence > 0 && !context.previousEntryHash)
    throw new WitnessError("CHAIN_BROKEN", "A non-genesis entry must name its predecessor hash.");

  const base = {
    protocolVersion: PROTOCOL_VERSION,
    entryId: context.entryId ?? mintEntryId(context.recordedAt),
    sequence: context.sequence,
    previousEntryHash: context.previousEntryHash,
    recordedAt: context.recordedAt,
    recorderVersion: RECORDER_VERSION,
    deviceId: context.deviceId,
  } as const;

  const draft = { ...base, ...body, entryHash: "", signature: present({} as EntrySignature) } as unknown as LedgerEntry;
  const entryHash = await digestStructure(hashableFields(draft));

  let signature: Known<EntrySignature>;
  if (context.privateKey) {
    signature = present(await signEntryHash(entryHash, context.deviceId, context.privateKey));
  } else {
    signature = absent(
      "NEVER_EXISTED",
      "No device signing key was available when this entry was recorded; the entry is chain-linked but not device-attributed.",
      context.recordedAt,
      context.deviceId,
    );
  }

  return { ...base, ...body, entryHash, signature } as LedgerEntry;
}

export function isObservation(entry: LedgerEntry): entry is ObservationEntry {
  return entry.type === "OBSERVATION";
}
export function isDerivative(entry: LedgerEntry): entry is DerivativeEntry {
  return entry.type === "DERIVATIVE";
}
export function isAbsenceDeclaration(entry: LedgerEntry): entry is AbsenceDeclarationEntry {
  return entry.type === "ABSENCE_DECLARATION";
}
