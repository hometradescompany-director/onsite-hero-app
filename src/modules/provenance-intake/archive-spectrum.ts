// Archive Spectrum v1 — reversible representation of an already-custodied artifact.
// Owns packing and restore; does not own source custody, keys, retention or Witness persistence.
// RFC 8493: payload fixity; PREMIS: preserve event/agent/object provenance.
import { digestBytes, digestStructure, isDigest } from "../../witness/protocol/hash";
import { evaluateProposedWork, INCUBATION_STATE, type IncubationState } from "../incubation";

const CHUNK_BYTES = 64 * 1024;
const MAX_BYTES = 64 * 1024 * 1024;

export interface ArchiveChunk {
  digest: string;
  size: number;
  encoding: "raw" | "gzip";
  storedDigest: string;
  storedSize: number;
}

export interface ArchiveManifest {
  kind: "AtlasArchiveSpectrum/v1";
  sourceRef: string;
  custodyReceiptRef: string;
  sourceDigest: string;
  sourceBytes: number;
  chunks: ArchiveChunk[];
}

export interface PackedArchive {
  state: "packed";
  manifest: ArchiveManifest;
  manifestDigest: string;
  // In-memory representation only; caller must use authorised encrypted storage.
  payloads: Map<string, Uint8Array>;
}

async function transform(
  input: Uint8Array,
  mode: "compress" | "decompress",
  limit: number,
): Promise<Uint8Array> {
  const stream = new Blob([new Uint8Array(input)]).stream();
  const reader =
    mode === "compress"
      ? stream.pipeThrough(new CompressionStream("gzip")).getReader()
      : stream.pipeThrough(new DecompressionStream("gzip")).getReader();
  const parts: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) {
        await reader.cancel();
        throw new Error("archive output exceeds declared bound");
      }
      parts.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.byteLength;
  }
  return out;
}

/** Lossless chunk packing; identical chunks share their payload, not source identity. */
export async function packArchive(
  bytes: Uint8Array,
  source: { sourceRef: string; custodyReceiptRef: string; sourceDigest: string },
): Promise<PackedArchive> {
  if (!source.sourceRef.trim() || !source.custodyReceiptRef.trim()) {
    throw new Error("archive requires custody ancestry");
  }
  if (bytes.byteLength > MAX_BYTES) throw new Error("archive input exceeds v1 bound");
  const snapshot = new Uint8Array(bytes);
  const sourceDigest = await digestBytes(snapshot);
  if (sourceDigest !== source.sourceDigest) throw new Error("custody digest mismatch");
  const payloads = new Map<string, Uint8Array>();
  const seen = new Map<string, ArchiveChunk>();
  const chunks: ArchiveChunk[] = [];
  for (let offset = 0; offset < snapshot.length; offset += CHUNK_BYTES) {
    const raw = snapshot.slice(offset, offset + CHUNK_BYTES);
    const digest = await digestBytes(raw);
    let entry = seen.get(digest);
    if (!entry) {
      const gzip = await transform(raw, "compress", CHUNK_BYTES + 1024);
      const compressed = gzip.length < raw.length;
      const stored = compressed ? gzip : raw;
      const storedDigest = await digestBytes(stored);
      entry = {
        digest,
        size: raw.length,
        encoding: compressed ? "gzip" : "raw",
        storedDigest,
        storedSize: stored.length,
      };
      seen.set(digest, entry);
      payloads.set(storedDigest, stored);
    }
    chunks.push({ ...entry });
  }
  const manifest: ArchiveManifest = {
    kind: "AtlasArchiveSpectrum/v1",
    sourceRef: source.sourceRef,
    custodyReceiptRef: source.custodyReceiptRef,
    sourceDigest,
    sourceBytes: snapshot.length,
    chunks,
  };
  return { state: "packed", manifest, manifestDigest: await digestStructure(manifest), payloads };
}

/** Restore against a manifest digest pinned by the caller's trusted receipt. */
export async function restoreArchive(
  manifest: ArchiveManifest,
  expectedManifestDigest: string,
  readPayload: (digest: string) => Promise<Uint8Array | undefined>,
): Promise<Uint8Array> {
  // Copy before awaiting an external reader; the pinned manifest cannot drift mid-restore.
  manifest = structuredClone(manifest);
  if (
    manifest.kind !== "AtlasArchiveSpectrum/v1" ||
    !isDigest(expectedManifestDigest) ||
    manifest.sourceBytes > MAX_BYTES ||
    !Number.isSafeInteger(manifest.sourceBytes) ||
    manifest.sourceBytes < 0 ||
    !isDigest(manifest.sourceDigest) ||
    !manifest.sourceRef.trim() ||
    !manifest.custodyReceiptRef.trim() ||
    manifest.chunks.length !== Math.ceil(manifest.sourceBytes / CHUNK_BYTES) ||
    (await digestStructure(manifest)) !== expectedManifestDigest
  ) {
    throw new Error("invalid archive manifest");
  }
  const out = new Uint8Array(manifest.sourceBytes);
  let offset = 0;
  for (const chunk of manifest.chunks) {
    const size = Math.min(CHUNK_BYTES, out.length - offset);
    if (
      chunk.size !== size ||
      !isDigest(chunk.digest) ||
      !isDigest(chunk.storedDigest) ||
      !Number.isSafeInteger(chunk.storedSize) ||
      chunk.storedSize <= 0 ||
      chunk.storedSize > size ||
      (chunk.encoding !== "raw" && chunk.encoding !== "gzip")
    ) {
      throw new Error("invalid archive chunk");
    }
    const value = await readPayload(chunk.storedDigest);
    if (!value || value.length !== chunk.storedSize) throw new Error("missing archive payload");
    const stored = new Uint8Array(value);
    if ((await digestBytes(stored)) !== chunk.storedDigest)
      throw new Error("payload fixity failed");
    const raw = chunk.encoding === "gzip" ? await transform(stored, "decompress", size) : stored;
    if (raw.length !== size || (await digestBytes(raw)) !== chunk.digest) {
      throw new Error("restored chunk fixity failed");
    }
    out.set(raw, offset);
    offset += size;
  }
  if ((await digestBytes(out)) !== manifest.sourceDigest) throw new Error("source fixity failed");
  return out;
}

/** A restore observation, not an automatic retention decision or persisted Witness event. */
export async function observeArchiveRestore(
  manifest: ArchiveManifest,
  expectedManifestDigest: string,
  readPayload: (digest: string) => Promise<Uint8Array | undefined>,
  incubationState: IncubationState = INCUBATION_STATE,
) {
  manifest = structuredClone(manifest);
  const base = {
    kind: "AtlasArchiveRestoreObservation/v1" as const,
    sourceRef: manifest.sourceRef,
    custodyReceiptRef: manifest.custodyReceiptRef,
    manifestDigest: expectedManifestDigest,
    sourceDigest: manifest.sourceDigest,
    witnessPersistence: "not_confirmed" as const,
  };
  try {
    const bytes = await restoreArchive(manifest, expectedManifestDigest, readPayload);
    const unique = new Map(manifest.chunks.map((chunk) => [chunk.storedDigest, chunk.storedSize]));
    const storedPayloadBytes = [...unique.values()].reduce((sum, size) => sum + size, 0);
    return {
      ...base,
      state: "restorable" as const,
      incubation: evaluateProposedWork({ kind: "observe" }, incubationState),
      discovery: evaluateProposedWork({ kind: "discover_invariant" }, incubationState),
      restoredBytes: bytes.length,
      storedPayloadBytes,
      // Payload savings exclude manifest, storage overhead, replication and encryption.
      payloadBytesSaved: bytes.length - storedPayloadBytes,
      deletionAuthorized: false as const,
    };
  } catch {
    return {
      ...base,
      state: "restore_failed" as const,
      incubation: evaluateProposedWork({ kind: "challenge" }, incubationState),
      deletionAuthorized: false as const,
    };
  }
}
