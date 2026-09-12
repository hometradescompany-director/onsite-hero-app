// Correction 2 — Diamond repository evidence is current, and bounded by it.
import { describe, expect, it } from "vitest";
import {
  DIAMOND_GITHUB_OBSERVATION,
  DIAMOND_HISTORICAL_ABSENCES,
  diamondEvidence,
  diamondUnwitnessedObservations,
} from "../diamond-evidence";

const p = diamondEvidence();

describe("Diamond repository evidence", () => {
  it("records the observed repository as current evidence", () => {
    expect(p.standaloneRepository.standing).toBe("observed");
    expect(p.repositoryIdentity.value).toBe(
      "https://github.com/hometradescompany-director/diamond-security-suite.git",
    );
    expect(DIAMOND_GITHUB_OBSERVATION.repositoryId).toBe(1364813057);
    expect(DIAMOND_GITHUB_OBSERVATION.defaultBranch).toBe("main");
    expect(DIAMOND_GITHUB_OBSERVATION.visibility).toBe("private");
    expect(diamondUnwitnessedObservations()).toEqual([]);
  });

  it("preserves the older missing / no-match observations as historical", () => {
    expect(DIAMOND_HISTORICAL_ABSENCES.length).toBeGreaterThanOrEqual(2);
    for (const h of DIAMOND_HISTORICAL_ABSENCES) {
      expect(h.outcome).toBe("no_adequate_match");
      expect(h.supersededBy).toContain("2026-09-11");
      expect(h.note.length).toBeGreaterThan(20);
    }
  });

  it("does not let repository existence imply a Lovable embodiment", () => {
    expect(p.lovableProject.standing).toBe("absent");
    expect(p.lovableProject.value).toBeNull();
    expect(p.lovableProject.note).toMatch(/does not imply a Lovable project/i);
  });

  it("does not let repository existence imply a deployment", () => {
    expect(p.deployment.standing).toBe("absent");
    expect(p.repositoryGrantsNothing.join(" ")).toContain("Implies no deployment");
    expect(p.repositoryGrantsNothing.join(" ")).toContain("Implies no production readiness");
  });

  it("keeps the bounded interface and the deferred successor distinct", () => {
    expect(p.boundedInterfaceInAtlas.value).toContain("src/modules/diamond");
    expect(p.deferredSuccessor.value).toContain("seed.diamond-runtime-expansion");
    expect(p.deferredSuccessor.value).toContain("deferred");
    expect(p.boundedInterfaceInAtlas.id).not.toBe(p.deferredSuccessor.id);
  });

  it("grants nothing: readiness and existence are not permission", () => {
    const grants = p.repositoryGrantsNothing.join(" ");
    expect(grants).toContain("Does not promote seed.diamond-runtime-expansion");
    expect(grants).toContain("Grants no runtime authority");
    expect(grants).toContain("autonomous scheduling");
    expect(grants).toContain("third-party targets");
    expect(grants).toContain("defensive-operation ceiling");
    expect(grants).toContain("Threshold Guardian");
    expect(p.noClaims.join(" ")).toContain("never a permission");
  });

  it("keeps the lineage claim declared, since repository contents were not inspected", () => {
    expect(p.sourceLineage.standing).toBe("declared");
    expect(p.noClaims.join(" ")).toContain("Repository contents were not inspected");
  });
});
