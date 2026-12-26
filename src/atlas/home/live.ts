// Atlas Home — live observation of the projection.
//
// The declared model is supplied by the staff-checked server read. Rendering it
// once at mount turns a living system into a photograph: standing, tones and
// provenance sources taken at mount survive unchanged for the rest of the
// session even after the underlying declarations move.
//
// This module re-runs the same pure projection during the mounted session and
// swaps the model in only when the projection actually differs. It invents
// nothing, polls no network, and never mutates the model: it merely re-applies observations to
// what the server has already declared, on a cadence and on the browser's own liveness
// signals (tab visibility, window focus).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { applyObservations, type AtlasHomeModel } from "./model";
import {
  installAtlasObservationBridge,
  listAtlasObservations,
  subscribeAtlasObservations,
} from "./observation";
import { cancelOverlayRepaint, installAtlasTelemetryBridge } from "./telemetry";


/** How often a mounted Atlas Home re-observes the declared sources. */
export const OBSERVE_INTERVAL_MS = 15_000;

/**
 * A stable digest of everything the overlays render from: standing (drives
 * luminosity), tones and bases (drive attention rings, strained edges and
 * provenance ticks), plus reachability. Layout-only fields are excluded so a
 * cosmetic change cannot force a re-render.
 */
export function projectionFingerprint(model: AtlasHomeModel): string {
  const objects = model.objects
    .map((o) => [o.id, o.standing, o.absence ?? "-", o.to ?? "-", o.parentId ?? "-"].join(":"))
    .sort();
  const signals = model.signals
    .map((s) => [s.id, s.objectId, s.tone, s.basis, s.label, s.detail].join(":"))
    .sort();
  return `${model.root.standing}|${objects.join("|")}|${signals.join("|")}`;
}

export interface LiveAtlasHome {
  model: AtlasHomeModel;
  /** Epoch ms of the last observation that was actually taken. */
  observedAt: number;
  /** Epoch ms of the last observation that changed the projection. */
  changedAt: number | null;
  /** How many times the projection has changed since mount. */
  revision: number;
  /** Force an observation now (used by the manual control and by tests). */
  refresh: () => void;
}

/**
 * Observe the Atlas Home projection for as long as the component is mounted.
 *
 * The returned `model` identity only changes when the fingerprint changes, so
 * downstream `useMemo` over the model (layout, layers, survey) stays stable
 * and the map's camera, selection and focus are never disturbed by a no-op
 * observation.
 */
export function useLiveAtlasHome(
  declared: AtlasHomeModel,
  intervalMs: number = OBSERVE_INTERVAL_MS,
): LiveAtlasHome {
  const initial = useMemo(() => applyObservations(declared, listAtlasObservations()), [declared]);
  const [model, setModel] = useState(initial);
  const [observedAt, setObservedAt] = useState<number>(() => Date.now());
  const [changedAt, setChangedAt] = useState<number | null>(null);
  const [revision, setRevision] = useState(0);
  const fingerprint = useRef(projectionFingerprint(initial));

  const refresh = useCallback(() => {
    const next = applyObservations(declared, listAtlasObservations());
    const print = projectionFingerprint(next);
    const now = Date.now();
    setObservedAt(now);
    if (print === fingerprint.current) {
      // Nothing to repaint: an open repaint span would never close honestly.
      cancelOverlayRepaint();
      return;
    }
    fingerprint.current = print;
    setModel(next);
    setChangedAt(now);
    setRevision((r) => r + 1);
  }, [declared]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    installAtlasObservationBridge();
    installAtlasTelemetryBridge();
    // The real event path: an observation recorded anywhere in the app (or in
    // another tab of it) reaches the mounted map immediately.
    const unsubscribe = subscribeAtlasObservations(() => refresh());
    // The cadence below is only for the compile-time manifests, which emit
    // nothing of their own. It is re-observation, not a stream.
    const tick = () => {
      if (document.visibilityState === "hidden") return; // a hidden tab is not observing
      refresh();
    };
    const id = window.setInterval(tick, intervalMs);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", refresh);
    return () => {
      unsubscribe();
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", refresh);
    };
  }, [intervalMs, refresh]);


  return { model, observedAt, changedAt, revision, refresh };
}

/** "12s ago" style relative label. Kept here so the header stays declarative. */
export function sinceLabel(from: number, now: number = Date.now()): string {
  const s = Math.max(0, Math.round((now - from) / 1000));
  if (s < 5) return "just now";
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  return `${Math.round(m / 60)}h ago`;
}
