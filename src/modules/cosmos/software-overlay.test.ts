import { describe, expect, it } from "vitest";
import { buildSoftwareConstellationCosmos } from "./software-overlay";
import type { CoreStar } from "@/modules/software/core-constellation";

const stars: CoreStar[] = [
  {
    id: "star.alpha",
    displayName: "Alpha",
    standing: "reconciled",
    softwareId: "alpha",
    repositoryFullName: "example/alpha",
    truthOwner: "alpha",
    edgeState: "mounted",
    evidence: ["repo observation"],
    absences: [],
  },
  {
    id: "star.beta",
    displayName: "Beta",
    standing: "repository_only",
    softwareId: "beta",
    repositoryFullName: "example/beta",
    evidence: ["repo observation"],
    absences: ["federation declaration: not-yet-declared"],
  },
  {
    id: "star.gamma",
    displayName: "Gamma",
    standing: "federation_only",
    softwareId: "gamma",
    truthOwner: "gamma",
    evidence: ["federation declaration"],
    absences: ["repository embodiment: cannot-locate"],
  },
];

describe("software constellation Cosmos lens", () => {
  it("projects every Core Constellation identity exactly once without inventing bodies", () => {
    const map = buildSoftwareConstellationCosmos(stars);

    expect(map.universe.id).toBe("universe:software-constellation");
    expect(map.universe.children.map((node) => node.id)).toEqual([
      "star:alpha",
      "star:beta",
      "star:gamma",
    ]);
    expect(new Set(map.universe.children.map((node) => node.id)).size).toBe(stars.length);
    expect(map.constellations).toEqual([]);
  });

  it("maps reconciliation standing to evidence luminosity rather than runtime health", () => {
    const map = buildSoftwareConstellationCosmos(stars);
    const light = Object.fromEntries(
      map.universe.children.map((node) => [node.id, node.luminosity]),
    );

    expect(light).toEqual({
      "star:alpha": "bright",
      "star:beta": "lit",
      "star:gamma": "dark",
    });
  });

  it("preserves repository and truth-owner provenance in the projected source", () => {
    const map = buildSoftwareConstellationCosmos(stars);
    const alpha = map.universe.children.find((node) => node.id === "star:alpha");
    const gamma = map.universe.children.find((node) => node.id === "star:gamma");

    expect(alpha?.source).toContain("repository example/alpha");
    expect(alpha?.source).toContain("truth owner alpha");
    expect(gamma?.source).toContain("repository embodiment cannot-locate");
  });
});
