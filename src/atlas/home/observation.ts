// Atlas Home — the live observation channel.
//
// The staff-checked server projects over declared, compile-time manifests. Those
// manifests are the truth about what Atlas *declares*, and they do not move on
// their own — so re-reading them faster does not make Atlas live.
//
// This module is the honest bridge. Anything in the application that actually
// observes a source at runtime — a registry read, a heartbeat/health probe, a
// provenance resolution, a declaration change — records its observation here
// with the source it came from. The observation is then projected onto the
// Atlas Home model with that provenance attached, and every mounted observer
// (this tab, and other tabs of the same app) is notified immediately.
//
// Rules this module keeps:
//   - No observation is invented. Something must call `recordAtlasObservation`.
//   - Every observation carries the source that produced it; the projection
//     shows that source rather than dressing it up as a declared manifest.
//   - Absence of an observation is not a status. Nothing is downgraded here.
//   - Clearing an observation returns the object to its declared standing.

import type { AtlasStanding, SignalTone } from "./model";
import {
  beginOverlayRepaint,
  OVERLAY_CATEGORIES,
  type OverlayCategory,
} from "./telemetry";

/** A runtime observation of one already-declared Atlas object. */
export interface AtlasObservation {
  /** Stable key: re-recording the same key replaces the previous reading. */
  id: string;
  /** The declared object this observation is about. Unknown ids are ignored. */
  objectId: string;
  /** Observed standing. Omit when the observation only carries a signal. */
  standing?: AtlasStanding;
  /** Observed signal, rendered as attention / strained edge / provenance tick. */
  signal?: {
    label: string;
    detail: string;
    tone: SignalTone;
    /**
     * Provenance text. Classified by `attentionSource()` exactly like a
     * declared basis, so a heartbeat reading lands in the heartbeat category.
     */
    basis: string;
  };
  /** Who observed it. Shown verbatim in the inspector. */
  source: string;
  /** Epoch ms of the observation. */
  at: number;
}

type Listener = (reason: string) => void;

const observations = new Map<string, AtlasObservation>();
const listeners = new Set<Listener>();

const CHANNEL = "atlas.observation.v1";
let channel: BroadcastChannel | null = null;

function crossTab(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return null;
  if (!channel) {
    channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = (event: MessageEvent) => {
      const data = event.data as { kind: "record" | "clear" | "reset"; observation?: AtlasObservation; id?: string };
      if (data?.kind === "record" && data.observation) {
        observations.set(data.observation.id, data.observation);
        emit(`cross-tab:${data.observation.id}`, observationOverlayCategories(data.observation));
      } else if (data?.kind === "clear" && data.id) {
        observations.delete(data.id);
        emit(`cross-tab:clear:${data.id}`);
      } else if (data?.kind === "reset") {
        observations.clear();
        emit("cross-tab:reset");
      }
    };
  }
  return channel;
}

/**
 * Which overlay families a given observation can repaint. Derived from the
 * observation itself, never guessed: standing drives luminosity, a signal
 * always carries a basis (provenance ticks), and a degraded tone is what
 * draws attention rings and strains the edge back to the parent.
 */
export function observationOverlayCategories(observation: AtlasObservation): OverlayCategory[] {
  const categories = new Set<OverlayCategory>();
  if (observation.standing) categories.add("standing-luminosity");
  if (observation.signal) {
    categories.add("provenance-ticks");
    if (observation.signal.tone === "attention" || observation.signal.tone === "unresolved") {
      categories.add("attention");
      categories.add("strained-edges");
    }
  }
  return [...categories];
}

function emit(reason: string, categories: OverlayCategory[] = OVERLAY_CATEGORIES) {
  // Start the clock before any observer runs, so the measurement covers the
  // whole path from source change to painted overlay.
  if (categories.length > 0) beginOverlayRepaint(categories, reason);
  for (const listener of [...listeners]) listener(reason);
}

/** Subscribe to observation changes. Returns an unsubscribe function. */
export function subscribeAtlasObservations(listener: Listener): () => void {
  listeners.add(listener);
  crossTab();
  return () => {
    listeners.delete(listener);
  };
}

/** Record (or replace) one runtime observation and notify every observer. */
export function recordAtlasObservation(
  input: Omit<AtlasObservation, "at"> & { at?: number },
): AtlasObservation {
  const observation: AtlasObservation = { ...input, at: input.at ?? Date.now() };
  observations.set(observation.id, observation);
  crossTab()?.postMessage({ kind: "record", observation });
  emit(`record:${observation.id}`, observationOverlayCategories(observation));
  return observation;
}

/** Withdraw an observation. The object returns to its declared standing. */
export function clearAtlasObservation(id: string): void {
  if (!observations.delete(id)) return;
  crossTab()?.postMessage({ kind: "clear", id });
  emit(`clear:${id}`);
}

/** Withdraw everything. Used by tests and by sign-out. */
export function resetAtlasObservations(): void {
  if (observations.size === 0) return;
  observations.clear();
  crossTab()?.postMessage({ kind: "reset" });
  emit("reset");
}

/** Current observations, newest first. */
export function listAtlasObservations(): AtlasObservation[] {
  return [...observations.values()].sort((a, b) => b.at - a.at);
}

/**
 * How live each overlay category actually is, stated plainly so the UI cannot
 * imply a stream that does not exist.
 */
export type LivenessClass = "event-driven" | "re-observed";

export interface OverlayLiveness {
  category: string;
  liveness: LivenessClass;
  explanation: string;
}

export const OVERLAY_LIVENESS: OverlayLiveness[] = [
  {
    category: "Attention & strained edges",
    liveness: "event-driven",
    explanation:
      "Updates the moment an observation is recorded on the Atlas observation channel, in this tab or another tab of this app.",
  },
  {
    category: "Provenance ticks",
    liveness: "event-driven",
    explanation:
      "Derived from the basis of each declared or observed signal, so it moves with the observation that produced it.",
  },
  {
    category: "Standing luminosity",
    liveness: "event-driven",
    explanation:
      "Follows observed standing when an observation declares one, otherwise the standing declared in the manifests.",
  },
  {
    category: "Declared manifests (hubs, domains, registries, software nodes)",
    liveness: "re-observed",
    explanation:
      "Compile-time declarations. They are re-projected on a cadence and on tab focus; no external stream is declared for them, and Atlas does not pretend otherwise.",
  },
];

/** A digest of the observation set, so callers can detect real change cheaply. */
export function observationsFingerprint(): string {
  return listAtlasObservations()
    .map((o) =>
      [
        o.id,
        o.objectId,
        o.standing ?? "-",
        o.signal?.tone ?? "-",
        o.signal?.basis ?? "-",
        o.signal?.label ?? "-",
        o.signal?.detail ?? "-",
        o.source,
      ].join(":"),
    )
    .join("|");
}

/**
 * Expose the observation channel on `window` so any part of the running app
 * (including instrumentation and end-to-end tests) records observations
 * through the exact same API the application uses. It adds no capability that
 * module callers do not already have.
 */
export function installAtlasObservationBridge(): void {
  if (typeof window === "undefined") return;
  (window as unknown as { __atlasObservation?: unknown }).__atlasObservation = {
    record: recordAtlasObservation,
    clear: clearAtlasObservation,
    reset: resetAtlasObservations,
    list: listAtlasObservations,
  };
}
