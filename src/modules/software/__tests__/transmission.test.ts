import { describe, expect, it } from "vitest";
import {
  CHANNELS,
  assessInfluence,
  assessPattern,
  exceedsCeiling,
  findTransmissionRoutes,
  gateAttribution,
  gateHypothesis,
} from "../transmission";
import { ATTRIBUTIONS, HYPOTHESES, PATTERNS, hypothesisById } from "../causality";
import { RELATIONS } from "../registry";

describe("documented channels", () => {
  it("derives channels only from declared substrate", () => {
    expect(CHANNELS.length).toBeGreaterThan(0);
    for (const c of CHANNELS) {
      expect(c.fromId).toBeTruthy();
      expect(c.toId).toBeTruthy();
      expect(c.description.length).toBeGreaterThan(0);
    }
  });

  it("never treats governance as transmission", () => {
    const governed = RELATIONS.filter((r) => r.kind === "governed-by");
    expect(governed.length).toBeGreaterThan(0);
    for (const g of governed) {
      expect(
        CHANNELS.some(
          (c) =>
            c.substrate === "relation" &&
            ((c.fromId === g.from && c.toId === g.to) || (c.fromId === g.to && c.toId === g.from)),
        ),
      ).toBe(false);
    }
  });
});

describe("route discovery", () => {
  it("finds a route across documented dependency substrate", () => {
    const routes = findTransmissionRoutes("repo.atlas", "dep.github");
    expect(routes.length).toBeGreaterThan(0);
    expect(routes[0]!.demonstrated).toBe(true);
  });

  it("returns no route for an undeclared external actor", () => {
    expect(findTransmissionRoutes("external.unrelated-platform", "repo.atlas")).toHaveLength(0);
  });

  it("refuses self-routes and empty ids", () => {
    expect(findTransmissionRoutes("repo.atlas", "repo.atlas")).toHaveLength(0);
    expect(findTransmissionRoutes("", "repo.atlas")).toHaveLength(0);
  });
});

describe("the influence gate", () => {
  it("passes records that claim no influence", () => {
    const a = assessInfluence(undefined);
    expect(a.verdict).toBe("not-an-influence-claim");
    expect(a.admissibleCeiling).toBe("causally-demonstrated");
  });

  it("withholds influence when no documented path exists, and asks the question", () => {
    const a = assessInfluence({ actorId: "external.unrelated-platform", artifactId: "repo.atlas" });
    expect(a.verdict).toBe("withheld-no-path");
    expect(a.admissibleCeiling).toBe("correlated");
    expect(a.derivedPaths).toHaveLength(0);
    expect(a.question).toBeTruthy();
  });

  it("permits inference where the substrate demonstrates a route", () => {
    const a = assessInfluence({ actorId: "agent.lovable", artifactId: "repo.atlas" });
    expect(a.verdict).toBe("path-demonstrated");
    expect(a.derivedPaths.length).toBeGreaterThan(0);
  });

  it("caps a route whose substrate is only mocked", () => {
    const a = assessInfluence({ actorId: "agent.copilot", artifactId: "repo.onsite-hero" });
    expect(a.verdict).toBe("path-undemonstrated");
    expect(a.admissibleCeiling).toBe("plausibly-linked");
  });

  it("lowers strength but never raises it", () => {
    expect(exceedsCeiling("strongly-supported", "correlated")).toBe(true);
    expect(exceedsCeiling("recorded", "correlated")).toBe(false);

    for (const h of HYPOTHESES) {
      const g = gateHypothesis(h);
      expect(exceedsCeiling(g.gatedStrength, g.assessment.admissibleCeiling)).toBe(false);
      expect(exceedsCeiling(g.gatedStrength, h.strength)).toBe(false);
    }
  });

  it("holds every attribution at or below its admissible ceiling", () => {
    for (const a of ATTRIBUTIONS) {
      const g = gateAttribution(a, hypothesisById(a.hypothesisId));
      expect(exceedsCeiling(g.gatedStrength, g.assessment.admissibleCeiling)).toBe(false);
    }
  });

  it("keeps resemblance-only patterns unattributed", () => {
    for (const p of PATTERNS) {
      const a = assessPattern(p);
      if (a.verdict === "withheld-no-path") expect(p.attributionId).toBeUndefined();
    }
  });
});
