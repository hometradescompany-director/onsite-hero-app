// Shared helpers for the analyst lenses.
//
// Lenses are pure functions over the same evidence base. Anything that would
// let one lens see something another cannot lives here, in the open.

import type { EyesObservation, FactValue } from "../contracts/observation-adapter.v1";
import type { EvidenceRef, LensInput, LensResultV1 } from "../contracts/lens-result.v1";

export function bySubject(
  input: LensInput,
  subject: EyesObservation["subject"],
): EyesObservation[] {
  return input.observations.filter((o) => o.subject === subject);
}

export function str(o: EyesObservation, key: string): string | null {
  const v = o.facts[key];
  return typeof v === "string" ? v : null;
}

export function num(o: EyesObservation, key: string): number | null {
  const v = o.facts[key];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

export function bool(o: EyesObservation, key: string): boolean | null {
  const v = o.facts[key];
  return typeof v === "boolean" ? v : null;
}

export function has(o: EyesObservation, key: string): boolean {
  const v: FactValue | undefined = o.facts[key];
  return v !== undefined && v !== null;
}

export function groupBy<T>(items: readonly T[], key: (item: T) => string | null): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    if (k === null) continue;
    const bucket = out.get(k);
    if (bucket) bucket.push(item);
    else out.set(k, [item]);
  }
  return out;
}

export function cite(observations: readonly EyesObservation[], because: string): EvidenceRef[] {
  return observations.map((o) => ({ observationId: o.id, sourceRef: o.sourceRef, because }));
}

/** Median, so one outlier cannot manufacture a finding. */
export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1]! + sorted[mid]!) / 2 : sorted[mid]!;
}

/**
 * Every lens declares a floor: below this many observations of its own subject
 * it returns an `unknown` result rather than a finding. Small-n silence is a
 * result, and it is reported as one.
 */
export const MIN_SAMPLE = 3;

export function insufficient(
  input: LensInput,
  id: string,
  subjectLabel: string,
  seen: number,
  wouldEnable: string,
): Omit<LensResultV1, "contract" | "lensId" | "lensVersion" | "computedAt" | "standing" | "synthetic"> & {
  claimedStanding: "unknown";
} {
  return {
    id,
    statement: `Not enough ${subjectLabel} observed yet (${seen} of ${MIN_SAMPLE} needed) to say anything.`,
    claimedStanding: "unknown",
    confidence: null,
    severity: "informational",
    evidence: [],
    contradictions: [],
    coverageGaps: [
      {
        field: subjectLabel,
        absence: "not_yet_observed",
        note: `Only ${seen} observation(s) available.`,
        wouldEnable,
      },
    ],
    affects: [],
    falsifiedBy: null,
  };
}
