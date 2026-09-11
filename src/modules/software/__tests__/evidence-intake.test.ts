import { describe, expect, it } from "vitest";

import {
  EVIDENCE_GAPS,
  GITHUB_TYPED_ABSENCE_HISTORICAL,
  HOMEFLOW_OBSERVED,
  OBSERVED_DEFAULTS,
  PUBLICATION_LIMITATION,
  REPOSITORY_QUALIFICATION,
  draftDeclaration,
  gapById,
  validateDraft,
  withObservedDefaults,
} from "../evidence-intake";
import { PRODUCTS, REPOSITORIES } from "../registry";

describe("HomeFlow observed evidence — defaults, never canon", () => {
  it("pre-fills both gaps from current observation", () => {
    const repo = withObservedDefaults("homeflow.repository", undefined);
    expect(repo.provider).toBe("GitHub");
    expect(repo.url).toBe("https://github.com/hometradescompany-director/homeflow.git");
    expect(validateDraft(gapById("homeflow.repository")!, repo).kind).toBe("complete");

    const dep = withObservedDefaults("homeflow.deployment", undefined);
    expect(dep.version).toBe("280aaee9ccbb7794b9cad7fe7b70f4b0e00b2093");
    expect(dep.url).toBe(HOMEFLOW_OBSERVED.previewUrl);
    expect(validateDraft(gapById("homeflow.deployment")!, dep).kind).toBe("complete");
  });

  it("carries the observed default branch and stays a draft", () => {
    expect(OBSERVED_DEFAULTS["homeflow.repository"].defaultBranch).toBe("main");
    const text = draftDeclaration(
      gapById("homeflow.repository")!,
      withObservedDefaults("homeflow.repository", undefined),
      "2026-09-11",
    );
    expect(text).toContain("defaultBranch: main");
    expect(text).toContain("DRAFT — not canonical");
  });

  it("lets an existing user-entered draft win over the observed default", () => {
    const merged = withObservedDefaults("homeflow.repository", { provider: "GitLab" });
    expect(merged.provider).toBe("GitLab");
    expect(merged.url).toBe("https://github.com/hometradescompany-director/homeflow.git");
  });

  it("keeps a deliberately cleared field cleared", () => {
    expect(withObservedDefaults("homeflow.repository", { url: "" }).url).toBe("");
  });

  it("declares every observed URL as a full http(s) URL", () => {
    for (const values of Object.values(OBSERVED_DEFAULTS)) {
      if (values.url) expect(values.url).toMatch(/^https:\/\/\S+\.\S+/);
    }
  });

  it("records the unpublished limitation and keeps the old search as history only", () => {
    expect(HOMEFLOW_OBSERVED.published).toBe(false);
    expect(PUBLICATION_LIMITATION).toContain("unpublished");
    expect(GITHUB_TYPED_ABSENCE_HISTORICAL).toBe("searched with no adequate match");
    expect(REPOSITORY_QUALIFICATION).toContain("can never satisfy a Git remote");
    expect(REPOSITORY_QUALIFICATION).toContain("hometradescompany-director/homeflow");
  });
});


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
