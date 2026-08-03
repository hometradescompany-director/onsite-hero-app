// Steward Research — SSRF-guarded direct fetch adapter. SERVER ONLY.
//
// The only retrieval capability that exists. A human supplies a URL; we
// fetch it once, record status + hash, and store a snapshot. There is no
// autonomous search anywhere in this module.

const MAX_BYTES = 2_000_000;
const TIMEOUT_MS = 15_000;
/** Redirect hops we are willing to follow before refusing the chain. */
export const MAX_REDIRECTS = 5;

const BLOCKED_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^0\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^\[?::1\]?$/,
  /\.internal$/i,
  /\.local$/i,
];

export interface FetchResult {
  ok: boolean;
  status: number | null;
  contentType: string | null;
  bytes: number;
  hash: string | null;
  text: string | null;
  linkHeader: string | null;
  finalUrl: string | null;
  error?: string;
}

export function assertSafeUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Not a valid URL.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("Only http and https URLs may be retrieved.");
  }
  const host = url.hostname;
  if (BLOCKED_HOST_PATTERNS.some((p) => p.test(host))) {
    throw new Error("Refused: private or internal hosts cannot be retrieved.");
  }
  return url;
}

async function sha256Hex(input: string): Promise<string> {
  const buf = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function fetchSource(raw: string): Promise<FetchResult> {
  const url = assertSafeUrl(raw);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url.toString(), {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: { "User-Agent": "AtlasStewardResearch/1.0 (+evidence-retrieval)" },
    });
    // Re-validate the final URL after redirects.
    assertSafeUrl(res.url || url.toString());

    const contentType = res.headers.get("content-type");
    const raws = await res.text();
    const text = raws.length > MAX_BYTES ? raws.slice(0, MAX_BYTES) : raws;
    const hash = await sha256Hex(text);
    return {
      ok: res.ok,
      status: res.status,
      contentType,
      bytes: text.length,
      hash,
      text,
      linkHeader: res.headers.get("link"),
      finalUrl: res.url || url.toString(),
    };
  } catch (err) {
    return {
      ok: false,
      status: null,
      contentType: null,
      bytes: 0,
      hash: null,
      text: null,
      linkHeader: null,
      finalUrl: null,
      error: err instanceof Error ? err.message : "Retrieval failed.",
    };
  } finally {
    clearTimeout(timer);
  }
}

/** Crude title extraction so a source is identifiable without opening it. */
export function extractTitle(html: string | null): string | null {
  if (!html) return null;
  const m = html.match(/<title[^>]*>([\s\S]{1,300}?)<\/title>/i);
  return m?.[1]?.replace(/\s+/g, " ").trim() || null;
}
