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

/**
 * One redirect hop, recorded for audit. Every hop the adapter observes is
 * recorded exactly once — whether it was followed or refused — so the reason a
 * chain stopped is always attributable to a specific URL.
 */
export interface RedirectHop {
  /** The URL that returned the redirect response. */
  from: string;
  /** Raw Location header, verbatim. */
  location: string | null;
  /** Absolute resolved target, when it could be resolved and admitted. */
  to: string | null;
  status: number;
  outcome: "followed" | "refused";
  /** Refusal reason; null when the hop was followed. */
  reason: string | null;
}

export interface FetchResult {
  ok: boolean;
  status: number | null;
  contentType: string | null;
  bytes: number;
  hash: string | null;
  text: string | null;
  linkHeader: string | null;
  finalUrl: string | null;
  /** Ordered audit trail of every redirect hop observed. */
  hops: RedirectHop[];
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

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

/**
 * Resolve one redirect hop into an absolute, admissible URL.
 *
 * Every hop is treated as a fresh retrieval target: it must satisfy the same
 * SSRF rules as the origin URL, and a secure origin may never be downgraded to
 * plaintext mid-chain (that would silently weaken the provenance of evidence).
 */
export function resolveRedirectTarget(from: URL, location: string | null): URL {
  if (!location || !location.trim()) {
    throw new Error("Refused: redirect response carried no Location header.");
  }
  let next: URL;
  try {
    next = new URL(location, from);
  } catch {
    throw new Error("Refused: redirect Location is not a valid URL.");
  }
  // assertSafeUrl enforces scheme and private-host rules on the hop itself.
  assertSafeUrl(next.toString());
  if (from.protocol === "https:" && next.protocol === "http:") {
    throw new Error("Refused: redirect downgrades https to http.");
  }
  return next;
}

export async function fetchSource(raw: string): Promise<FetchResult> {
  const hops: RedirectHop[] = [];
  const origin = assertSafeUrl(raw);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    let current = origin;
    const seen = new Set<string>([current.toString()]);
    let res: Response | null = null;

    // Redirects are followed manually so each hop can be re-validated before
    // any request is issued to it. Each hop is recorded either way.
    for (let hop = 0; ; hop++) {
      res = await fetch(current.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: { "User-Agent": "AtlasStewardResearch/1.0 (+evidence-retrieval)" },
      });
      if (!REDIRECT_STATUSES.has(res.status)) break;

      const from = current.toString();
      const location = res.headers.get("location");
      const status = res.status;
      const refuse = (reason: string, to: string | null = null): never => {
        hops.push({ from, location, to, status, outcome: "refused", reason });
        throw new Error(reason);
      };

      if (hop >= MAX_REDIRECTS) {
        refuse(`Refused: more than ${MAX_REDIRECTS} redirects.`);
      }
      let next: URL;
      try {
        next = resolveRedirectTarget(current, location);
      } catch (err) {
        return refuse(err instanceof Error ? err.message : "Refused: redirect rejected.");
      }
      const key = next.toString();
      if (seen.has(key)) refuse("Refused: redirect loop detected.", key);
      hops.push({ from, location, to: key, status, outcome: "followed", reason: null });
      seen.add(key);
      current = next;
    }

    // Re-validate whatever the runtime reports as the final URL.
    const finalUrl = res.url || current.toString();
    assertSafeUrl(finalUrl);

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
      finalUrl,
      hops,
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
      hops,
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
