import { describe, expect, it } from "vitest";
import { buildAtlasHome } from "../model.server";
import {
  SPACE_CENTER,
  layoutAtlasSpace,
  neighbourOf,
  starfield,
  surveySpace,
} from "../spatial";

const model = buildAtlasHome();
const space = layoutAtlasSpace(model);

describe("atlas spatial layout", () => {
  it("places every hub, domain and building, and nothing else", () => {
    const placeable = model.objects.filter((o) => o.kind !== "atlas");
    expect(space.bodies).toHaveLength(placeable.length);
    for (const b of space.bodies) {
      expect(model.objects.some((o) => o.id === b.object.id)).toBe(true);
    }
  });

  it("is deterministic", () => {
    const again = layoutAtlasSpace(buildAtlasHome());
    expect(again.bodies.map((b) => [b.object.id, b.x, b.y])).toEqual(
      space.bodies.map((b) => [b.object.id, b.x, b.y]),
    );
    expect(starfield(20)).toEqual(starfield(20));
  });

  it("draws containment from the root only, never invented relations", () => {
    for (const e of space.edges) {
      expect(e.kind).toBe("contains");
      expect(e.fromId).toBe("atlas");
    }
  });

  it("reads luminosity from declared standing, never from signals", () => {
    for (const b of space.bodies) {
      if (b.object.standing === "live-registered") expect(b.luminosity).toBe("bright");
      if (b.object.standing === "projected-or-derived") expect(b.luminosity).toBe("dim");
    }
  });

  it("attaches only signals declared against that object", () => {
    for (const b of space.bodies) {
      for (const s of b.signals) expect(s.objectId).toBe(b.object.id);
    }
  });

  it("keeps bodies off the core and on their ring", () => {
    for (const b of space.bodies) {
      const dx = b.x - SPACE_CENTER;
      const dy = (b.y - SPACE_CENTER) / 0.74;
      expect(Math.round(Math.hypot(dx, dy))).toBe(Math.round(b.ring.radius));
    }
  });

  it("traverses rings without leaving the map", () => {
    const first = space.bodies[0].object.id;
    expect(neighbourOf(space, first, "next")).not.toBe(null);
    expect(neighbourOf(space, first, "in")).toBe(null); // hubs are the innermost ring
    const survey = surveySpace(space);
    expect(survey.bright + survey.lit + survey.dim + survey.dark).toBe(space.bodies.length);
  });
});
