// The Jarrod Cobb TypeScript Library — v0 registry invariants.
import { describe, expect, it } from "vitest";
import {
  EVIDENCE_PROJECTIONS,
  LIBRARY_IDENTITY,
  LIBRARY_OPEN_QUESTIONS,
  LIBRARY_PATTERNS,
  LIBRARY_PUBLICATION,
  SCAR_TISSUE,
  evidenceForPattern,
  libraryCounts,
  patternsForEvidence,
  patternsForImplementation,
  validateLibrary,
  type LibraryPattern,
} from "@/modules/software/library";
import { getFederationDeclaration, federationViolations } from "@/modules/software/federation";

const base = (over: Partial<LibraryPattern> = {}): LibraryPattern => ({
  ...LIBRARY_PATTERNS[0]!,
  ...over,
});

describe("library registry invariants", () => {
  it("validates the seeded registry with no violations", () => {
    expect(validateLibrary()).toEqual([]);
  });

  it("keeps the canonical programme name and treats alternatives as unsettled vocabulary", () => {
    expect(LIBRARY_IDENTITY.canonicalName).toBe("The Jarrod Cobb TypeScript Library");
    for (const alias of LIBRARY_IDENTITY.aliases) {
      expect(alias.standing).toBe("unsettled_research_vocabulary");
      expect(alias.term).not.toBe(LIBRARY_IDENTITY.canonicalName);
    }
  });

  it("requires every promoted pattern to reference real evidence", () => {
    const ids = new Set(SCAR_TISSUE.map((e) => e.id));
    for (const p of LIBRARY_PATTERNS) {
      expect(p.evidenceRefs.length, p.id).toBeGreaterThan(0);
      for (const ref of p.evidenceRefs) expect(ids.has(ref), `${p.id} -> ${ref}`).toBe(true);
    }
    expect(validateLibrary([base({ evidenceRefs: [] })])).toContainEqual(
      expect.objectContaining({ rule: "evidence-required" }),
    );
  });
});

describe("source evidence is separate from promoted standing", () => {
  it("gives every evidence entry source_evidence standing only", () => {
    for (const e of SCAR_TISSUE) expect(e.standing).toBe("source_evidence");
  });

  it("does not treat presence in the corpus as promotion", () => {
    // Every evidence entry exists; promotion is a separate, explicit relation.
    const promoted = SCAR_TISSUE.filter((e) => patternsForEvidence(e.id).length > 0);
    expect(promoted.length).toBeLessThanOrEqual(SCAR_TISSUE.length);
    expect(libraryCounts().evidence).toBe(SCAR_TISSUE.length);
  });

  it("rejects evidence without provenance", () => {
    const violations = validateLibrary(LIBRARY_PATTERNS, [
      { ...SCAR_TISSUE[0]!, id: "scar.bare", provenance: [] },
    ]);
    expect(violations).toContainEqual(expect.objectContaining({ rule: "evidence-provenance" }));
  });
});

describe("superseded history is preserved", () => {
  it("keeps a superseded predecessor in the set rather than deleting it", () => {
    const old = base({ id: "pattern.old", maturity: "superseded" });
    const next = base({
      id: "pattern.new",
      lineage: { supersedes: ["pattern.old"], refines: [], retracts: [] },
    });
    expect(validateLibrary([old, next], SCAR_TISSUE)).toEqual([]);
  });

  it("flags a lineage pointing at a pattern that is gone", () => {
    const next = base({
      id: "pattern.new",
      lineage: { supersedes: ["pattern.vanished"], refines: [], retracts: [] },
    });
    expect(validateLibrary([next], SCAR_TISSUE)).toContainEqual(
      expect.objectContaining({ rule: "lineage" }),
    );
  });

  it("flags a predecessor that was silently left as validated", () => {
    const old = base({ id: "pattern.old" });
    const next = base({
      id: "pattern.new",
      lineage: { supersedes: ["pattern.old"], refines: [], retracts: [] },
    });
    expect(validateLibrary([old, next], SCAR_TISSUE)).toContainEqual(
      expect.objectContaining({ rule: "lineage" }),
    );
  });
});

describe("publication semantics", () => {
  it("declares public intent without public availability", () => {
    expect(LIBRARY_PUBLICATION.intent).toBe("public");
    expect(LIBRARY_PUBLICATION.availability).not.toBe("published");
    expect(LIBRARY_PUBLICATION.impliesUnauthenticatedExposure).toBe(false);
  });

  it("does not fabricate a public package or repository", () => {
    expect(LIBRARY_PUBLICATION.publicArtifact.kind).toBe("unknown");
    for (const p of LIBRARY_PATTERNS) expect(p.publication.publicArtifact.kind).toBe("unknown");
    expect(
      validateLibrary([
        base({
          publication: {
            ...LIBRARY_PUBLICATION,
            publicArtifact: {
              kind: "known",
              value: "npm:@jarrod/library",
              provenance: { source: "invented", confidence: "declared" },
            },
          },
        }),
      ]),
    ).toContainEqual(expect.objectContaining({ rule: "publication" }));
  });

  it("rejects public intent being turned into published availability", () => {
    expect(
      validateLibrary([base({ publication: { ...LIBRARY_PUBLICATION, availability: "published" } })]),
    ).toContainEqual(expect.objectContaining({ rule: "publication" }));
  });
});

describe("authority", () => {
  it("pins implementation links to grant no authority", () => {
    for (const p of LIBRARY_PATTERNS) {
      expect(p.authority.implementationLinksGrantAuthority).toBe(false);
      expect(p.authority.promotedBy).toBeTruthy();
    }
  });

  it("requires verification and reversibility before validated standing", () => {
    expect(validateLibrary([base({ verificationReceipts: [] })])).toContainEqual(
      expect.objectContaining({ rule: "verification" }),
    );
    expect(
      validateLibrary([base({ reversibility: { kind: "unknown", absence: "not-yet-declared" } })]),
    ).toContainEqual(expect.objectContaining({ rule: "reversibility" }));
  });
});

describe("the corpus is an evidence projection, not the truth owner", () => {
  it("records the DOCX as a projection that is not present in the repository", () => {
    const corpus = EVIDENCE_PROJECTIONS.find((p) => p.title.endsWith(".docx"))!;
    expect(corpus.role).toBe("versioned_evidence_projection");
    expect(corpus.presentInRepo).toBe(false);
    expect(corpus.truthOwner).toBe(LIBRARY_IDENTITY.truthOwner);
  });

  it("never cites the corpus as the provenance of a seeded pattern", () => {
    for (const p of LIBRARY_PATTERNS) {
      for (const pr of p.provenance) expect(pr.source).not.toMatch(/\.docx$/i);
    }
  });
});

describe("bidirectional traceability", () => {
  it("resolves evidence -> pattern and pattern -> evidence symmetrically", () => {
    for (const p of LIBRARY_PATTERNS) {
      for (const e of evidenceForPattern(p.id)) {
        expect(patternsForEvidence(e.id).map((x) => x.id)).toContain(p.id);
      }
    }
  });

  it("resolves implementation -> pattern", () => {
    const hits = patternsForImplementation("src/contracts/product-federation/v0/index.ts");
    expect(hits.map((p) => p.id)).toContain("pattern.connection-does-not-imply-authority");
  });
});

describe("federation registration", () => {
  it("registers the library as a research programme without fabricating a project or repo", () => {
    const d = getFederationDeclaration("jarrod-cobb-typescript-library")!;
    expect(d).toBeDefined();
    expect(d.classification).toBe("research_programme");
    expect(d.embodimentState).toBe("nested_only");
    expect(d.lovableProjectId.kind).toBe("unknown");
    expect(d.standalone.entry.kind).toBe("unknown");
    expect(d.authority.grantsAuthority).toBe(false);
    expect(d.releaseStatus).not.toBe("published");
    expect(d.uncertainty.length).toBeGreaterThan(0);
  });

  it("keeps the whole federation set valid", () => {
    expect(federationViolations()).toEqual([]);
  });
});

describe("founder operator triad is recorded only", () => {
  it("carries all three as deferred open questions", () => {
    const deferred = LIBRARY_OPEN_QUESTIONS.filter((q) => q.status === "deferred").map((q) => q.id);
    expect(deferred).toEqual(
      expect.arrayContaining(["q.founders-hub", "q.founders-compass", "q.founder-mode-hub"]),
    );
  });
});
