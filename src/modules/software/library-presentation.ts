// Software Hub — library presentation metadata layer.
//
// WHAT THIS OWNS
//   Display-only naming for the library programme: canonical public-facing
//   title, credit line, and the successor/alias lineage relation.
//
// WHAT IT KNOWS (but does not own)
//   The registry identity in `./library` (programme lineage, truth owner) and
//   the Phase-2 continuation manifest, which is the declared source of this
//   metadata. UI must read from here, never hardcode a title or credit.
//
// INVARIANT: a display-title change is a presentation event, not an erasure.
// The predecessor programme name is preserved as a lineage alias, and no
// evidence/provenance identifier is renamed to match a display title.

import { LIBRARY_IDENTITY } from "./library";

/** Declared source of this metadata. Manifest is the authoring surface. */
export const LIBRARY_PRESENTATION_SOURCE = {
  manifestPath: "docs/integration/PHASE-2-CONTINUATION-MANIFEST-2026-08-29.md",
  section: "Binding programme identity — 2026-08-28 naming amendment",
  amendmentDate: "2026-08-28",
} as const;

export type NameStanding =
  | "canonical_display_title"
  | "predecessor_programme_name"
  | "unsettled_research_vocabulary";

export interface ProgrammeName {
  term: string;
  standing: NameStanding;
  /** Rendered in Software Hub surfaces? Only the canonical title is. */
  display: boolean;
  note: string;
}

/**
 * Successor/alias mapping. Exactly one canonical display title; the prior
 * programme name is retained as lineage, never rendered as the title.
 */
export const LIBRARY_NAMES: readonly ProgrammeName[] = [
  {
    term: "A Dictionary for the Holanaki of Computer Science",
    standing: "canonical_display_title",
    display: true,
    note: "Binding public-facing/library display title per the Phase-2 continuation manifest.",
  },
  {
    term: LIBRARY_IDENTITY.canonicalName,
    standing: "predecessor_programme_name",
    display: false,
    note: "Prior programme name, retained as lineage alias. Provenance, registry identity and the Scar Tissue evidence corpus continue to reference it; nothing is renamed.",
  },
  ...LIBRARY_IDENTITY.aliases.map((a) => ({
    term: a.term,
    standing: "unsettled_research_vocabulary" as const,
    display: false,
    note: "Research-language candidate. Glossary alias only; not doctrine and not a title.",
  })),
];

export const LIBRARY_PRESENTATION = {
  /** The only string a Software Hub surface may render as the library title. */
  displayTitle: "A Dictionary for the Holanaki of Computer Science",
  /** "Compiled by", deliberately — not "authored by". */
  creditVerb: "Compiled by" as const,
  creditName: "Jared Cobb" as const,
  creditLine: "Compiled by Jared Cobb" as const,
  /**
   * Provenance-level authorship/maintainer metadata is a separate concern and
   * may differ from the display credit.
   */
  creditIsAuthorship: false as const,
  /** Programme identity used for links, keys and provenance. Unchanged. */
  lineageProgrammeId: LIBRARY_IDENTITY.libraryId,
  source: LIBRARY_PRESENTATION_SOURCE,
} as const;

/** The predecessor name, preserved for lineage display and search. */
export function lineageAliasNames(): readonly ProgrammeName[] {
  return LIBRARY_NAMES.filter((n) => n.standing !== "canonical_display_title");
}

export function canonicalDisplayTitle(): string {
  return LIBRARY_PRESENTATION.displayTitle;
}

export interface PresentationViolation {
  rule: string;
  detail: string;
}

/** Structural checks that a display rename cannot break lineage. */
export function validateLibraryPresentation(
  names: readonly ProgrammeName[] = LIBRARY_NAMES,
): PresentationViolation[] {
  const v: PresentationViolation[] = [];
  const canonical = names.filter((n) => n.standing === "canonical_display_title");
  if (canonical.length !== 1) {
    v.push({ rule: "single-canonical-title", detail: `expected exactly 1, found ${canonical.length}` });
  }
  if (canonical[0] && canonical[0].term !== LIBRARY_PRESENTATION.displayTitle) {
    v.push({ rule: "title-matches-presentation", detail: canonical[0].term });
  }
  const predecessor = names.filter((n) => n.standing === "predecessor_programme_name");
  if (!predecessor.some((p) => p.term === LIBRARY_IDENTITY.canonicalName)) {
    v.push({
      rule: "lineage-preserved",
      detail: `predecessor "${LIBRARY_IDENTITY.canonicalName}" must remain as a lineage alias`,
    });
  }
  for (const n of names) {
    if (n.display !== (n.standing === "canonical_display_title")) {
      v.push({ rule: "only-canonical-displays", detail: n.term });
    }
  }
  const seen = new Set<string>();
  for (const n of names) {
    if (seen.has(n.term)) v.push({ rule: "unique-names", detail: n.term });
    seen.add(n.term);
  }
  return v;
}
