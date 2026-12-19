// Steward Research — the destinations a source retrieval may contact.
//
// The server chooses where outbound retrieval can go; a caller only chooses a
// document on one of these hosts. The list is fixed in code so it cannot be
// widened by a request, a role or a setting: adding a publisher is a reviewed
// change here. Each entry admits the host itself and its subdomains.

export const RESEARCH_SOURCE_HOST_SUFFIXES: readonly string[] = [
  // Government and intergovernmental publishers
  "gov.au",
  "gov",
  "gov.uk",
  "govt.nz",
  "gc.ca",
  "canada.ca",
  "europa.eu",
  "who.int",
  "oecd.org",
  "un.org",
  "worldbank.org",
  // Standards bodies
  "ietf.org",
  "rfc-editor.org",
  "w3.org",
  "nist.gov",
  // Open research archives
  "arxiv.org",
  "biorxiv.org",
  "medrxiv.org",
  "europepmc.org",
  "plos.org",
  "zenodo.org",
  "osf.io",
  "openalex.org",
  "crossref.org",
  "doaj.org",
  // Open reference works
  "wikipedia.org",
  "wikimedia.org",
  "wikidata.org",
  "gutenberg.org",
  "creativecommons.org",
];

function normalizeHost(hostname: string): string {
  return hostname.trim().toLowerCase().replace(/\.+$/, "");
}

/** True only for an approved publisher host or one of its subdomains. */
export function isAllowedResearchSourceHost(hostname: string): boolean {
  const host = normalizeHost(hostname);
  if (host.includes("[") || host.includes("]")) return false;
  if (!host || host.includes(":") || /^[0-9.]+$/.test(host)) return false; // never an address literal
  return RESEARCH_SOURCE_HOST_SUFFIXES.some((suffix) => host === suffix || host.endsWith(`.${suffix}`));
}

export const HOST_NOT_ALLOWED_MESSAGE =
  "Refused: this site is not on the approved list of research publishers.";
