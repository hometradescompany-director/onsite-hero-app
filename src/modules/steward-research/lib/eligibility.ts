// Steward Research — evidence eligibility rules.
//
// Preserved evidence must be (a) a format we can actually snapshot and
// re-fingerprint, and (b) carrying licensing we are permitted to retain.
// These are pure functions so the same verdict can be recomputed later
// from the stored row without re-fetching anything.

export type FormatKind =
  | "html" | "text" | "markdown" | "json" | "xml" | "csv" | "pdf" | "binary" | "unknown";

export type Eligibility = "unassessed" | "eligible" | "restricted" | "ineligible";

export interface LicenseFinding {
  id: string | null;          // normalised licence identifier, e.g. "cc-by-4.0"
  url: string | null;         // canonical licence URL where one was declared
  detectedFrom: string | null; // "http-link" | "rel-license" | "meta" | "body-text" | null
  open: boolean;              // true when the licence permits retention + redistribution
}

export interface EligibilityVerdict {
  formatKind: FormatKind;
  formatEligible: boolean;
  license: LicenseFinding;
  eligibility: Exclude<Eligibility, "unassessed">;
  reason: string;
}

/** Formats we can snapshot as text and fingerprint deterministically. */
const ELIGIBLE_FORMATS: ReadonlySet<FormatKind> = new Set<FormatKind>([
  "html", "text", "markdown", "json", "xml", "csv",
]);

export function classifyFormat(contentType: string | null, url: string): FormatKind {
  const ct = (contentType ?? "").split(";")[0]!.trim().toLowerCase();
  if (ct) {
    if (ct === "text/html" || ct === "application/xhtml+xml") return "html";
    if (ct === "text/markdown") return "markdown";
    if (ct === "text/csv" || ct === "application/csv") return "csv";
    if (ct === "application/json" || ct.endsWith("+json") || ct === "text/json") return "json";
    if (ct === "application/xml" || ct === "text/xml" || ct.endsWith("+xml")) return "xml";
    if (ct === "application/pdf") return "pdf";
    if (ct.startsWith("text/")) return "text";
    if (ct.startsWith("image/") || ct.startsWith("video/") || ct.startsWith("audio/")) return "binary";
    if (ct.startsWith("application/")) return "binary";
  }
  const path = (() => { try { return new URL(url).pathname.toLowerCase(); } catch { return url.toLowerCase(); } })();
  if (path.endsWith(".pdf")) return "pdf";
  if (path.endsWith(".json")) return "json";
  if (path.endsWith(".xml")) return "xml";
  if (path.endsWith(".csv")) return "csv";
  if (path.endsWith(".md")) return "markdown";
  if (path.endsWith(".txt")) return "text";
  if (path.endsWith(".html") || path.endsWith(".htm") || path === "/" || !path.includes(".")) return "html";
  return "unknown";
}

/** Known open licences, matched against declared URLs or body text. */
const LICENCE_PATTERNS: ReadonlyArray<{ id: string; open: boolean; re: RegExp }> = [
  { id: "cc0-1.0", open: true, re: /creativecommons\.org\/publicdomain\/zero\/1\.0|\bcc0\b/i },
  { id: "cc-by-4.0", open: true, re: /creativecommons\.org\/licenses\/by\/4\.0|\bcc[\s-]?by[\s-]?4\.0\b/i },
  { id: "cc-by-sa-4.0", open: true, re: /creativecommons\.org\/licenses\/by-sa\/4\.0|\bcc[\s-]?by[\s-]?sa\b/i },
  { id: "cc-by-nc", open: false, re: /creativecommons\.org\/licenses\/by-nc|\bcc[\s-]?by[\s-]?nc\b/i },
  { id: "cc-by-nd", open: false, re: /creativecommons\.org\/licenses\/by-nd|\bcc[\s-]?by[\s-]?nd\b/i },
  { id: "cc-by-3.0", open: true, re: /creativecommons\.org\/licenses\/by\/3\.0/i },
  { id: "ogl-au", open: true, re: /data\.gov\.au\/.*licen[cs]e|australian government open access/i },
  { id: "ogl-uk", open: true, re: /nationalarchives\.gov\.uk\/doc\/open-government-licence/i },
  { id: "odc-by", open: true, re: /opendatacommons\.org\/licenses\/by/i },
  { id: "odbl", open: true, re: /opendatacommons\.org\/licenses\/odbl/i },
  { id: "public-domain", open: true, re: /\bpublic domain\b/i },
  { id: "mit", open: true, re: /\bMIT Licen[cs]e\b/i },
  { id: "apache-2.0", open: true, re: /apache\.org\/licenses\/LICENSE-2\.0|\bApache Licen[cs]e,? Version 2\.0\b/i },
  { id: "all-rights-reserved", open: false, re: /all rights reserved/i },
];

function matchLicence(haystack: string): { id: string; open: boolean } | null {
  for (const p of LICENCE_PATTERNS) if (p.re.test(haystack)) return { id: p.id, open: p.open };
  return null;
}

/**
 * Detect a declared licence from the HTTP Link header, then document markup,
 * then a conservative body-text sweep of the first 8KB.
 */
export function detectLicense(opts: {
  linkHeader?: string | null;
  body?: string | null;
}): LicenseFinding {
  const none: LicenseFinding = { id: null, url: null, detectedFrom: null, open: false };

  const link = opts.linkHeader ?? "";
  const headerMatch = link.match(/<([^>]+)>\s*;[^,]*rel\s*=\s*"?license"?/i);
  if (headerMatch?.[1]) {
    const url = headerMatch[1];
    const m = matchLicence(url);
    return { id: m?.id ?? "declared", url, detectedFrom: "http-link", open: m?.open ?? false };
  }

  const body = opts.body ?? "";
  if (!body) return none;

  const relLicense = body.match(/<(?:a|link)[^>]*rel=["'][^"']*\blicense\b[^"']*["'][^>]*href=["']([^"']+)["']/i)
    ?? body.match(/<(?:a|link)[^>]*href=["']([^"']+)["'][^>]*rel=["'][^"']*\blicense\b[^"']*["']/i);
  if (relLicense?.[1]) {
    const url = relLicense[1];
    const m = matchLicence(url);
    return { id: m?.id ?? "declared", url, detectedFrom: "rel-license", open: m?.open ?? false };
  }

  const meta = body.match(/<meta[^>]*(?:name|property)=["'](?:dcterms\.license|dc\.rights|license)["'][^>]*content=["']([^"']+)["']/i);
  if (meta?.[1]) {
    const value = meta[1];
    const m = matchLicence(value);
    return {
      id: m?.id ?? "declared",
      url: /^https?:/i.test(value) ? value : null,
      detectedFrom: "meta",
      open: m?.open ?? false,
    };
  }

  const head = body.slice(0, 8000);
  const m = matchLicence(head);
  if (m) return { id: m.id, url: null, detectedFrom: "body-text", open: m.open };

  return none;
}

/**
 * Combined verdict. Ineligible evidence is refused outright; restricted
 * evidence is preserved but flagged so downstream reasoning can discount it.
 */
export function assessEligibility(input: {
  contentType: string | null;
  url: string;
  linkHeader?: string | null;
  body?: string | null;
  httpStatus?: number | null;
}): EligibilityVerdict {
  const formatKind = classifyFormat(input.contentType, input.url);
  const formatEligible = ELIGIBLE_FORMATS.has(formatKind);
  const license = detectLicense({ linkHeader: input.linkHeader ?? null, body: formatKind === "html" || formatEligible ? input.body ?? null : null });

  if (!formatEligible) {
    return {
      formatKind, formatEligible, license,
      eligibility: "ineligible",
      reason:
        formatKind === "pdf"
          ? "PDF cannot be text-fingerprinted by the current adapter. Register an HTML or data representation instead."
          : `Format "${formatKind}" cannot be snapshotted or re-fingerprinted as text.`,
    };
  }

  if (license.open) {
    return {
      formatKind, formatEligible, license,
      eligibility: "eligible",
      reason: `Open licence detected (${license.id}) via ${license.detectedFrom}.`,
    };
  }

  if (license.id) {
    return {
      formatKind, formatEligible, license,
      eligibility: "restricted",
      reason: `Licence "${license.id}" does not clearly permit redistribution. Snapshot retained for verification only.`,
    };
  }

  return {
    formatKind, formatEligible, license,
    eligibility: "restricted",
    reason: "No licence declared. Snapshot retained for internal verification only; do not redistribute.",
  };
}
