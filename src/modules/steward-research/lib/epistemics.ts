// Steward Research — pure confidence scoring. No IO, no server deps.
import type { ConfidenceDimensions, EpistemicClass } from "../types";

export const DIMENSION_KEYS: (keyof ConfidenceDimensions)[] = [
  "source_quality", "corroboration", "recency", "directness",
];

export const DIMENSION_LABELS: Record<keyof ConfidenceDimensions, string> = {
  source_quality: "Source quality",
  corroboration: "Corroboration",
  recency: "Recency",
  directness: "Directness",
};

const WEIGHTS: Record<keyof ConfidenceDimensions, number> = {
  source_quality: 0.3,
  corroboration: 0.3,
  recency: 0.2,
  directness: 0.2,
};

/** Ceiling applied per epistemic class — a speculative claim cannot read as certain. */
const CLASS_CEILING: Record<EpistemicClass, number> = {
  observed: 1,
  reported: 0.9,
  inferred: 0.75,
  modelled: 0.6,
  speculative: 0.4,
};

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

export function normaliseDimensions(
  input: Partial<ConfidenceDimensions> | null | undefined,
): ConfidenceDimensions {
  return {
    source_quality: clamp01(Number(input?.source_quality ?? 0)),
    corroboration: clamp01(Number(input?.corroboration ?? 0)),
    recency: clamp01(Number(input?.recency ?? 0)),
    directness: clamp01(Number(input?.directness ?? 0)),
  };
}

/**
 * Derive the aggregate confidence. Deterministic and reproducible from the
 * dimensions alone — the UI displays this, it is never typed in by a human.
 */
export function aggregateConfidence(
  dimensions: Partial<ConfidenceDimensions> | null | undefined,
  epistemicClass: EpistemicClass,
): number {
  const d = normaliseDimensions(dimensions);
  const weighted = DIMENSION_KEYS.reduce((sum, k) => sum + d[k] * WEIGHTS[k], 0);
  const capped = Math.min(weighted, CLASS_CEILING[epistemicClass]);
  return Math.round(capped * 100) / 100;
}

export function confidenceBand(value: number): "low" | "moderate" | "high" {
  if (value >= 0.7) return "high";
  if (value >= 0.4) return "moderate";
  return "low";
}
