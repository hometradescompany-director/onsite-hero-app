import { describe, expect, it } from "vitest";
import { FEDERATION_REGISTRY } from "../federation";
import {
  CORE_CONSTELLATION,
  CORE_REPOSITORY_OBSERVATIONS,
  buildCoreConstellation,
  coreConstellationSummary,
  findCoreStars,
} from "../core-constellation";

describe("Software Hub core constellation", () => {
  it("projects every federation declaration and repository observation exactly once", () => {
    const expectedIds = new Set([
      ...CORE_REPOSITORY_OBSERVATIONS.map((item) => item.softwareId),
      ...FEDERATION_REGISTRY.map((item) => item.softwareId),
    ]);

    expect(CORE_CONSTELLATION).toHaveLength(expectedIds.size);
    expect(new Set(CORE_CONSTELLATION.map((item) => item.id)).size).toBe(
      CORE_CONSTELLATION.length,
    );
  });

  it("reconciles known Atlas and HomeFlow embodiments", () => {
    expect(CORE_CONSTELLATION.find((star) => star.softwareId === "atlas")?.standing).toBe(
      "reconciled",
    );
    expect(
      CORE_CONSTELLATION.find((star) => star.softwareId === "homeflow")?.standing,
    ).toBe("reconciled");
  });

  it("reconciles every currently observed repository embodiment", () => {
    const repositoryIds = CORE_REPOSITORY_OBSERVATIONS.map((item) => item.softwareId);
    for (const softwareId of repositoryIds) {
      expect(
        CORE_CONSTELLATION.find((star) => star.softwareId === softwareId)?.standing,
        softwareId,
      ).toBe("reconciled");
    }
  });

  it("keeps declared identities visible when no repository is observed", () => {
    const aliceChess = CORE_CONSTELLATION.find(
      (star) => star.softwareId === "alice-chess",
    );

    expect(aliceChess?.standing).toBe("federation_only");
    expect(aliceChess?.absences[0]).toContain("cannot-locate");
  });

  it("supports specific lookup without mutating canonical registries", () => {
    expect(findCoreStars("diamond").map((star) => star.softwareId)).toContain(
      "diamond-security-suite",
    );
    expect(findCoreStars("media-forge").map((star) => star.softwareId)).toContain(
      "world-weaver",
    );
    expect(findCoreStars("swarm").map((star) => star.softwareId)).toEqual([
      "swarm-home-hub",
    ]);
  });

  it("reports the unresolved circumference from the same projection", () => {
    const summary = coreConstellationSummary(buildCoreConstellation());
    expect(summary.total).toBe(CORE_CONSTELLATION.length);
    expect(summary.reconciled + summary.unresolved).toBe(summary.total);
    expect(summary.repositoryOnly).toBe(0);
    expect(summary.federationOnly).toBeGreaterThan(0);
  });
});
