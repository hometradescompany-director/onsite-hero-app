// Diamond — the safe probe catalogue.
//
// Every probe here is a single read of a publicly served response. None of
// them writes, authenticates, brute-forces, floods, or persists anything.
// A probe that cannot be expressed that way does not belong in this file.

import type { ProbeDefinition, ProbeId } from "../types";

export const PROBES: readonly ProbeDefinition[] = [
  {
    id: "https.enforced",
    title: "HTTPS is enforced",
    tier: "passive_observation",
    method: "One GET over http:// to observe whether the response redirects to https://.",
    requestCost: 1,
    path: "/",
    expectedEvidence: "A 301/302 Location header pointing at an https:// origin.",
    absenceSemantics: "No redirect observed; either the origin is https-only (pass) or plain-HTTP is accepted (fail).",
    remediation: "Redirect all plain-HTTP requests to HTTPS with a 301.",
    severityIfFailed: "high",
    reversible: true,
  },
  {
    id: "headers.hsts",
    title: "Strict-Transport-Security present",
    tier: "passive_observation",
    method: "Read the response headers of one GET of the site root.",
    requestCost: 1,
    path: "/",
    expectedEvidence: "A Strict-Transport-Security header with max-age ≥ 15552000 (six months).",
    absenceSemantics: "Header absent; the browser will not enforce HTTPS on subsequent visits.",
    remediation: "Send Strict-Transport-Security with a max-age of at least 6 months.",
    severityIfFailed: "medium",
    reversible: true,
  },
  {
    id: "headers.csp",
    title: "Content-Security-Policy present",
    tier: "passive_observation",
    method: "Read the response headers of one GET of the site root.",
    requestCost: 1,
    path: "/",
    expectedEvidence: "A Content-Security-Policy or Content-Security-Policy-Report-Only header.",
    absenceSemantics: "Neither header present; no script injection constraint is enforced.",
    remediation: "Send a Content-Security-Policy, even a report-only baseline, to constrain injected script.",
    severityIfFailed: "medium",
    reversible: true,
  },
  {
    id: "headers.frame_options",
    title: "Clickjacking protection present",
    tier: "passive_observation",
    method: "Read X-Frame-Options / CSP frame-ancestors from one GET of the site root.",
    requestCost: 1,
    path: "/",
    expectedEvidence: "X-Frame-Options: DENY/SAMEORIGIN or a CSP frame-ancestors directive.",
    absenceSemantics: "Neither protection present; the page can be framed by any origin.",
    remediation: "Send X-Frame-Options: DENY or a CSP frame-ancestors directive.",
    severityIfFailed: "low",
    reversible: true,
  },
  {
    id: "headers.content_type_options",
    title: "MIME sniffing disabled",
    tier: "passive_observation",
    method: "Read X-Content-Type-Options from one GET of the site root.",
    requestCost: 1,
    path: "/",
    expectedEvidence: "X-Content-Type-Options: nosniff.",
    absenceSemantics: "Header absent; the browser may sniff content types and execute unexpected content.",
    remediation: "Send X-Content-Type-Options: nosniff.",
    severityIfFailed: "low",
    reversible: true,
  },
  {
    id: "headers.referrer_policy",
    title: "Referrer-Policy present",
    tier: "passive_observation",
    method: "Read Referrer-Policy from one GET of the site root.",
    requestCost: 1,
    path: "/",
    expectedEvidence: "A Referrer-Policy header with any value.",
    absenceSemantics: "Header absent; the browser applies its default referrer policy, which may leak path information.",
    remediation: "Send Referrer-Policy: strict-origin-when-cross-origin.",
    severityIfFailed: "info",
    reversible: true,
  },
  {
    id: "headers.permissions_policy",
    title: "Permissions-Policy present",
    tier: "passive_observation",
    method: "Read Permissions-Policy from one GET of the site root.",
    requestCost: 1,
    path: "/",
    expectedEvidence: "A Permissions-Policy header disabling at least the highest-risk device APIs.",
    absenceSemantics: "Header absent; the browser uses its default permissions grant for all APIs.",
    remediation: "Send a Permissions-Policy that disables the device APIs the app does not use.",
    severityIfFailed: "info",
    reversible: true,
  },
  {
    id: "headers.server_disclosure",
    title: "No unnecessary stack disclosure",
    tier: "passive_observation",
    method: "Read Server / X-Powered-By from one GET of the site root.",
    requestCost: 1,
    path: "/",
    expectedEvidence: "No X-Powered-By header; Server header present but without version detail.",
    absenceSemantics: "Both headers absent — a pass, since nothing is disclosed.",
    remediation: "Remove X-Powered-By and version detail from the Server header.",
    severityIfFailed: "info",
    reversible: true,
  },
  {
    id: "cookies.flags",
    title: "Cookies carry Secure and HttpOnly",
    tier: "passive_observation",
    method: "Inspect Set-Cookie attributes on one GET of the site root. Cookie values are never recorded.",
    requestCost: 1,
    path: "/",
    expectedEvidence: "Every Set-Cookie attribute includes Secure, HttpOnly and SameSite. Cookie values are not read.",
    absenceSemantics: "No Set-Cookie header on the root response — a pass for this probe.",
    remediation: "Set Secure, HttpOnly and SameSite on every server-issued cookie.",
    severityIfFailed: "medium",
    reversible: true,
  },
  {
    id: "cors.wildcard",
    title: "No wildcard CORS on the public API",
    tier: "passive_observation",
    method: "Read Access-Control-Allow-Origin from one GET of a public API path.",
    requestCost: 1,
    path: "/api/public/v1/health",
    expectedEvidence: "An explicit origin or no CORS header; not Access-Control-Allow-Origin: *.",
    absenceSemantics: "No CORS header present — a pass, since no cross-origin access is granted.",
    remediation: "Replace Access-Control-Allow-Origin: * with an explicit origin allowlist where credentials are involved.",
    severityIfFailed: "low",
    reversible: true,
  },
  {
    id: "robots.present",
    title: "robots.txt is served",
    tier: "passive_observation",
    method: "One GET of /robots.txt.",
    requestCost: 1,
    path: "/robots.txt",
    expectedEvidence: "HTTP 200 with any content-type.",
    absenceSemantics: "A non-200 status means no explicit crawler directive exists.",
    remediation: "Serve robots.txt so crawler expectations are explicit.",
    severityIfFailed: "info",
    reversible: true,
  },
  {
    id: "secrets.dotenv_exposed",
    title: "No .env served to the public",
    tier: "passive_observation",
    method: "One GET of /.env, recording only the status code and content length. The body is never read or stored.",
    requestCost: 1,
    path: "/.env",
    expectedEvidence: "A non-200 status (404 preferred); or 200 with an HTML content-type (SPA fallback, not a dotfile).",
    absenceSemantics: "A non-200 response means the file is not publicly served — a pass.",
    remediation: "Ensure the deployment never serves dotfiles; return 404 for /.env.",
    severityIfFailed: "critical",
    reversible: true,
  },
  {
    id: "secrets.git_config_exposed",
    title: "No .git directory served",
    tier: "passive_observation",
    method: "One GET of /.git/config, recording only the status code. The body is never read or stored.",
    requestCost: 1,
    path: "/.git/config",
    expectedEvidence: "A non-200 status (404 preferred); or 200 with HTML content-type (SPA fallback).",
    absenceSemantics: "A non-200 response means the Git directory is not publicly served — a pass.",
    remediation: "Block /.git/* at the edge; it must return 404.",
    severityIfFailed: "critical",
    reversible: true,
  },
  {
    id: "sourcemap.exposed",
    title: "No production source maps served",
    tier: "passive_observation",
    method: "One GET of a conventional source-map path, recording status only.",
    requestCost: 1,
    path: "/assets/index.js.map",
    expectedEvidence: "A non-200 status or 200 with HTML content-type (SPA fallback).",
    absenceSemantics: "A non-200 response means no source map is served at this conventional path.",
    remediation: "Disable source-map emission for production builds, or block .map at the edge.",
    severityIfFailed: "low",
    reversible: true,
  },
  {
    id: "public_api.unauthenticated_surface",
    title: "Public API refuses unauthenticated reads of private data",
    tier: "passive_observation",
    method: "One unauthenticated GET of a public API path; a 2xx that returns records is a finding, a 401/403/404 is a pass.",
    requestCost: 1,
    path: "/api/public/v1/health",
    expectedEvidence: "HTTP 401, 403, or 404; or a 2xx with a small payload that is consistent with a health check.",
    absenceSemantics: "A network error or unexpected status is recorded as inconclusive.",
    remediation: "Require a verified caller for every public route that can reach stored records.",
    severityIfFailed: "high",
    reversible: true,
  },
];

export const PROBE_BY_ID: ReadonlyMap<ProbeId, ProbeDefinition> = new Map(PROBES.map((p) => [p.id, p]));

/** The passive baseline — everything Diamond may run on attestation alone. */
export const PASSIVE_BASELINE: readonly ProbeId[] = PROBES.filter((p) => p.tier === "passive_observation").map((p) => p.id);

export function totalRequestCost(ids: readonly ProbeId[]): number {
  return ids.reduce((sum, id) => sum + (PROBE_BY_ID.get(id)?.requestCost ?? 1), 0);
}

/**
 * Validate that a probe definition has all required fields. Returns a list of
 * missing or empty field names. An empty list means the probe is complete.
 *
 * Unknown probes (those not in PROBE_BY_ID) fail closed — the caller receives
 * a non-empty list of deficiencies rather than a pass.
 */
export function validateProbeCompleteness(probe: Partial<ProbeDefinition> & { id?: string }): string[] {
  const required: (keyof ProbeDefinition)[] = [
    "id",
    "title",
    "tier",
    "method",
    "requestCost",
    "path",
    "expectedEvidence",
    "absenceSemantics",
    "remediation",
    "severityIfFailed",
  ];
  const missing: string[] = [];
  for (const key of required) {
    const v = probe[key];
    if (v === undefined || v === null || v === "") missing.push(key);
  }
  // A probe that is not in the registered catalogue is unknown; flag it.
  if (probe.id && !PROBE_BY_ID.has(probe.id as ProbeId)) {
    missing.push("(unregistered probe id — fails closed)");
  }
  return missing;
}
