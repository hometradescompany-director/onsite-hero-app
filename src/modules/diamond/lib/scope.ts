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
 */
export function urlInScope(scope: TargetScope, rawUrl: string): ScopeVerdict {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return { inScope: false, reason: `'${rawUrl}' is not an absolute URL, so scope cannot be established.` };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return { inScope: false, reason: `Protocol '${url.protocol}' is not testable by Diamond.` };
  }
  if (url.username || url.password) {
    return { inScope: false, reason: "URLs carrying inline credentials are refused." };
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

/** A scope that could match anything is refused at declaration time. */
export function scopeIsOverBroad(scope: TargetScope): string | null {
  for (const h of scope.includeHosts) {
    const p = normaliseHost(h);
    if (!p) return "An empty host pattern would match nothing usefully and everything dangerously.";
    if (p === "*" || p === "*.*") return `Host pattern '${h}' is unbounded.`;
    if (p.startsWith("*.") && p.split(".").length < 3) {
      return `Host pattern '${h}' spans a whole public suffix.`;
    }
    if (/^(\*\.)?(com|net|org|io|au|dev|app|co\.uk|com\.au)$/.test(p.replace(/^\*\./, ""))) {
      return `Host pattern '${h}' spans a whole public suffix.`;
    }
  }
  if (scope.includeHosts.length === 0) return "A target with no in-scope host cannot be tested.";
  return null;
}
