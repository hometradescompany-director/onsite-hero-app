// Atlas Home — spatial camera continuity.
//
// Returning to Atlas Home should return you to the *place* you left, not to a
// generic default view. This module persists pan, zoom, selection and the
// active layer set in session storage, exactly as `return-path.ts` persists
// the descent context.
//
// It stores navigation context only. It carries no authority and no truth
// claim: a restored camera that references an object the model no longer
// declares is discarded rather than trusted.

import { normaliseLayers, type SpatialLayers } from "./layers";

const KEY = "atlas.spatial-camera.v1";

export interface AtlasCameraState {
  zoom: number;
  x: number;
  y: number;
  selectedId: string | null;
  layers: SpatialLayers;
}

export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 5;

export function defaultCamera(): AtlasCameraState {
  return { zoom: 1, x: 0, y: 0, selectedId: null, layers: normaliseLayers() };
}

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

const finite = (n: unknown, fallback: number) =>
  typeof n === "number" && Number.isFinite(n) ? n : fallback;

/** Coerce anything into a camera we are willing to render. */
export function sanitiseCamera(raw: unknown): AtlasCameraState {
  const base = defaultCamera();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<AtlasCameraState>;
  return {
    zoom: Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, finite(r.zoom, base.zoom))),
    x: finite(r.x, 0),
    y: finite(r.y, 0),
    selectedId: typeof r.selectedId === "string" ? r.selectedId : null,
    layers: normaliseLayers(r.layers),
  };
}

export function readCamera(): AtlasCameraState {
  const raw = storage()?.getItem(KEY);
  if (!raw) return defaultCamera();
  try {
    return sanitiseCamera(JSON.parse(raw));
  } catch {
    return defaultCamera();
  }
}

export function writeCamera(state: AtlasCameraState) {
  try {
    storage()?.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable — the map degrades to a default view, never fails */
  }
}

export function clearCamera() {
  try {
    storage()?.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/**
 * A restored camera is only honoured when its selection still exists in the
 * current model. Everything else about the camera is geometry and survives.
 */
export function reconcileCamera(
  state: AtlasCameraState,
  knownIds: readonly string[],
): AtlasCameraState {
  if (state.selectedId && !knownIds.includes(state.selectedId)) {
    return { ...state, selectedId: null };
  }
  return state;
}
