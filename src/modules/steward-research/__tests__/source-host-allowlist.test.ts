import { describe, expect, it } from "vitest";

import {
  HOST_NOT_ALLOWED_MESSAGE,
  isAllowedResearchSourceHost,
  RESEARCH_SOURCE_HOST_SUFFIXES,
} from "../lib/source-host-allowlist";

describe("fixed Steward Research source-host allowlist", () => {
  it("admits approved publishers and subdomains with normalized casing and whitespace", () => {
    expect(isAllowedResearchSourceHost("  GOV.UK.  ")).toBe(true);
    expect(isAllowedResearchSourceHost("cdn.crossref.org")).toBe(true);
  });

  it("rejects address literals and malformed host values", () => {
    expect(isAllowedResearchSourceHost("")).toBe(false);
    expect(isAllowedResearchSourceHost("127.0.0.1")).toBe(false);
    expect(isAllowedResearchSourceHost("[::1]")).toBe(false);
    expect(isAllowedResearchSourceHost("[wikipedia.org")).toBe(false);
    expect(isAllowedResearchSourceHost("wikipedia.org]")).toBe(false);
    expect(isAllowedResearchSourceHost("example.com:443")).toBe(false);
  });

  it("does not admit lookalike or caller-controlled suffixes", () => {
    expect(isAllowedResearchSourceHost("gov.uk.attacker.example")).toBe(false);
    expect(isAllowedResearchSourceHost("evilwikipedia.org")).toBe(false);
    expect(isAllowedResearchSourceHost("wikipedia.org.evil.example")).toBe(false);
  });

  it("keeps the fixed publisher list and refusal message stable", () => {
    expect([...RESEARCH_SOURCE_HOST_SUFFIXES]).toEqual([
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
      "ietf.org",
      "rfc-editor.org",
      "w3.org",
      "nist.gov",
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
      "wikipedia.org",
      "wikimedia.org",
      "wikidata.org",
      "gutenberg.org",
      "creativecommons.org",
    ]);
    expect(HOST_NOT_ALLOWED_MESSAGE).toBe(
      "Refused: this site is not on the approved list of research publishers.",
    );
  });
});
