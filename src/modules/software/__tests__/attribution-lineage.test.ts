/**
 * Guards the 2026-08-28 attribution and lineage corrections so they cannot
 * silently regress: a superseded claim must stay visible, and a lineage
 * relationship must never be upgraded into a runtime dependency.
 */
import { describe, expect, it } from "vitest";
import { ALL_NODES, OBSERVATIONS, PRODUCTS, RELATIONS, REPOSITORIES } from "../registry";
import { getFederationDeclaration } from "../federation";

function node(id: string) {
  return ALL_NODES.find((n) => n.id === id)!;
}

function repo(id: string) {
  return REPOSITORIES.find((r) => r.id === id)!;
}

function product(id: string) {
  return PRODUCTS.find((p) => p.id === id)!;
}

describe("repository attribution", () => {
  it("attributes onsite-hero-app to Atlas, not HomeFlow", () => {
    const target = repo("repo.onsite-hero");
    expect(target.domain).toBe("atlas");
    expect(target.productId).toBe("product.atlas");
    expect(target.purpose.kind).toBe("known");
  });

  it("does not list onsite-hero-app as a HomeFlow repository", () => {
    expect(product("product.homeflow").repositoryIds).not.toContain("repo.onsite-hero");
    expect(product("product.atlas").repositoryIds).toContain("repo.onsite-hero");
  });

  it("projects the same witnessed HomeFlow repository without duplication or deployment inference", () => {
    expect(REPOSITORIES.filter((r) => r.id === "repo.homeflow")).toHaveLength(1);
    expect(repo("repo.homeflow").provider).toMatchObject({ kind: "known", value: "GitHub" });
    expect(repo("repo.homeflow").url).toMatchObject({ kind: "known", value: "https://github.com/hometradescompany-director/homeflow" });
    expect(repo("repo.homeflow").defaultBranch).toMatchObject({ kind: "known", value: "main" });
    expect(repo("repo.homeflow").deploymentStatus.kind).toBe("unknown");
  });

  it("preserves the superseded claim instead of deleting history", () => {
    const ids = OBSERVATIONS.map((o) => o.id);
    expect(ids).toContain("obs.repo-ambiguity");
    expect(ids).toContain("obs.repo-attribution");
  });

  it("records the corrected containment as observed, not inferred", () => {
    const rel = RELATIONS.find((r) => r.to === "repo.onsite-hero" && r.kind === "contains");
    expect(rel?.from).toBe("product.atlas");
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
