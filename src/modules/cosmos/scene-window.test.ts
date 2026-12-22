import { describe, expect, it } from "vitest";
import type { CosmosNode } from "./types";
import {
  layoutSceneBodies,
  projectSceneCandidates,
  projectSceneWindow,
  sceneLodForScale,
  worldBoundsForCamera,
} from "./scene-window";

function child(id: string, luminosity: CosmosNode["luminosity"] = "bright"): CosmosNode {
  return {
    id,
    kind: "star",
    label: id,
    blurb: id,
    source: "test",
    luminosity,
    mass: 1,
    children: [],
  };
}

const focus: CosmosNode = {
  id: "universe:test",
  kind: "universe",
  label: "Test",
  blurb: "Test",
  source: "test",
  luminosity: "bright",
  mass: 2,
  children: Array.from({ length: 180 }, (_, index) =>
    child(`star:${index}`, index % 3 === 0 ? "bright" : "lit"),
  ),
};

describe("Cosmos scene-window projection", () => {
  it("bounds rendered bodies independently of universe size", () => {
    const scene = projectSceneWindow(focus, {
      bounds: { minX: -1000, minY: -1000, maxX: 2000, maxY: 2000 },
      scale: 1,
      maxBodies: 24,
      overscan: 0,
    });

    expect(scene.candidateCount).toBe(180);
    expect(scene.bodies).toHaveLength(24);
    expect(scene.omittedByBudget).toBe(156);
  });

  it("keeps the selected body inspectable even outside the visible frame", () => {
    const bodies = layoutSceneBodies(focus);
    const selected = bodies.at(-1)!;

    const scene = projectSceneWindow(focus, {
      bounds: { minX: 430, minY: 430, maxX: 470, maxY: 470 },
      scale: 2.4,
      maxBodies: 8,
      overscan: 0,
      selectedId: selected.node.id,
    });

    expect(scene.bodies.some((body) => body.node.id === selected.node.id)).toBe(true);
  });

  it("accepts a source-neutral candidate packet without a CosmosNode tree", () => {
    const bodies = layoutSceneBodies(focus).slice(0, 3);
    const scene = projectSceneCandidates(
      {
        focusId: "universe:remote",
        bodies,
        upstreamOmittedOutOfBounds: 997,
      },
      {
        bounds: { minX: -1000, minY: -1000, maxX: 2000, maxY: 2000 },
        scale: 1,
        maxBodies: 2,
        overscan: 0,
      },
    );

    expect(scene.focusId).toBe("universe:remote");
    expect(scene.candidateCount).toBe(1000);
    expect(scene.bodies).toHaveLength(2);
    expect(scene.omittedOutOfBounds).toBe(997);
    expect(scene.omittedByBudget).toBe(1);
  });

  it("derives presentation detail from effective scale only", () => {
    expect(sceneLodForScale(0.5)).toBe("overview");
    expect(sceneLodForScale(1)).toBe("standard");
    expect(sceneLodForScale(3)).toBe("detail");
  });

  it("inverts the camera transform into a bounded world window", () => {
    expect(
      worldBoundsForCamera({
        viewMinX: 0,
        viewMinY: 0,
        viewWidth: 900,
        viewHeight: 900,
        offsetX: 0,
        offsetY: 0,
        scale: 1,
      }),
    ).toEqual({ minX: 0, minY: 0, maxX: 900, maxY: 900 });
  });
});
