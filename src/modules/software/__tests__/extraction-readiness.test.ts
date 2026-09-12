import { describe, expect, it } from "vitest";
import {
  EXTRACTION_NO_CLAIMS,
  EXTRACTION_READINESS,
  UNKNOWN,
  type ExtractionReadiness,
} from "../extraction-readiness";

const FIELDS: (keyof ExtractionReadiness)[] = [
  "boundedIdentity",
  "sourceDirectories",
  "canonicalTruthOwners",
  "databaseOwnership",
  "authOwnership",
  "contractsConsumedFromAtlas",
  "contractsExposedBackToAtlas",
  "eventProducers",
  "eventConsumers",
  "provenanceDependencies",
  "uiDependencies",
  "runtimeDependencies",
  "lovableProjectRelationship",
  "githubRepositoryEvidence",
  "deploymentEvidence",
  "blockersToIndependentOperation",
  "candidateFutureRepoName",
  "extractionRiskScore",
  "rollbackStrategy",
  "minimumConditionForSafeExtraction",
];

describe("extraction readiness", () => {
  it("covers all three systems against all twenty fields", () => {
    expect(Object.keys(EXTRACTION_READINESS).sort()).toEqual(["diamond", "homeflow", "hubs"]);
    for (const entry of Object.values(EXTRACTION_READINESS)) {
      expect(FIELDS.length).toBe(20);
      for (const field of FIELDS) {
        const value = entry[field];
        expect(value).toBeDefined();
        if (Array.isArray(value)) expect(value.length).toBeGreaterThan(0);
        else expect(String(value).trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("records the directly observed HomeFlow repository and preserves the failed search as historical", () => {
    const hf = EXTRACTION_READINESS.homeflow;
    expect(hf.githubRepositoryEvidence).toContain("hometradescompany-director/homeflow");
    expect(hf.githubRepositoryEvidence).toContain("historical");
    expect(hf.deploymentEvidence).toContain("typed absence");
  });

  it("keeps unproven repository evidence as a typed absence, not a denial", () => {
    expect(EXTRACTION_READINESS.hubs.githubRepositoryEvidence).toBe(UNKNOWN);
  });

  it("records the directly observed Diamond repository as current evidence", () => {
    const d = EXTRACTION_READINESS.diamond;
    expect(d.githubRepositoryEvidence).not.toBe(UNKNOWN);
    expect(d.githubRepositoryEvidence).toContain("hometradescompany-director/diamond-security-suite");
    expect(d.githubRepositoryEvidence).toContain("1364813057");
    expect(d.githubRepositoryEvidence).toContain("historical");
  });

  it("does not let the Diamond repository imply a Lovable project or a deployment", () => {
    const d = EXTRACTION_READINESS.diamond;
    expect(d.lovableProjectRelationship).toMatch(/typed absence/i);
    expect(d.deploymentEvidence).toMatch(/typed absence/i);
  });

  it("keeps the deferred Diamond successor out of any extraction", () => {
    const d = EXTRACTION_READINESS.diamond;
    expect(d.boundedIdentity).toContain("seed.diamond-runtime-expansion");
    expect(d.blockersToIndependentOperation.join(" ")).toContain("deferred");
  });

  it("states plainly that readiness is not permission", () => {
    expect(EXTRACTION_NO_CLAIMS.join(" ")).toContain("never a permission");
    expect(EXTRACTION_NO_CLAIMS.join(" ")).toContain("Canonical truth ownership is unchanged");
  });
});
