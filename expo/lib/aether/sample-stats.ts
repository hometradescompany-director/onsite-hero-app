/**
 * Pure arithmetic over hardware timestamps and field values. No I/O, no clock.
 * Everything here describes the ambient magnetic field at the phone and the
 * timing quality of the stream; nothing here is a reading of a person.
 */

const NS_PER_S = 1_000_000_000;

export interface TimingReport {
  samples: number;
  /** Achieved rate in Hz over the observed span; null with fewer than two samples. */
  achievedHz: number | null;
  /** Standard deviation of the gaps between samples, milliseconds. */
  jitterMs: number | null;
  /** Largest gap between neighbouring samples, milliseconds. */
  maxGapMs: number | null;
  /** Count of timestamps that did not strictly increase. Zero on a healthy monotonic clock. */
  nonMonotonic: number;
}

export function timingReport(timestampsNs: readonly number[]): TimingReport {
  const n = timestampsNs.length;
  if (n < 2) return { samples: n, achievedHz: null, jitterMs: null, maxGapMs: null, nonMonotonic: 0 };

  let nonMonotonic = 0;
  let maxGap = 0;
  let sum = 0;
  let sumSq = 0;
  let gaps = 0;
  for (let i = 1; i < n; i++) {
    const gap = (timestampsNs[i] ?? 0) - (timestampsNs[i - 1] ?? 0);
    if (gap <= 0) {
      nonMonotonic++;
      continue;
    }
    gaps++;
    sum += gap;
    sumSq += gap * gap;
    if (gap > maxGap) maxGap = gap;
  }
  if (gaps === 0) return { samples: n, achievedHz: null, jitterMs: null, maxGapMs: null, nonMonotonic };

  const mean = sum / gaps;
  const variance = Math.max(0, sumSq / gaps - mean * mean);
  return {
    samples: n,
    achievedHz: NS_PER_S / mean,
    jitterMs: Math.sqrt(variance) / 1_000_000,
    maxGapMs: maxGap / 1_000_000,
    nonMonotonic,
  };
}

/** Magnitude of a three-axis vector, same unit as its parts. Null when any part is not a finite number. */
export function magnitude(x: number, y: number, z: number): number | null {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
  return Math.sqrt(x * x + y * y + z * z);
}

/**
 * Earth's field is roughly 25 to 65 µT at the surface. A reading well outside
 * that is interference near the phone (a magnet, a speaker, steel), not signal.
 */
export type FieldContext = "typical_ambient" | "weak_or_shielded" | "strong_interference";

export function fieldContext(microtesla: number): FieldContext {
  if (microtesla < 20) return "weak_or_shielded";
  if (microtesla > 80) return "strong_interference";
  return "typical_ambient";
}

/** The slice 0 gate. Every line must be true on a physical phone for the slice to pass. */
export interface Slice0Evidence {
  sensorsListed: number;
  achievedHz: number | null;
  nonMonotonic: number;
  noticeShown: boolean;
  /** Samples the phone collected while the app was off screen. */
  collectedWhileHidden: number;
}

export interface GateLine {
  id: "sensors" | "timestamps" | "notice" | "background";
  passed: boolean;
}

export function slice0Gate(e: Slice0Evidence): GateLine[] {
  return [
    { id: "sensors", passed: e.sensorsListed > 0 },
    { id: "timestamps", passed: e.achievedHz !== null && e.achievedHz > 0 && e.nonMonotonic === 0 },
    { id: "notice", passed: e.noticeShown },
    { id: "background", passed: e.collectedWhileHidden > 0 },
  ];
}
