// Naming successor: manifest-driven title/credit, lineage and provenance safety.
import { describe, expect, it } from "vitest";
import {
  LIBRARY_NAMES,
  LIBRARY_PRESENTATION,
  canonicalDisplayTitle,
  lineageAliasNames,
  predecessorAlias,
  validateLibraryPresentation,
  type ProgrammeName,
} from "@/modules/software/library-presentation";
import {
  LIBRARY_MANIFEST_IDENTITY,
  LibraryManifestError,
  parseLibraryManifest,
  readLibraryManifestRaw,
} from "@/modules/software/library-manifest";
import {
  EVIDENCE_PROJECTIONS,
  LIBRARY_CONTRACT,
  LIBRARY_IDENTITY,
  LIBRARY_PATTERNS,
  SCAR_TISSUE,
} from "@/modules/software/library";
import { getFederationDeclaration } from "@/modules/software/federation";

const CANONICAL = "A Dictionary for the Holanaki of Computer Science";
const PREDECESSOR = "The Jarrod Cobb TypeScript Library";

describe("manifest parser", () => {
  it("resolves the exact canonical title and credit line from the markdown", () => {
    const parsed = parseLibraryManifest(readLibraryManifestRaw());
    expect(parsed.canonicalDisplayTitle).toBe(CANONICAL);
    expect(parsed.creditLine).toBe("Compiled by Jared Cobb");
    expect(parsed.creditVerb).toBe("Compiled by");
    expect(parsed.creditName).toBe("Jared Cobb");
    expect(parsed.predecessorName).toBe(PREDECESSOR);
    expect(parsed.manifestPath).toBe(
      "docs/integration/PHASE-2-CONTINUATION-MANIFEST-2026-08-29.md",
    );
  });

  it("never renders an authored-by credit", () => {
    expect(LIBRARY_MANIFEST_IDENTITY.creditLine.toLowerCase()).not.toContain("authored by");
    expect(LIBRARY_PRESENTATION.creditIsAuthorship).toBe(false);
  });

  it("fails closed when a binding field is missing", () => {
    const raw = readLibraryManifestRaw().replace(/Credit line:/g, "Credit note:");
    expect(() => parseLibraryManifest(raw)).toThrow(LibraryManifestError);
  });

  it("fails closed when a binding field is ambiguous", () => {
    const raw = readLibraryManifestRaw().replace(
      "## Binding programme identity",
      "## Binding programme identity\n\n- Credit line: **Compiled by Someone Else**.\n",
    );
    expect(() => parseLibraryManifest(raw)).toThrow(/ambiguous/);
  });

  it("fails closed when the whole section is gone", () => {
    expect(() => parseLibraryManifest("# nothing here")).toThrow(LibraryManifestError);
  });
});

describe("successor / alias relation", () => {
  it("validates the naming set with no violations", () => {
    expect(validateLibraryPresentation()).toEqual([]);
  });

  it("keeps the predecessor as a lineage alias pointing at the successor", () => {
    const p = predecessorAlias();
    expect(p.term).toBe(PREDECESSOR);
    expect(p.successorOf).toBe(CANONICAL);
    expect(p.relation).toBe("naming_presentation_successor");
    expect(p.display).toBe(false);
    expect(lineageAliasNames().map((n) => n.term)).toContain(PREDECESSOR);
  });

  it("keeps research vocabulary separate from lineage", () => {
    const research = LIBRARY_NAMES.filter((n) => n.standing === "unsettled_research_vocabulary");
    expect(research.map((n) => n.term)).toEqual(["Holonaki Library", "Holonaki", "Cobi Systems"]);
    for (const n of research) {
      expect(n.successorOf).toBeUndefined();
      expect(n.relation).toBeUndefined();
    }
  });

  it("displays only the canonical successor title", () => {
    expect(canonicalDisplayTitle()).toBe(CANONICAL);
    expect(LIBRARY_NAMES.filter((n) => n.display).map((n) => n.term)).toEqual([CANONICAL]);
  });

  it("flags a dropped predecessor, a second title, or a promoted alias", () => {
    const withoutPredecessor = LIBRARY_NAMES.filter(
      (n) => n.standing !== "predecessor_programme_name",
    );
    expect(validateLibraryPresentation(withoutPredecessor)).toContainEqual(
      expect.objectContaining({ rule: "lineage-preserved" }),
    );

    const twoTitles: ProgrammeName[] = [
      ...LIBRARY_NAMES,
      { term: "Holonaki", standing: "canonical_display_title", display: true, note: "" },
    ];
    expect(validateLibraryPresentation(twoTitles).map((v) => v.rule)).toContain(
      "single-canonical-title",
    );

    const promoted = LIBRARY_NAMES.map((n) =>
      n.standing === "unsettled_research_vocabulary" ? { ...n, display: true } : n,
    );
    expect(validateLibraryPresentation(promoted)).toContainEqual(
      expect.objectContaining({ rule: "only-canonical-displays" }),
    );
  });
});

describe("stable internal identity survives the display rename", () => {
  it("keeps the software id and contract tag unchanged", () => {
    expect(LIBRARY_IDENTITY.libraryId).toBe("jarrod-cobb-typescript-library");
    expect(LIBRARY_CONTRACT).toBe("JarrodCobbTypeScriptLibrary/v0");
    expect(LIBRARY_PRESENTATION.lineageProgrammeId).toBe(LIBRARY_IDENTITY.libraryId);
    expect(LIBRARY_IDENTITY.canonicalName).toBe(PREDECESSOR);
  });

  it("uses the manifest-derived title as the federation displayName", () => {
    const d = getFederationDeclaration("jarrod-cobb-typescript-library")!;
    expect(d.displayName).toBe(CANONICAL);
    expect(d.softwareId).toBe("jarrod-cobb-typescript-library");
  });
});

describe("provenance links survive the display rename", () => {
  it("does not rename the historical corpus evidence projection", () => {
    const corpus = EVIDENCE_PROJECTIONS.find((p) => p.title.endsWith(".docx"))!;
    expect(corpus.title).toBe(
      "THE-JARROD-COBB-TYPESCRIPT-LIBRARY-CS-DOCTORAL-PROVENANCE-CORPUS-2026-08-29.docx",
    );
    expect(corpus.title).not.toContain("Holanaki");
  });

  it("resolves every pattern evidenceRef against stable Scar Tissue ids", () => {
    const ids = new Set(SCAR_TISSUE.map((e) => e.id));
    for (const e of SCAR_TISSUE) {
      expect(e.id.startsWith("scar.")).toBe(true);
      expect(e.provenance.length).toBeGreaterThan(0);
    }
    for (const p of LIBRARY_PATTERNS) {
      expect(p.id.startsWith("pattern.")).toBe(true);
      expect(p.evidenceRefs.length).toBeGreaterThan(0);
      for (const ref of p.evidenceRefs) expect(ids.has(ref), `${p.id} -> ${ref}`).toBe(true);
    }
  });

  it("keeps scar.silent-overwrite and its provenance, the evidence this rule rests on", () => {
    const scar = SCAR_TISSUE.find((e) => e.id === "scar.silent-overwrite");
    expect(scar, "scar.silent-overwrite must not be erased by a title refactor").toBeDefined();
    expect(scar!.provenance.length).toBeGreaterThan(0);
    expect(LIBRARY_PATTERNS.some((p) => p.evidenceRefs.includes("scar.silent-overwrite"))).toBe(true);
  });
});
