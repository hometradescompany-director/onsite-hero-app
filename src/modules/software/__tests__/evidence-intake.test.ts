import { describe, expect, it } from "vitest";

import {
  EVIDENCE_GAPS,
  draftDeclaration,
  gapById,
  validateDraft,
} from "../evidence-intake";
import { PRODUCTS, REPOSITORIES } from "../registry";

describe("HomeFlow evidence intake — declares the gap, never fills it", () => {
  it("names both HomeFlow gaps with an exact missing declaration and an existing route", () => {
    expect(EVIDENCE_GAPS).toHaveLength(2);
    for (const g of EVIDENCE_GAPS) {
      expect(g.missing.length).toBeGreaterThan(10);
      expect(g.absenceSource).toContain("src/modules/software/registry.ts");
      expect(g.inspectionRoute.startsWith("/more/software/")).toBe(true);
      expect(g.fields.some((f) => f.key === "witnessedBy" && f.required)).toBe(true);
    }
  });

  it("leaves the canonical HomeFlow absences untouched", () => {
    const repo = REPOSITORIES.find((r) => r.id === "repo.homeflow")!;
    expect(repo.provider.kind).not.toBe("known");
    expect(repo.url.kind).not.toBe("known");
    const product = PRODUCTS.find((p) => p.id === "product.homeflow")!;
    expect(product.health.deployment).toBe("unknown");
  });
});

describe("HomeFlow evidence intake — draft validation", () => {
  const repoGap = gapById("homeflow.repository")!;

  it("reports an empty draft as empty, listing every required absence", () => {
    const state = validateDraft(repoGap, {});
    expect(state.kind).toBe("empty");
    expect(state.issues.map((i) => i.fieldKey).sort()).toEqual(["provider", "url", "witnessedBy"]);
  });

  it("refuses a malformed URL rather than accepting it", () => {
    const state = validateDraft(repoGap, { provider: "GitHub", url: "github/x", witnessedBy: "JC" });
    expect(state.kind).toBe("incomplete");
    expect(state.issues[0]!.reason).toContain("full http(s) URL");
  });

  it("marks a well-formed draft complete without resolving anything", () => {
    const state = validateDraft(repoGap, {
      provider: "GitHub",
      url: "https://github.com/example/homeflow",
      witnessedBy: "Jarrod Cobb, observed 2026-09-09",
    });
    expect(state.kind).toBe("complete");
    const text = draftDeclaration(repoGap, { provider: "GitHub" }, "2026-09-09");
    expect(text).toContain("DRAFT — not canonical");
    expect(text).toContain("url: (absent — not declared)");
  });

  it("treats a blank optional field as an absence, never as a value", () => {
    const text = draftDeclaration(gapById("homeflow.deployment")!, { environment: "production" }, "2026-09-09");
    expect(text).toContain("version: (absent — not declared)");
    expect(text).not.toContain("version: unknown");
  });
});
