/**
 * Guards the 2026-08-28 attribution and lineage corrections so they cannot
 * silently regress: a superseded claim must stay visible, and a lineage
 * relationship must never be upgraded into a runtime dependency.
 */
import { describe, expect, it } from "vitest";
import { SOFTWARE_NODES, SOFTWARE_RELATIONS, SOFTWARE_OBSERVATIONS } from "../registry";
import { getFederationDeclaration } from "../federation";

function node(id: string) {
  return SOFTWARE_NODES.find((n) => n.id === id);
}

describe("repository attribution", () => {
  it("attributes onsite-hero-app to Atlas, not HomeFlow", () => {
    const repo = node("repo.onsite-hero")!;
    expect(repo.domain).toBe("atlas");
    expect(repo.productId).toBe("product.atlas");
    expect(repo.purpose.kind).toBe("known");
  });

  it("does not list onsite-hero-app as a HomeFlow repository", () => {
    expect(node("product.homeflow")!.repositoryIds).not.toContain("repo.onsite-hero");
    expect(node("product.atlas")!.repositoryIds).toContain("repo.onsite-hero");
  });

  it("leaves HomeFlow's own repository URL typed unknown rather than guessed", () => {
    expect(node("repo.homeflow")!.url.kind).not.toBe("known");
  });

  it("preserves the superseded claim instead of deleting history", () => {
    const ids = SOFTWARE_OBSERVATIONS.map((o) => o.id);
    expect(ids).toContain("obs.repo-ambiguity");
    expect(ids).toContain("obs.repo-attribution");
  });

  it("records the corrected containment as observed, not inferred", () => {
    const rel = SOFTWARE_RELATIONS.find((r) => r.toId === "repo.onsite-hero" && r.kind === "contains");
    expect(rel?.fromId).toBe("product.atlas");
    expect(rel?.confidence).toBe("observed");
  });
});

describe("Mythic Companions lineage", () => {
  const decl = () => getFederationDeclaration("mythic-companions")!;

  it("resolves the source-of-truth review to Atlas for the transplanted implementation", () => {
    expect(decl().canonicalTruthOwner).toBe("atlas");
    expect(decl().truthOwnerNote.kind).toBe("known");
  });

  it("keeps the prototype as lineage, never as a mount or a runtime dependency", () => {
    const d = decl();
    expect(d.atlasMount.contract.kind).not.toBe("known");
    expect(d.lineage.join(" ")).toMatch(/predecessor/i);
    expect(d.lineage.join(" ")).toMatch(/successor/i);
    expect(d.authority.grantsAuthority).toBe(false);
  });

  it("keeps unmigrated prototype residue typed unknown", () => {
    expect(decl().uncertainty.join(" ")).toMatch(/3bf0067a/);
  });
});

describe("Founder's Compass snapshot edge", () => {
  it("is host-side implemented and honest about the missing consumer", () => {
    const d = getFederationDeclaration("founders-compass")!;
    expect(d.atlasMount.state).toBe("implemented");
    expect(d.atlasMount.contract.kind).toBe("known");
    expect(d.uncertainty.join(" ")).toMatch(/no founder's compass consumer/i);
  });
});
