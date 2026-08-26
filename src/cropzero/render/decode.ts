/**
 * CropZero Render — browser decoding boundary.
 *
 * Never trusts MIME alone: the decoded bitmap's own dimensions are authoritative
 * and pathological dimensions are refused before any allocation.
 */

import { CropZeroError } from "../protocol/errors";
import { SUPPORTED_MIME_TYPES } from "../protocol/validate";
import type { SourceDescriptor, SourceMimeType } from "../protocol/types";
import { PROTOCOL_VERSION } from "../protocol/version";
import { stableDigest } from "../protocol/hash";

export interface DecodedSource {
  readonly descriptor: SourceDescriptor;
  readonly image: unknown;
}

const MAGIC: ReadonlyArray<{ mime: SourceMimeType; test: (b: Uint8Array) => boolean }> = [
  { mime: "image/jpeg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    mime: "image/png",
    test: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  },
  {
    mime: "image/webp",
    test: (b) =>
      b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50,
  },
];

/** Sniff the real container. Returns null when unrecognised. */
export function sniffMimeType(bytes: Uint8Array): SourceMimeType | null {
  for (const entry of MAGIC) {
    if (bytes.length >= 12 && entry.test(bytes)) return entry.mime;
  }
  return null;
}

export function describeFile(params: {
  readonly sourceId: string;
  readonly width: number;
  readonly height: number;
  readonly mimeType: SourceMimeType;
  readonly byteSize?: number;
}): SourceDescriptor {
  return {
    protocolVersion: PROTOCOL_VERSION,
    sourceId: params.sourceId,
    width: params.width,
    height: params.height,
    mimeType: params.mimeType,
    ...(params.byteSize !== undefined ? { byteSize: params.byteSize } : {}),
  };
}

export async function decodeImageSource(
  file: Blob & { readonly name?: string },
  options?: { readonly maxPixels?: number },
): Promise<DecodedSource> {
  const maxPixels = options?.maxPixels ?? 80_000_000;
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const sniffed = sniffMimeType(head);
  if (!sniffed) {
    throw new CropZeroError("UNSUPPORTED_IMAGE", "unrecognised image container", [
      { field: "magic", message: "no supported signature (JPEG/PNG/WebP)" },
    ]);
  }
  if (!SUPPORTED_MIME_TYPES.includes(sniffed)) {
    throw new CropZeroError("UNSUPPORTED_IMAGE", `unsupported format: ${sniffed}`);
  }

  const creator = (globalThis as unknown as {
    createImageBitmap?: (b: Blob, o?: unknown) => Promise<{ width: number; height: number }>;
  }).createImageBitmap;
  if (typeof creator !== "function") {
    throw new CropZeroError("DECODE_FAILURE", "runtime has no image decoder");
  }

  let bitmap: { width: number; height: number };
  try {
    // Honour EXIF orientation where the runtime supports it.
    bitmap = await creator(file, { imageOrientation: "from-image" });
  } catch {
    try {
      bitmap = await creator(file);
    } catch (error) {
      throw new CropZeroError("DECODE_FAILURE", `decode failed: ${(error as Error).message}`);
    }
  }

  if (bitmap.width * bitmap.height > maxPixels) {
    throw new CropZeroError("MEMORY_LIMIT", "decoded image exceeds the pixel ceiling", [
      { field: "pixels", message: `${bitmap.width * bitmap.height} > ${maxPixels}` },
    ]);
  }

  const sourceId = `czs_${stableDigest({ size: file.size, mime: sniffed, w: bitmap.width, h: bitmap.height, name: file.name ?? "" })}`;
  return {
    descriptor: describeFile({
      sourceId,
      width: bitmap.width,
      height: bitmap.height,
      mimeType: sniffed,
      byteSize: file.size,
    }),
    image: bitmap,
  };
}
