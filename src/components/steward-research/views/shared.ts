// Shared presentation helpers for the Steward Research visual views.

export type UncertaintyBand = "high" | "moderate" | "low";

export function bandOf(confidence: number): UncertaintyBand {
  if (confidence >= 0.7) return "high";
  if (confidence >= 0.4) return "moderate";
  return "low";
}

/** Token-based tone classes per confidence band. */
export const BAND_TONE: Record<UncertaintyBand, string> = {
  high: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
  moderate: "text-amber-400 border-amber-500/30 bg-amber-500/10",
  low: "text-muted-foreground border-border bg-muted/30",
};

/** Stroke/fill colours for SVG surfaces, kept in the same visual family. */
export const BAND_STROKE: Record<UncertaintyBand, string> = {
  high: "rgb(52 211 153)",
  moderate: "rgb(251 191 36)",
  low: "rgb(148 163 184)",
};

export const EPISTEMIC_TONE: Record<string, string> = {
  observed: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
  reported: "text-sky-400 border-sky-500/30 bg-sky-500/10",
  inferred: "text-amber-400 border-amber-500/30 bg-amber-500/10",
  modelled: "text-violet-400 border-violet-500/30 bg-violet-500/10",
  speculative: "text-rose-400 border-rose-500/30 bg-rose-500/10",
};

export function shortDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "2-digit" });
}

export function shortTime(value: string | null | undefined): string {
  if (!value) return "";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}
