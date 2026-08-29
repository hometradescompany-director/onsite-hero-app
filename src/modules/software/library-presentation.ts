// Software Hub — library presentation metadata layer.
//
// WHAT THIS OWNS
//   Nothing authoritative. It projects the manifest-derived binding identity
//   (see ./library-manifest) into a typed naming set the UI can render.
//
// WHAT IT KNOWS (but does not own)
//   The registry identity in ./library (stable software id, contract tag,
//   programme lineage, truth owner) and the unsettled research vocabulary.
//
// INVARIANT: a display-title change is a presentation event, not an erasure.
// The predecessor programme name is preserved as a lineage alias, and no
// evidence, corpus filename, id or provenance link is renamed to match it.

import { LIBRARY_IDENTITY } from "./library";
import { LIBRARY_MANIFEST_IDENTITY } from "./library-manifest";

export type NameStanding =
  | "canonical_display_title"
  | "predecessor_programme_name"
  | "unsettled_research_vocabulary";

export interface ProgrammeName {
  term: string;
  standing: NameStanding;
  /** Rendered as the title in Software Hub surfaces? Only the canonical one. */
  display: boolean;
  /** For lineage aliases: the successor title this name now defers to. */
  successorOf?: string;
  relation?: "naming_presentation_successor";
  note: string;
}

const M = LIBRARY_MANIFEST_IDENTITY;

/**
 * Successor/alias mapping, derived from the manifest. Exactly one canonical
 * display title; the prior programme name is retained as lineage, never
 * rendered as the title. Research vocabulary stays separate from lineage.
 */
export const LIBRARY_NAMES: readonly ProgrammeName[] = [
  {
    term: M.canonicalDisplayTitle,
    standing: "canonical_display_title",
    display: true,
    note: `Binding public-facing/library display title per ${M.manifestPath} (${M.amendmentDate}).`,
  },
  {
    term: M.predecessorName,
    standing: "predecessor_programme_name",
    display: false,
    successorOf: M.canonicalDisplayTitle,
    relation: "naming_presentation_successor",
    note: "Prior programme name, retained as lineage alias. A naming/presentation successor, not a new programme and not an erasure: registry id, contract tag, corpus filename, Scar Tissue ids and provenance links are unchanged.",
  },
  ...LIBRARY_IDENTITY.aliases.map((a) => ({
    term: a.term,
    standing: "unsettled_research_vocabulary" as const,
    display: false,
    note: "Unsettled research-language candidate. Glossary alias only — not lineage, not doctrine, not a title.",
  })),
];

export const LIBRARY_PRESENTATION = {
  /** The only string a Software Hub surface may render as the library title. */
  displayTitle: M.canonicalDisplayTitle,
  /** "Compiled by", deliberately — not "authored by". */
  creditVerb: M.creditVerb,
  creditName: M.creditName,
  creditLine: M.creditLine,
  /**
   * Provenance-level authorship/maintainer metadata is a separate concern and
   * may differ from the display credit.
   */
  creditIsAuthorship: false as const,
  /** Stable internal identity. Display naming never changes these. */
  lineageProgrammeId: LIBRARY_IDENTITY.libraryId,
  predecessorName: M.predecessorName,
  source: {
    manifestPath: M.manifestPath,
    section: "Binding programme identity",
    amendmentDate: M.amendmentDate,
  },
} as const;

export function canonicalDisplayTitle(): string {
  return LIBRARY_PRESENTATION.displayTitle;
}

/** Names preserved for lineage/search but never rendered as the title. */
export function lineageAliasNames(): readonly ProgrammeName[] {
  return LIBRARY_NAMES.filter((n) => n.standing !== "canonical_display_title");
}

export function predecessorAlias(): ProgrammeName {
  return LIBRARY_NAMES.find((n) => n.standing === "predecessor_programme_name")!;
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
  if (canonical[0] && canonical[0].term !== M.canonicalDisplayTitle) {
    v.push({ rule: "title-matches-manifest", detail: canonical[0].term });
  }
  const predecessors = names.filter((n) => n.standing === "predecessor_programme_name");
  const predecessor = predecessors.find((p) => p.term === M.predecessorName);
  if (!predecessor) {
    v.push({
      rule: "lineage-preserved",
      detail: `predecessor "${M.predecessorName}" must remain as a lineage alias`,
    });
  } else if (
    predecessor.successorOf !== M.canonicalDisplayTitle ||
    predecessor.relation !== "naming_presentation_successor"
  ) {
    v.push({ rule: "successor-relation", detail: predecessor.term });
  }
  for (const n of names) {
    if (n.display !== (n.standing === "canonical_display_title")) {
      v.push({ rule: "only-canonical-displays", detail: n.term });
    }
    if (n.standing === "unsettled_research_vocabulary" && (n.successorOf || n.relation)) {
      v.push({ rule: "research-vocabulary-is-not-lineage", detail: n.term });
    }
  }
  const seen = new Set<string>();
  for (const n of names) {
    if (seen.has(n.term)) v.push({ rule: "unique-names", detail: n.term });
    seen.add(n.term);
  }
  return v;
}
