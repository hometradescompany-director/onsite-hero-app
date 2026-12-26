import { describe, expect, it } from "vitest";
import { buildAtlasHome } from "../model.server";
import { layoutAtlasSpace } from "../spatial";
import {
  ATTENTION_SOURCES,
  DEFAULT_LAYERS,
  SIGNAL_TONES,
  applyLayers,
  bodySources,
  bodyVisible,
  effectiveLuminosity,
  layersActive,
  normaliseLayers,
} from "../layers";
import {
  MAX_ZOOM,
  MIN_ZOOM,
  defaultCamera,
  reconcileCamera,
  sanitiseCamera,
} from "../camera";

const model = buildAtlasHome();
const space = layoutAtlasSpace(model);

describe("atlas map layers", () => {
  it("shows everything by default and reports nothing withheld", () => {
    const out = applyLayers(space, DEFAULT_LAYERS);
    expect(out.bodies).toHaveLength(space.bodies.length);
    expect(out.hiddenBodies).toBe(0);
    expect(out.hiddenEdges).toBe(0);
    expect(layersActive(DEFAULT_LAYERS)).toBe(false);
  });

  it("only ever hides declared bodies, never invents one", () => {
    const layers = { ...DEFAULT_LAYERS, showQuiet: false };
    const out = applyLayers(space, layers);
    expect(out.bodies.length).toBeLessThanOrEqual(space.bodies.length);
    for (const b of out.bodies) {
      expect(space.bodies).toContain(b);
      expect(b.signals.length).toBeGreaterThan(0);
    }
    expect(out.hiddenBodies).toBe(space.bodies.length - out.bodies.length);
    expect(layersActive(layers)).toBe(true);
  });

  it("derives provenance categories from declared bases only", () => {
    for (const b of space.bodies) {
      const sources = bodySources(b);
      expect(sources.every((s) => ATTENTION_SOURCES.includes(s))).toBe(true);
      if (b.signals.length === 0) expect(sources).toEqual([]);
    }
  });

  it("filters by tone without touching the underlying signals", () => {
    const layers = {
      ...DEFAULT_LAYERS,
      showQuiet: false,
      tones: { attention: true, unresolved: false, building: false, steady: false },
    };
    for (const b of applyLayers(space, layers).bodies) {
      expect(b.signals.some((s) => s.tone === "attention")).toBe(true);
    }
    expect(SIGNAL_TONES).toHaveLength(4);
  });

  it("never draws an edge to a hidden body", () => {
    const layers = { ...DEFAULT_LAYERS, showQuiet: false };
    const out = applyLayers(space, layers);
    const visible = new Set(out.bodies.map((b) => b.object.id));
    for (const e of out.edges) expect(visible.has(e.toId)).toBe(true);
  });

  it("declared-edges-only keeps just edges whose child declares a parent", () => {
    const out = applyLayers(space, { ...DEFAULT_LAYERS, declaredEdgesOnly: true });
    for (const e of out.edges) {
      const child = space.bodies.find((b) => b.object.id === e.toId);
      expect(child?.object.parentId).toBeTruthy();
    }
  });

  it("standing luminosity can be suspended without rewriting standing", () => {
    for (const b of space.bodies) {
      expect(effectiveLuminosity(b, DEFAULT_LAYERS)).toBe(b.luminosity);
      expect(effectiveLuminosity(b, { ...DEFAULT_LAYERS, standingLuminosity: false })).toBe("bright");
      expect(b.luminosity).toBeDefined();
    }
  });

  it("normalises partial layer sets onto the defaults", () => {
    const l = normaliseLayers({ showQuiet: false, tones: { attention: false } as never });
    expect(l.showQuiet).toBe(false);
    expect(l.tones.attention).toBe(false);
    expect(l.tones.steady).toBe(true);
    expect(l.sources.registry).toBe(true);
    expect(normaliseLayers(null)).toEqual(DEFAULT_LAYERS);
  });

  it("quiet bodies are visible only when the quiet layer is on", () => {
    const quiet = space.bodies.find((b) => b.signals.length === 0);
    if (!quiet) return;
    expect(bodyVisible(quiet, DEFAULT_LAYERS)).toBe(true);
    expect(bodyVisible(quiet, { ...DEFAULT_LAYERS, showQuiet: false })).toBe(false);
  });
});

describe("atlas map camera continuity", () => {
  it("clamps zoom and rejects non-finite geometry", () => {
    const c = sanitiseCamera({ zoom: 99, x: Number.NaN, y: 12, selectedId: 5 });
    expect(c.zoom).toBe(MAX_ZOOM);
    expect(c.x).toBe(0);
    expect(c.y).toBe(12);
    expect(c.selectedId).toBe(null);
    expect(sanitiseCamera({ zoom: 0 }).zoom).toBe(MIN_ZOOM);
    expect(sanitiseCamera(null)).toEqual(defaultCamera());
  });

  it("restores a selection that still exists and drops one that does not", () => {
    const id = space.bodies[0].object.id;
    const ids = space.bodies.map((b) => b.object.id);
    expect(reconcileCamera({ ...defaultCamera(), selectedId: id }, ids).selectedId).toBe(id);
    expect(
      reconcileCamera({ ...defaultCamera(), selectedId: "ghost:none" }, ids).selectedId,
    ).toBe(null);
  });

  it("keeps pan and zoom even when the selection is dropped", () => {
    const restored = reconcileCamera(
      { zoom: 2.5, x: -40, y: 18, selectedId: "ghost:none", layers: DEFAULT_LAYERS },
      space.bodies.map((b) => b.object.id),
    );
    expect(restored.zoom).toBe(2.5);
    expect(restored.x).toBe(-40);
    expect(restored.y).toBe(18);
  });
});
