// Atlas Home — map layers and filters.
//
// Pure, declarative narrowing over an already-laid-out AtlasSpace. Nothing here
// creates a body, an edge, a tone or a standing: layers can only hide what the
// model already declared, or stop the renderer from applying standing-derived
// luminosity. Hiding is never deletion — the counts always report what was
// withheld so the map cannot silently lie about its own completeness.

import { attentionSource, type AttentionSource, type SignalTone } from "./model";
import type { AtlasSpace, SpatialBody, SpatialEdge, SpatialLuminosity } from "./spatial";

export const ATTENTION_SOURCES: AttentionSource[] = [
  "registry",
  "heartbeat",
  "provenance",
  "declaration",
];

export const SIGNAL_TONES: SignalTone[] = ["attention", "unresolved", "building", "steady"];

export interface SpatialLayers {
  /** Draw containment edges only for objects that declare a parent. */
  declaredEdgesOnly: boolean;
  /** Apply standing-derived luminosity. When false every body renders at full. */
  standingLuminosity: boolean;
  /** Show bodies that carry no declared signal at all. */
  showQuiet: boolean;
  /** Provenance categories, derived from each signal's declared basis. */
  sources: Record<AttentionSource, boolean>;
  /** Declared signal tones. */
  tones: Record<SignalTone, boolean>;
}

export const DEFAULT_LAYERS: SpatialLayers = {
  declaredEdgesOnly: false,
  standingLuminosity: true,
  showQuiet: true,
  sources: { registry: true, heartbeat: true, provenance: true, declaration: true },
  tones: { attention: true, unresolved: true, building: true, steady: true },
};

/** Merge a partial (e.g. restored) layer set onto the defaults. */
export function normaliseLayers(partial?: Partial<SpatialLayers> | null): SpatialLayers {
  return {
    ...DEFAULT_LAYERS,
    ...(partial ?? {}),
    sources: { ...DEFAULT_LAYERS.sources, ...(partial?.sources ?? {}) },
    tones: { ...DEFAULT_LAYERS.tones, ...(partial?.tones ?? {}) },
  };
}

/** Declared provenance categories carried by a body's own signals. */
export function bodySources(body: SpatialBody): AttentionSource[] {
  const seen = new Set<AttentionSource>();
  for (const s of body.signals) seen.add(attentionSource(s.basis));
  return ATTENTION_SOURCES.filter((s) => seen.has(s));
}

/** Whether a body survives the current layer selection. */
export function bodyVisible(body: SpatialBody, layers: SpatialLayers): boolean {
  if (body.signals.length === 0) return layers.showQuiet;
  return body.signals.some(
    (s) => layers.tones[s.tone] && layers.sources[attentionSource(s.basis)],
  );
}

/** Luminosity actually rendered, honouring the standing-luminosity layer. */
export function effectiveLuminosity(
  body: SpatialBody,
  layers: SpatialLayers,
): SpatialLuminosity {
  return layers.standingLuminosity ? body.luminosity : "bright";
}

export interface LayeredSpace {
  bodies: SpatialBody[];
  edges: SpatialEdge[];
  /** Bodies the model declares but the current layers withhold. */
  hiddenBodies: number;
  /** Every declared edge not drawn, for any reason. Never undercounts. */
  hiddenEdges: number;
  /** Of those, the ones withheld only because their body is filtered out. */
  hiddenEdgesFollowingBody: number;
  /** Of those, the ones withheld because the child declares no parent. */
  hiddenEdgesUndeclared: number;
  /**
   * Edges whose child declares no parent, in the whole space. When this is 0
   * the declared-edges-only layer cannot change the map, and the UI says so
   * rather than implying a filter took effect.
   */
  inferredEdges: number;
}

/** An edge is inferred when its child object declares no parent of its own. */
function isInferred(space: AtlasSpace, edge: SpatialEdge): boolean {
  const child = space.bodies.find((b) => b.object.id === edge.toId);
  return !child?.object.parentId;
}

export function applyLayers(space: AtlasSpace, layers: SpatialLayers): LayeredSpace {
  const bodies = space.bodies.filter((b) => bodyVisible(b, layers));
  const visible = new Set(bodies.map((b) => b.object.id));
  const candidate = space.edges.filter((e) => visible.has(e.toId));
  const edges = layers.declaredEdgesOnly
    ? candidate.filter((e) => !isInferred(space, e))
    : candidate;

  return {
    bodies,
    edges,
    hiddenBodies: space.bodies.length - bodies.length,
    hiddenEdges: space.edges.length - edges.length,
    hiddenEdgesFollowingBody: space.edges.length - candidate.length,
    hiddenEdgesUndeclared: candidate.length - edges.length,
    inferredEdges: space.edges.filter((e) => isInferred(space, e)).length,
  };
}

/** True when anything at all is being withheld from the map. */
export function layersActive(layers: SpatialLayers): boolean {
  return (
    layers.declaredEdgesOnly ||
    !layers.standingLuminosity ||
    !layers.showQuiet ||
    ATTENTION_SOURCES.some((s) => !layers.sources[s]) ||
    SIGNAL_TONES.some((t) => !layers.tones[t])
  );
}
