// Diamond — scope resolution. Pure. Exclusions always beat inclusions.

import type { TargetScope } from "../types";

function normaliseHost(host: string): string {
  return host.trim().toLowerCase().replace(/\.$/, "");
}

/** Exact host match, or a single-label wildcard such as "*.example.com". */
export function hostMatches(pattern: string, host: string): boolean {
  const p = normaliseHost(pattern);
  const h = normaliseHost(host);
  if (!p || !h) return false;
  if (p === h) return true;
  if (p.startsWith("*.")) {
    const suffix = p.slice(1); // ".example.com"
    return h.endsWith(suffix) && h.slice(0, -suffix.length).split(".").length === 1;
  }
  return false;
}

/**
 * Return the explicit port from a URL string, or null if the URL uses the
 * default port for its protocol (80 for http, 443 for https).
 */
function explicitPort(url: URL): string | null {
  if (url.port !== "") return url.port;
  return null; // default port; no constraint needed
}

/**
 * Normalise a raw URL string into a URL object, rejecting unsafe or
 * ambiguous forms that the WHATWG parser silently accepts.
 *
 * Rejected: fragments, non-http(s) schemes, inline credentials, IPv6 zone-id
 * suffixes (which could bypass host matching), and URLs that parse differently
 * after round-tripping through the serialiser.
 */
export function parseAndNormalise(rawUrl: string): { url: URL; reason?: never } | { url?: never; reason: string } {
  if (rawUrl.includes("#")) {
    return { reason: "Fragment identifiers are stripped by the WHATWG parser silently; refused to prevent URL confusion." };
  }

  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return { reason: `'${rawUrl}' is not an absolute URL, so scope cannot be established.` };
  }

  // Reject if the serialised form differs from the canonical representation —
  // this catches percent-encoding tricks, back-slash confusion and similar.
  const reserialised = url.href;
  const reparsed = (() => {
    try {
      return new URL(reserialised).href;
    } catch {
      return null;
    }
  })();
  if (reparsed !== reserialised) {
    return { reason: "URL did not survive normalisation round-trip; refused to prevent host-confusion." };
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return { reason: `Protocol '${url.protocol}' is not testable by Diamond.` };
  }
  if (url.username || url.password) {
    return { reason: "URLs carrying inline credentials are refused." };
  }

  return { url };
}

function pathAllowed(scope: TargetScope, pathname: string): { ok: boolean; reason?: string } {
  const p = pathname || "/";
  for (const ex of scope.excludePaths) {
    if (ex && p.startsWith(ex)) return { ok: false, reason: `Path '${p}' is explicitly excluded by '${ex}'.` };
  }
  const includes = scope.includePaths.length > 0 ? scope.includePaths : ["/"];
  const hit = includes.some((inc) => p.startsWith(inc));
  return hit ? { ok: true } : { ok: false, reason: `Path '${p}' is outside the declared scope.` };
}

export interface ScopeVerdict {
  inScope: boolean;
  reason: string;
}

/**
 * Is this absolute URL inside the declared scope? A refusal is deliberately
 * verbose: the reason is stored as the security event's explanation.
 *
 * Port identity: scope entries carry only a hostname. A URL that uses the
 * default port for its scheme (80/443) passes the port check. A URL with a
 * non-default explicit port is refused — it identifies a different service
 * and requires its own scope entry.
 */
export function urlInScope(scope: TargetScope, rawUrl: string): ScopeVerdict {
  const parsed = parseAndNormalise(rawUrl);
  if (parsed.reason) return { inScope: false, reason: parsed.reason };
  const url = parsed.url;

  const port = explicitPort(url);
  if (port !== null) {
    return {
      inScope: false,
      reason: `URL carries an explicit non-default port (${port}). Non-default ports identify distinct services and require their own scope registration.`,
    };
  }

  const host = url.hostname;
  for (const ex of scope.excludeHosts) {
    if (hostMatches(ex, host)) {
      return { inScope: false, reason: `Host '${host}' is explicitly excluded by '${ex}'.` };
    }
  }
  if (!scope.includeHosts.some((inc) => hostMatches(inc, host))) {
    return { inScope: false, reason: `Host '${host}' is not on the authorised-target allowlist.` };
  }
  const p = pathAllowed(scope, url.pathname);
  if (!p.ok) return { inScope: false, reason: p.reason! };
  return { inScope: true, reason: `Host '${host}' and path '${url.pathname}' are inside the declared scope.` };
}

/**
 * Return true when two absolute URLs share the same origin (scheme + host +
 * port), using the WHATWG definition. Used to detect cross-origin redirects.
 */
export function sameOrigin(a: string, b: string): boolean {
  try {
    const ua = new URL(a);
    const ub = new URL(b);
    return ua.origin === ub.origin;
  } catch {
    return false;
  }
}

/**
 * Broad set of public-suffix labels and two-part equivalents that a wildcard
 * should never be able to match across.
 */
const PUBLIC_SUFFIX_RE =
  /^(com|net|org|io|au|dev|app|gov|edu|mil|int|biz|info|name|museum|coop|jobs|mobi|tel|cat|travel|co\.uk|com\.au|co\.nz|co\.za|com\.br|com\.ar|com\.mx|org\.uk|net\.au|org\.au|gov\.au|gov\.uk|ac\.uk|me\.uk|ltd\.uk|plc\.uk)$/;

/** A scope that could match anything is refused at declaration time. */
export function scopeIsOverBroad(scope: TargetScope): string | null {
  for (const h of scope.includeHosts) {
    const p = normaliseHost(h);
    if (!p) return "An empty host pattern would match nothing usefully and everything dangerously.";
    if (p === "*" || p === "*.*") return `Host pattern '${h}' is unbounded.`;
    if (p.startsWith("*.") && p.split(".").length < 3) {
      return `Host pattern '${h}' spans a whole public suffix.`;
    }
    const bare = p.replace(/^\*\./, "");
    if (PUBLIC_SUFFIX_RE.test(bare)) {
      return `Host pattern '${h}' spans a whole public suffix.`;
    }
    // Reject patterns that have a wildcard label deeper than the first —
    // e.g. "sub.*.example.com" cannot be matched by hostMatches but should
    // not be registered either, as the intent is ambiguous.
    if (p.includes("*") && !p.startsWith("*.")) {
      return `Host pattern '${h}' contains an interior wildcard which is not supported.`;
    }
  }
  if (scope.includeHosts.length === 0) return "A target with no in-scope host cannot be tested.";
  return null;
}
