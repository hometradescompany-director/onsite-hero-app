// Atlas Home — overlay repaint telemetry.
//
// The question this answers is narrow and honest: when a source actually
// changes (an observation is recorded, withdrawn, or reset), how long does it
// take before the spatial overlays that depend on it are painted again?
//
// It measures only what it can see in this tab:
//   start  — the moment the observation channel emitted a change
//   end    — the frame after the spatial stage committed the new projection
//
// It invents no network timing, no server timing, and no measurement for a
// change nobody observed. A change that produced no repaint is cancelled and
// counted as such rather than left pending or reported as fast.

/** The overlay families a source change can repaint. */
export type OverlayCategory =
  | "attention"
  | "strained-edges"
  | "provenance-ticks"
  | "standing-luminosity";

export const OVERLAY_CATEGORIES: OverlayCategory[] = [
  "attention",
  "strained-edges",
  "provenance-ticks",
  "standing-luminosity",
];

export const OVERLAY_CATEGORY_LABEL: Record<OverlayCategory, string> = {
  attention: "Attention rings",
  "strained-edges": "Strained edges",
  "provenance-ticks": "Provenance ticks",
  "standing-luminosity": "Standing luminosity",
};

export interface RepaintSample {
  category: OverlayCategory;
  /** Milliseconds from source change to the frame after the overlay repaint. */
  ms: number;
  /** Epoch ms of the repaint. */
  at: number;
  /** What changed the source, verbatim from the observation channel. */
  source: string;
}

export interface CategoryTelemetry {
  category: OverlayCategory;
  label: string;
  /** Repaints measured this session. */
  count: number;
  lastMs: number | null;
  worstMs: number | null;
  medianMs: number | null;
  lastAt: number | null;
  lastSource: string | null;
  /** Source changes that produced no repaint (no-op observations). */
  cancelled: number;
}

interface PendingSpan {
  /** performance.now() at the source change. */
  started: number;
  source: string;
}

/** Keep the window small: this is a liveness gauge, not an analytics store. */
const MAX_SAMPLES = 50;
/** A span older than this never produced a repaint we can attribute. */
const STALE_SPAN_MS = 10_000;

const pending = new Map<OverlayCategory, PendingSpan>();
const samples = new Map<OverlayCategory, RepaintSample[]>();
const cancelled = new Map<OverlayCategory, number>();
const listeners = new Set<(samples: RepaintSample[]) => void>();

function now(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

function prune(at: number) {
  for (const [category, span] of [...pending]) {
    if (at - span.started > STALE_SPAN_MS) {
      pending.delete(category);
      cancelled.set(category, (cancelled.get(category) ?? 0) + 1);
    }
  }
}

/**
 * A source changed. Opens one span per affected overlay category.
 *
 * If a span is already open for a category, the earliest start is kept: the
 * user is still waiting on the first change, and that is the latency that
 * matters.
 */
export function beginOverlayRepaint(categories: OverlayCategory[], source: string): void {
  const at = now();
  prune(at);
  for (const category of categories) {
    if (pending.has(category)) continue;
    pending.set(category, { started: at, source });
  }
}

/**
 * The spatial overlays have been painted. Closes every open span and records
 * one sample per category. Returns what was measured.
 */
export function completeOverlayRepaint(): RepaintSample[] {
  if (pending.size === 0) return [];
  const end = now();
  const at = Date.now();
  const measured: RepaintSample[] = [];
  for (const [category, span] of pending) {
    const sample: RepaintSample = {
      category,
      ms: Math.max(0, Math.round((end - span.started) * 100) / 100),
      at,
      source: span.source,
    };
    const list = samples.get(category) ?? [];
    list.push(sample);
    if (list.length > MAX_SAMPLES) list.shift();
    samples.set(category, list);
    measured.push(sample);
  }
  pending.clear();
  for (const listener of [...listeners]) listener(measured);
  return measured;
}

/** The source change produced no new projection, so no repaint can be timed. */
export function cancelOverlayRepaint(): void {
  if (pending.size === 0) return;
  for (const category of pending.keys()) {
    cancelled.set(category, (cancelled.get(category) ?? 0) + 1);
  }
  pending.clear();
}

/** Everything measured this session, per overlay category. */
export function overlayRepaintTelemetry(): CategoryTelemetry[] {
  return OVERLAY_CATEGORIES.map((category) => {
    const list = samples.get(category) ?? [];
    const last = list[list.length - 1] ?? null;
    return {
      category,
      label: OVERLAY_CATEGORY_LABEL[category],
      count: list.length,
      lastMs: last?.ms ?? null,
      worstMs: list.length ? Math.max(...list.map((s) => s.ms)) : null,
      medianMs: median(list.map((s) => s.ms)),
      lastAt: last?.at ?? null,
      lastSource: last?.source ?? null,
      cancelled: cancelled.get(category) ?? 0,
    } satisfies CategoryTelemetry;
  });
}

/** Subscribe to measured repaints. Returns an unsubscribe function. */
export function subscribeOverlayRepaints(listener: (samples: RepaintSample[]) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function resetOverlayTelemetry(): void {
  pending.clear();
  samples.clear();
  cancelled.clear();
}

/** True while at least one source change is still waiting on a repaint. */
export function pendingOverlayRepaints(): OverlayCategory[] {
  return [...pending.keys()];
}

/**
 * Expose the gauge on `window` so instrumentation and end-to-end tests read
 * exactly what the UI reads. It adds no capability module callers lack.
 */
export function installAtlasTelemetryBridge(): void {
  if (typeof window === "undefined") return;
  (window as unknown as { __atlasTelemetry?: unknown }).__atlasTelemetry = {
    read: overlayRepaintTelemetry,
    pending: pendingOverlayRepaints,
    reset: resetOverlayTelemetry,
  };
}
