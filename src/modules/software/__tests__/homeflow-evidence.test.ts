import { describe, expect, it } from "vitest";
import {
  HISTORICAL_SEARCHES,
  HOMEFLOW_GITHUB_OBSERVATION,
  LOVABLE_URL_IS_NOT_A_GIT_REMOTE,
  homeflowEvidence,
  observedFacts,
  satisfiesGitRemote,
  unwitnessedObservations,
} from "../homeflow-evidence";
import { OBSERVED_DEFAULTS, withObservedDefaults } from "../evidence-intake";

describe("HomeFlow canonical evidence projection", () => {
  const p = homeflowEvidence();

  it("records repository identity as directly observed", () => {
    expect(p.repositoryIdentity.standing).toBe("observed");
    expect(p.repositoryIdentity.value).toContain("hometradescompany-director/homeflow");
    expect(p.repositoryIdentity.value).toContain("1362078936");
  });

  it("records the GitHub remote and default branch", () => {
    expect(p.gitRemote.value).toBe("https://github.com/hometradescompany-director/homeflow.git");
    expect(p.gitRemote.at).toBe("2026-09-11");
    expect(p.defaultBranch.value).toBe("main");
  });

  it("records the Lovable project/source separately from the remote", () => {
    expect(p.lovableSource.value).toContain("lovable.dev/projects/bf557339");
    expect(p.lovableSource.id).not.toBe(p.gitRemote.id);
  });

  it("records the preview deployment embodiment and its unpublished limitation", () => {
    expect(p.deployment.standing).toBe("observed");
    expect(p.deployment.note).toMatch(/unpublished/i);
  });

  it("keeps production deployment a typed absence", () => {
    expect(p.productionDeployment.standing).toBe("absent");
    expect(p.productionDeployment.value).toBeNull();
    expect(p.absences.map((a) => a.id)).toContain("homeflow.deployment.production");
  });

  it("separates observed from declared standing and witnesses every observation", () => {
    expect(observedFacts().length).toBeGreaterThanOrEqual(5);
    expect(unwitnessedObservations()).toEqual([]);
  });

  it("preserves historical failed searches separately and marks them superseded", () => {
    expect(HISTORICAL_SEARCHES.length).toBeGreaterThan(0);
    for (const h of HISTORICAL_SEARCHES) {
      expect(h.outcome).toBe("no_adequate_match");
      expect(h.supersededBy).toContain("2026-09-11");
    }
    // History must not be re-presented as a current fact.
    expect(p.gitRemote.value).not.toContain("no adequate match");
  });

  it("refuses a Lovable URL as a Git remote", () => {
    expect(satisfiesGitRemote(HOMEFLOW_GITHUB_OBSERVATION.cloneUrl)).toBe(true);
    expect(satisfiesGitRemote("https://lovable.dev/projects/bf557339-512f-4d4a-bd60-035578465ed6")).toBe(false);
    expect(satisfiesGitRemote("https://id-preview--bf557339.lovable.app")).toBe(false);
    expect(LOVABLE_URL_IS_NOT_A_GIT_REMOTE).toMatch(/cannot be cloned/i);
  });

  it("represents both the standalone and the embedded boundary", () => {
    expect(p.boundary.standalone).toMatch(/sovereign/i);
    expect(p.boundary.embedded).toMatch(/nested presence/i);
    expect(p.boundary.homeflowOwns).toContain("Product and domain truth");
    expect(p.boundary.atlasOwns.join(" ")).toMatch(/federation declaration/i);
    expect(p.boundary.crossesBoundary.join(" ")).toMatch(/pseudonymous/i);
  });

  it("claims no mutation, sync or resolution", () => {
    expect(p.noClaims.join(" ")).toMatch(/no repository was created/i);
    expect(p.noClaims.join(" ")).toMatch(/does not resolve/i);
  });
});

describe("evidence intake defaults follow current observation", () => {
  it("defaults the repository draft to the observed GitHub remote", () => {
    const d = OBSERVED_DEFAULTS["homeflow.repository"];
    expect(d.provider).toBe("GitHub");
    expect(d.url).toBe(HOMEFLOW_GITHUB_OBSERVATION.cloneUrl);
    expect(d.defaultBranch).toBe("main");
  });

  it("still lets an existing steward draft win", () => {
    const merged = withObservedDefaults("homeflow.repository", { url: "https://example.com/x.git" });
    expect(merged.url).toBe("https://example.com/x.git");
    expect(merged.provider).toBe("GitHub");
  });
});
