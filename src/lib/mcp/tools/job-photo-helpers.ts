import type { SupabaseClient } from "@supabase/supabase-js";

/** Private bucket holding job photos; reads are gated by `jp_read_scoped`. */
export const JOB_PHOTO_BUCKET = "job-photos";

/** Largest photo the tools accept or return; matches the upload limit. */
export const MAX_JOB_PHOTO_BYTES = 10 * 1024 * 1024;

const MIME_BY_EXTENSION: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
};

export function mimeForStoragePath(path: string): string | null {
  const extension = path.slice(path.lastIndexOf(".") + 1).toLowerCase();
  return MIME_BY_EXTENSION[extension] ?? null;
}

/** Encode bytes as base64 without building one argument list per byte. */
export function encodeBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

export type JobPhotoBytes =
  | { ok: true; base64: string; mimeType: string; byteSize: number }
  | { ok: false; message: string };

/**
 * Read one photo with the caller's own access. Nothing that outlives this
 * request is issued: no link is created, so access ends the moment the
 * caller's access to the job does.
 */
export async function downloadJobPhoto(
  supabase: SupabaseClient,
  storagePath: string,
): Promise<JobPhotoBytes> {
  const mimeType = mimeForStoragePath(storagePath);
  if (!mimeType) return { ok: false, message: "This photo is not a supported image type." };
  const { data, error } = await supabase.storage.from(JOB_PHOTO_BUCKET).download(storagePath);
  if (error || !data) return { ok: false, message: "Photo not found, or you do not have access to it." };
  if (data.size > MAX_JOB_PHOTO_BYTES) return { ok: false, message: "This photo is too large to return." };
  const bytes = new Uint8Array(await data.arrayBuffer());
  return { ok: true, base64: encodeBase64(bytes), mimeType, byteSize: bytes.byteLength };
}

/** Decode base64 (with or without a data: prefix) into bytes. */
export function decodeBase64(input: string): Uint8Array {
  const cleaned = input.includes(",") && input.trimStart().startsWith("data:")
    ? input.slice(input.indexOf(",") + 1)
    : input;
  const binary = atob(cleaned.replace(/\s+/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

const EXTENSION_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
};

export function extensionForMime(mime: string): string | null {
  return EXTENSION_BY_MIME[mime.toLowerCase()] ?? null;
}

function startsWith(bytes: Uint8Array, signature: readonly number[], offset = 0): boolean {
  return signature.every((value, i) => bytes[offset + i] === value);
}

const HEIC_BRANDS = new Set(["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1"]);

/** True only when the file's own leading bytes are the image type it claims. */
export function bytesMatchImageMime(bytes: Uint8Array, mime: string): boolean {
  switch (mime.toLowerCase()) {
    case "image/jpeg":
    case "image/jpg":
      return startsWith(bytes, [0xff, 0xd8, 0xff]);
    case "image/png":
      return startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "image/webp":
      return startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8);
    case "image/heic":
      return (
        startsWith(bytes, [0x66, 0x74, 0x79, 0x70], 4) &&
        HEIC_BRANDS.has(String.fromCharCode(...bytes.slice(8, 12)))
      );
    default:
      return false;
  }
}
