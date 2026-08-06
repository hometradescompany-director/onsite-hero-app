// Replay — re-run the middleware over a prior proposition payload and compare.
//
// Pure. A replay never edits history: the earlier reading stands as it was
// said, and the new reading stands beside it. Movement between the two is the
// only thing a replay asserts — and movement is not truth.

import type { DoctrineCandidateScore } from "../types";

export type Direction = "improved" | "regressed" | "unchanged";

export interface FieldDelta<T> {
  before: T;
  after: T;
  changed: boolean;
}

export interface ScoreComparison {
  propositionId: string;
  claim: FieldDelta<string>;
  verdict: FieldDelta<string> & { direction: Direction };
  confidence: FieldDelta<number> & { delta: number; direction: Direction };
  maturityBand: FieldDelta<string> & { direction: Direction };
  evidenceWeight: FieldDelta<number> & { delta: number; direction: Direction };
  reachedStage: FieldDelta<string>;
  mayEnterDoctrine: FieldDelta<boolean> & { direction: Direction };
  discountedAppeals: { added: string[]; removed: string[] };
  changed: boolean;
  summary: string;
}

const VERDICT_RANK: Record<string, number> = {
  held: 0,
  research: 1,
  eligible_for_review: 2,
};

const BAND_RANK: Record<string, number> = {
  green: 0,
  forming: 1,
  ripening: 2,
  seasoned: 3,
};

function rankDirection(before: number, after: number): Direction {
  if (after > before) return "improved";
  if (after < before) return "regressed";
  return "unchanged";
}

function field<T>(before: T, after: T): FieldDelta<T> {
  return { before, after, changed: before !== after };
}

function setDiff(before: readonly string[], after: readonly string[]) {
  return {
    added: after.filter((a) => !before.includes(a)),
    removed: before.filter((b) => !after.includes(b)),
  };
}

/** Compare an earlier recorded reading with a fresh one over the same claim. */
export function compareScores(
  before: DoctrineCandidateScore,
  after: DoctrineCandidateScore,
): ScoreComparison {
  const verdict = {
    ...field(before.verdict as string, after.verdict as string),
    direction: rankDirection(
      VERDICT_RANK[before.verdict] ?? 0,
      VERDICT_RANK[after.verdict] ?? 0,
    ),
  };
  const confidence = {
    ...field(before.confidence, after.confidence),
    delta: Number((after.confidence - before.confidence).toFixed(4)),
    direction: rankDirection(before.confidence, after.confidence),
  };
  const maturityBand = {
    ...field(before.maturity.band as string, after.maturity.band as string),
    direction: rankDirection(
      BAND_RANK[before.maturity.band] ?? 0,
      BAND_RANK[after.maturity.band] ?? 0,
    ),
  };
  const evidenceWeight = {
    ...field(before.maturity.evidenceWeight, after.maturity.evidenceWeight),
    delta: Number(
      (after.maturity.evidenceWeight - before.maturity.evidenceWeight).toFixed(4),
    ),
    direction: rankDirection(
      before.maturity.evidenceWeight,
      after.maturity.evidenceWeight,
    ),
  };
  const reachedStage = field(
    before.pipeline.reachedStage as string,
    after.pipeline.reachedStage as string,
  );
  const mayEnterDoctrine = {
    ...field(before.pipeline.mayEnterDoctrine, after.pipeline.mayEnterDoctrine),
    direction: rankDirection(
      before.pipeline.mayEnterDoctrine ? 1 : 0,
      after.pipeline.mayEnterDoctrine ? 1 : 0,
    ),
  };
  const discountedAppeals = setDiff(
    before.discountedAppeals as unknown as string[],
    after.discountedAppeals as unknown as string[],
  );

  const changed =
    verdict.changed ||
    confidence.changed ||
    maturityBand.changed ||
    evidenceWeight.changed ||
    reachedStage.changed ||
    mayEnterDoctrine.changed ||
    discountedAppeals.added.length > 0 ||
    discountedAppeals.removed.length > 0;

  const parts: string[] = [];
  if (verdict.changed) parts.push(`verdict ${verdict.before} → ${verdict.after}`);
  if (maturityBand.changed)
    parts.push(`maturity ${maturityBand.before} → ${maturityBand.after}`);
  if (confidence.changed)
    parts.push(`confidence ${confidence.delta > 0 ? "+" : ""}${confidence.delta}`);
  if (reachedStage.changed)
    parts.push(`stage ${reachedStage.before} → ${reachedStage.after}`);

  return {
    propositionId: after.id,
    claim: field(before.claim, after.claim),
    verdict,
    confidence,
    maturityBand,
    evidenceWeight,
    reachedStage,
    mayEnterDoctrine,
    discountedAppeals,
    changed,
    summary: changed
      ? `Movement since the earlier reading: ${parts.join("; ")}. Movement is not truth.`
      : "No movement since the earlier reading. The same reading, said twice, is still one reading.",
  };
}
