// Software Hub — manifest-driven library naming.
//
// WHAT THIS OWNS
//   Nothing. It is a parser. The binding naming identity is owned by the
//   Phase-2 continuation manifest markdown, which is imported here as raw text
//   and read at build/test time.
//
// WHY
//   A display title duplicated as a UI literal drifts from the document that
//   authorises it. There is exactly one machine-readable source: the markdown.
//
// FAIL CLOSED
//   Missing, empty or ambiguous binding fields throw. There is no fallback
//   literal anywhere in this module or in the UI that consumes it.

const MANIFEST_PATH =
  "docs/integration/PHASE-2-CONTINUATION-MANIFEST-2026-08-29.md" as const;

const RAW = import.meta.glob(
  "/docs/integration/PHASE-2-CONTINUATION-MANIFEST-2026-08-29.md",
  { query: "?raw", import: "default", eager: true },
) as Record<string, string>;

export class LibraryManifestError extends Error {
  constructor(detail: string) {
    super(`Phase-2 continuation manifest (${MANIFEST_PATH}): ${detail}`);
    this.name = "LibraryManifestError";
  }
}

/** Binding identity section, whitespace-normalised (the markdown wraps lines). */
export function bindingIdentitySection(raw: string): string {
  const start = raw.indexOf("## Binding programme identity");
  if (start < 0) throw new LibraryManifestError("missing '## Binding programme identity' section");
  const rest = raw.slice(start + 1);
  const end = rest.indexOf("\n## ");
  const section = end < 0 ? rest : rest.slice(0, end);
  return section.replace(/\s+/g, " ").trim();
}

function extractOne(section: string, pattern: RegExp, field: string): string {
  const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
  const matches = [...section.matchAll(new RegExp(pattern.source, flags))];
  if (matches.length === 0) throw new LibraryManifestError(`missing binding field: ${field}`);
  // Ambiguity is "more than one declaration", even when the values are identical:
  // a duplicated bullet means the manifest no longer states one binding fact.
  if (matches.length !== 1) {
    throw new LibraryManifestError(
      `ambiguous binding field ${field}: ${matches.length} declarations found`,
    );
  }
  const value = (matches[0]![1] ?? "").replace(/\s+/g, " ").trim();
  if (!value) throw new LibraryManifestError(`empty binding field: ${field}`);
  return value;
}

export interface ManifestIdentity {
  manifestPath: string;
  amendmentDate: string;
  /** The only string any Software Hub surface may render as the title. */
  canonicalDisplayTitle: string;
  /** Exact credit line. "Compiled by", never "authored by". */
  creditLine: string;
  creditVerb: string;
  creditName: string;
  /** Prior programme name, preserved as lineage alias. */
  predecessorName: string;
  /** Recorded so the semantics of the relation cannot be softened silently. */
  relation: "naming_presentation_successor";
  erasesPriorIdentity: false;
}

export function parseLibraryManifest(raw: string): ManifestIdentity {
  const section = bindingIdentitySection(raw);

  const amendmentDate = extractOne(
    section,
    /\*\*(\d{4}-\d{2}-\d{2}) naming amendment/,
    "amendment date",
  );
  const canonicalDisplayTitle = extractOne(
    section,
    /Canonical public-facing\/library display title:\s*\*\*([^*]+)\*\*/,
    "canonical display title",
  );
  const creditLine = extractOne(section, /Credit line:\s*\*\*([^*]+)\*\*/, "credit line");
  const predecessorName = extractOne(
    section,
    /\*\*([^*]+)\*\* is preserved as predecessor/,
    "predecessor programme name",
  );

  const credit = /^(Compiled by)\s+(.+)$/.exec(creditLine);
  if (!credit) {
    throw new LibraryManifestError(
      `credit line must use "Compiled by", never "authored by": got "${creditLine}"`,
    );
  }
  if (canonicalDisplayTitle === predecessorName) {
    throw new LibraryManifestError("successor title and predecessor name are identical");
  }
  if (!/naming\/presentation successor/.test(section)) {
    throw new LibraryManifestError("missing the naming/presentation successor relation statement");
  }

  return {
    manifestPath: MANIFEST_PATH,
    amendmentDate,
    canonicalDisplayTitle,
    creditLine,
    creditVerb: credit[1]!,
    creditName: credit[2]!,
    predecessorName,
    relation: "naming_presentation_successor",
    erasesPriorIdentity: false,
  };
}

export function readLibraryManifestRaw(): string {
  const raw = Object.values(RAW)[0];
  if (typeof raw !== "string" || raw.trim().length === 0) {
    throw new LibraryManifestError("raw markdown could not be loaded");
  }
  return raw;
}

/** Parsed once at module load. A broken manifest breaks the build, by design. */
export const LIBRARY_MANIFEST_IDENTITY: ManifestIdentity = parseLibraryManifest(
  readLibraryManifestRaw(),
);
