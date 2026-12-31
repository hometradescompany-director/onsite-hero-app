// Every module on disk must appear on the Atlas Home map — from the generated
// inventory, never from a hand-kept list — and the map must not overstate it.
import { describe, expect, it } from "vitest";
import { INVENTORY_NODES, INVENTORY_SURFACES } from "../../generated/module-inventory";
import { SUBSYSTEM_MAP } from "../../subsystem-map";
import { buildAtlasHome, moduleObjects } from "../model.server";
import { PILLAR_ORDER } from "../model";
import { layoutAtlasSpace, SPACE } from "../spatial";

const model = buildAtlasHome();
const modules = model.objects.filter((o) => o.kind === "module");
const BUILDING_PATHS = [
  "src/modules/software",
  "src/modules/diamond",
  "src/modules/cosmos",
  "src/modules/registry",
  "src/modules/gateway",
  "src/cropzero",
  "src/witness",
];

describe("Atlas Home — modules from the repository inventory", () => {
  it("shows every observed module exactly once", () => {
    const expected = INVENTORY_NODES.map((n) => n.path).filter(
      (p) => p !== "src/atlas" && !BUILDING_PATHS.includes(p),
    );
    expect(modules.map((m) => m.id).sort()).toEqual(expected.map((p) => `module:${p}`).sort());
    expect(new Set(model.objects.map((o) => o.id)).size).toBe(model.objects.length);
    expect(moduleObjects()).toHaveLength(expected.length);
  });

  it("only offers a destination that was observed as a page route", () => {
    const seen = new Map(INVENTORY_SURFACES.map((s) => [s.path, s.surface]));
    for (const m of modules) {
      const surface = seen.get(m.id.replace("module:", "")) ?? null;
      expect(m.to ?? null).toBe(surface);
      if (m.to) expect(m.to).not.toContain("$");
    }
  });

  it("never reports an incubating or screenless module as live", () => {
    const byPath = new Map(SUBSYSTEM_MAP.map((s) => [s.path, s]));
    for (const m of modules) {
      const s = byPath.get(m.id.replace("module:", ""))!;
      if (s.klass === "D" || s.klass === "E" || !m.to) {
        expect(m.standing).not.toBe("live-registered");
        expect(m.absence).toBeDefined();
      }
    }
  });

  it("reads the pillar from the subsystem map and keeps unset pillars unset", () => {
    const byPath = new Map(SUBSYSTEM_MAP.map((s) => [s.path, s]));
    for (const m of modules) {
      expect(m.pillar).toBe(byPath.get(m.id.replace("module:", ""))!.spineLayer);
    }
  });

  it("adds no signal of its own", () => {
    expect(model.signals.some((s) => s.objectId.startsWith("module:"))).toBe(false);
  });

  it("lays modules out in pillar arcs inside the map, without overlap", () => {
    const space = layoutAtlasSpace(model);
    const placed = space.bodies.filter((b) => b.object.kind === "module");
    expect(placed).toHaveLength(modules.length);
    expect(space.sectors.reduce((n, s) => n + s.count, 0)).toBe(modules.length);
    expect(space.sectors.map((s) => s.pillar)).toEqual(
      PILLAR_ORDER.filter((p) => space.sectors.some((s) => s.pillar === p)),
    );
    for (const b of space.bodies) {
      expect(b.x - b.r).toBeGreaterThanOrEqual(0);
      expect(b.x + b.r).toBeLessThanOrEqual(SPACE);
    }
    for (let i = 0; i < space.bodies.length; i += 1) {
      for (let j = i + 1; j < space.bodies.length; j += 1) {
        const a = space.bodies[i]!;
        const c = space.bodies[j]!;
        expect(Math.hypot(a.x - c.x, a.y - c.y)).toBeGreaterThan(a.r + c.r);
      }
    }
  });
});
