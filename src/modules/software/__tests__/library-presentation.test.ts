// Successor/alias naming relation: a display rename must not break lineage.
import { describe, expect, it } from "vitest";
import {
  LIBRARY_NAMES,
  LIBRARY_PRESENTATION,
  LIBRARY_PRESENTATION_SOURCE,
  canonicalDisplayTitle,
  lineageAliasNames,
  validateLibraryPresentation,
  type ProgrammeName,
} from "@/modules/software/library-presentation";
import { EVIDENCE_PROJECTIONS, LIBRARY_IDENTITY, LIBRARY_PATTERNS, SCAR_TISSUE } from "@/modules/software/library";

describe("library presentation metadata", () => {
  it("is sourced from the Phase-2 continuation manifest, not hardcoded UI strings", () => {
    expect(LIBRARY_PRESENTATION_SOURCE.manifestPath).toBe(
      "docs/integration/PHASE-2-CONTINUATION-MANIFEST-2026-08-29.md",
    );
    expect(LIBRARY_PRESENTATION.source).toBe(LIBRARY_PRESENTATION_SOURCE);
  });

  it("renders exactly the canonical successor title and credit line", () => {
    expect(canonicalDisplayTitle()).toBe("A Dictionary for the Holanaki of Computer Science");
    expect(LIBRARY_PRESENTATION.creditLine).toBe("Compiled by Jared Cobb");
    expect(LIBRARY_PRESENTATION.creditVerb).toBe("Compiled by");
    expect(LIBRARY_PRESENTATION.creditIsAuthorship).toBe(false);
  });

  it("validates the naming set with no violations", () => {
    expect(validateLibraryPresentation()).toEqual([]);
  });
});

describe("successor / alias relation", () => {
  it("preserves the predecessor programme name as a non-displayed lineage alias", () => {
    const predecessor = LIBRARY_NAMES.find((n) => n.term === LIBRARY_IDENTITY.canonicalName)!;
    expect(predecessor).toBeDefined();
    expect(predecessor.standing).toBe("predecessor_programme_name");
    expect(predecessor.display).toBe(false);
    expect(lineageAliasNames().map((n) => n.term)).toContain(LIBRARY_IDENTITY.canonicalName);
  });

  it("never displays anything other than the canonical title", () => {
    expect(LIBRARY_NAMES.filter((n) => n.display).map((n) => n.term)).toEqual([
      LIBRARY_PRESENTATION.displayTitle,
    ]);
  });

  it("fails if the predecessor name is dropped from the lineage", () => {
    const without = LIBRARY_NAMES.filter((n) => n.standing !== "predecessor_programme_name");
    expect(validateLibraryPresentation(without)).toContainEqual(
      expect.objectContaining({ rule: "lineage-preserved" }),
    );
  });

  it("fails if a second canonical title is introduced", () => {
    const extra: ProgrammeName[] = [
      ...LIBRARY_NAMES,
      { term: "Holonaki Library", standing: "canonical_display_title", display: true, note: "" },
    ];
    const violations = validateLibraryPresentation(extra);
    expect(violations.map((v) => v.rule)).toContain("single-canonical-title");
  });

  it("fails if an alias is promoted to a displayed name", () => {
    const promoted = LIBRARY_NAMES.map((n) =>
      n.standing === "unsettled_research_vocabulary" ? { ...n, display: true } : n,
    );
    expect(validateLibraryPresentation(promoted)).toContainEqual(
      expect.objectContaining({ rule: "only-canonical-displays" }),
    );
  });
});

describe("provenance links survive the display rename", () => {
  it("keeps the registry programme identity unchanged", () => {
    expect(LIBRARY_IDENTITY.libraryId).toBe("jarrod-cobb-typescript-library");
    expect(LIBRARY_PRESENTATION.lineageProgrammeId).toBe(LIBRARY_IDENTITY.libraryId);
    expect(LIBRARY_IDENTITY.canonicalName).toBe("The Jarrod Cobb TypeScript Library");
  });

  it("does not rename the Scar Tissue evidence corpus to match the display title", () => {
    const corpus = EVIDENCE_PROJECTIONS.find((p) => p.title.endsWith(".docx"))!;
    expect(corpus.title).toContain("THE-JARROD-COBB-TYPESCRIPT-LIBRARY");
    expect(corpus.title).not.toContain("Holanaki");
  });

  it("keeps every evidence and pattern identifier stable", () => {
    for (const e of SCAR_TISSUE) expect(e.id.startsWith("scar.")).toBe(true);
    for (const p of LIBRARY_PATTERNS) expect(p.id.startsWith("pattern.")).toBe(true);
  });
});
