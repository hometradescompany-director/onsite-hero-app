// Correction 4 — four custody observations, recorded separately, gap preserved.
import { describe, expect, it } from "vitest";
import {
  CUSTODY_GAP_STATEMENT,
  CUSTODY_NO_CLAIMS,
  CUSTODY_OBSERVATIONS,
  CUSTODY_RELATIONS,
  currentObservations,
  observationsBySurface,
  unknownGaps,
} from "../custody-observations";
import { CUSTODY_SNAPSHOT } from "../github-mirror/custody";

describe("custody observations", () => {
  it("records all four observations separately, each with surface, instant and witness", () => {
    expect(CUSTODY_OBSERVATIONS).toHaveLength(4);
    const ids = new Set(CUSTODY_OBSERVATIONS.map((o) => o.id));
    expect(ids.size).toBe(4);
    for (const o of CUSTODY_OBSERVATIONS) {
      expect(o.surface).toMatch(/^(git_repository|lovable_project_api)$/);
      expect(o.commit).toMatch(/^[0-9a-f]{40}$/);
      expect(o.observedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(o.witness.length).toBeGreaterThan(5);
    }
  });

  it("carries the exact four commit identifiers named in the pass", () => {
    const commits = CUSTODY_OBSERVATIONS.map((o) => o.commit);
    expect(commits).toContain("f278c0a68c09bec13b7889e61ff7b7873d60e782");
    expect(commits).toContain("e62818b5c355f453ba8123918499873b12da3ea0");
    expect(commits).toContain("5590a94548b1e2e7c1bdd7982e892cf72e3db4cd");
    expect(observationsBySurface("git_repository")).toHaveLength(2);
    expect(observationsBySurface("lovable_project_api")).toHaveLength(2);
  });

  it("marks the earlier Lovable observation historical, not current", () => {
    const earlier = CUSTODY_OBSERVATIONS.find((o) => o.commit.startsWith("5590a94"))!;
    expect(earlier.standing).toBe("historical");
    expect(currentObservations().map((o) => o.id)).not.toContain(earlier.id);
    expect(currentObservations()).toHaveLength(2);
  });

  it("keeps the cross-surface relationship a typed unknown gap", () => {
    expect(unknownGaps().length).toBeGreaterThan(0);
    expect(CUSTODY_GAP_STATEMENT).toContain("typed unknown gap");
    expect(CUSTODY_GAP_STATEMENT).toContain("Nothing here asserts");
  });

  it("does not read identifier equality as proven transformation", () => {
    const eq = CUSTODY_RELATIONS.find((r) => r.relation === "same_commit_identifier")!;
    expect(eq.basis).toContain("not itself proof");
    expect(CUSTODY_NO_CLAIMS.join(" ")).toContain("No tree hash comparison");
    expect(CUSTODY_NO_CLAIMS.join(" ")).toContain("never as equivalence");
  });

  it("leaves the immutable 2026-08-29 custody snapshot untouched", () => {
    expect(CUSTODY_SNAPSHOT.commit).toBe("da09f23d97fd6e8c9b43c34b412ba5e9fb955584");
    expect(CUSTODY_SNAPSHOT.fileCount).toBe(1309);
    const advanced = CUSTODY_OBSERVATIONS.some((o) => o.commit === CUSTODY_SNAPSHOT.commit);
    expect(advanced).toBe(false);
  });
});
