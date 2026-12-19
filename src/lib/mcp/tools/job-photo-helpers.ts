import type { SupabaseClient } from "@supabase/supabase-js";

/** Private bucket holding job photos; reads are gated by `jp_read_scoped`. */
export const JOB_PHOTO_BUCKET = "job-photos";

/**
 * Signed URLs for storage paths. Storage RLS still applies, so a path the
 * caller may not read simply comes back missing rather than signed.
 */
/** Short-lived bearer links: revoked access stops working within minutes. */
export const MAX_SIGNED_URL_SECONDS = 120;

export async function signedUrlsFor(
  supabase: SupabaseClient,
  paths: string[],
  ttlSeconds: number,
): Promise<Record<string, string>> {
  const unique = [...new Set(paths)].filter(Boolean);
  if (unique.length === 0) return {};
  const { data, error } = await supabase.storage
    .from(JOB_PHOTO_BUCKET)
    .createSignedUrls(unique, Math.min(Math.max(ttlSeconds, 30), MAX_SIGNED_URL_SECONDS));
  if (error || !data) return {};
  const map: Record<string, string> = {};
  for (const entry of data) {
    if (entry.signedUrl && entry.path) map[entry.path] = entry.signedUrl;
  }
  return map;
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
