// LensResult/v1 — what an analyst lens is allowed to say.
//
// A lens is NOT a sovereign agent. It has no authority, no memory of its own,
// no ability to act, and no way to promote its own standing. It reads the same
// evidence every other lens reads and returns typed statements with sources
// attached. Many analysts, one evidence base, one quiet projection.
//
// A lens may never return a `standing` stronger than the evidence it cites.
// `sealLensResult` enforces that mechanically.

import type { EyesObservation, SourceRef, TypedAbsence } from "./observation-adapter.v1";
import { derivedFrom, weakestStanding, type EyesStanding } from "./standing";

export const LENS_RESULT_CONTRACT = "LensResult/v1" as const;

export type LensId =
  | "workflow.rework"
  | "data.quality"
  | "handoff.continuity"
  | "discoverability.friction"
  | "authority.friction"
  | "reconciliation.cross_system"
  | "timing.latency"
  | "provenance.gap";

export const LENS_IDS: readonly LensId[] = [
  "workflow.rework",
  "data.quality",
  "handoff.continuity",
  "discoverability.friction",
  "authority.friction",
  "reconciliation.cross_system",
  "timing.latency",
  "provenance.gap",
] as const;

/** How much attention a statement deserves. Never an authority claim. */
export type LensSeverity = "informational" | "notable" | "pressing";

export interface EvidenceRef {
  observationId: string;
  sourceRef: SourceRef;
  /** What in this observation supports the statement. */
  because: string;
}

export interface Contradiction {
  statement: string;
  /** Observation ids that disagree with each other. */
  betweenObservationIds: readonly string[];
  note: string;
}

/** Something the lens needed and did not have. Typed, never silent. */
export interface CoverageGap extends TypedAbsence {
  /** What the lens could conclude if this gap were filled. */
  wouldEnable: string;
}

export interface AffectedRef {
  kind: "workflow" | "record_kind" | "role" | "account" | "system_link" | "ui_surface";
  ref: string;
}

export interface LensResultV1 {
  readonly contract: typeof LENS_RESULT_CONTRACT;
  id: string;
  lensId: LensId;
  lensVersion: string;
  /** The finding, written so a non-technical operator can check it. */
  statement: string;
  standing: EyesStanding;
  /** Present only when the standing admits a number. Never for `unknown`. */
  confidence: number | null;
  severity: LensSeverity;
  evidence: readonly EvidenceRef[];
  contradictions: readonly Contradiction[];
  coverageGaps: readonly CoverageGap[];
  affects: readonly AffectedRef[];
  /** What observation would overturn this. Required for inferred statements. */
  falsifiedBy: string | null;
  /** True when every citation came from a synthetic adapter. */
  synthetic: boolean;
  computedAt: string;
}

/** What a lens author writes. Standing and synthetic flags are computed. */
export interface LensDraft {
  id: string;
  statement: string;
  /** The strongest standing the author believes is justified. */
  claimedStanding: EyesStanding;
  confidence?: number;
  severity: LensSeverity;
  evidence: readonly EvidenceRef[];
  contradictions?: readonly Contradiction[];
  coverageGaps?: readonly CoverageGap[];
  affects?: readonly AffectedRef[];
  falsifiedBy?: string;
}

const STANDING_RANK: Readonly<Record<EyesStanding, number>> = {
  unknown: 0, inferred: 1, asserted: 2, derived: 3, observed: 4,
};

/**
 * Seal a draft into a LensResult/v1.
 *
 * Three rules are applied here and nowhere else, so no lens can opt out:
 *
 *  1. Standing is capped by the evidence. A lens claiming `observed` while
 *     citing an `inferred` observation is downgraded, not trusted.
 *  2. A conclusion drawn from evidence is at most `derived` — Eyes computed it,
 *     it did not see it.
 *  3. With no evidence at all the result is `unknown` with null confidence.
 *     Absence is never promoted to a finding.
 */
export function sealLensResult(
  lensId: LensId,
  lensVersion: string,
  draft: LensDraft,
  observations: ReadonlyMap<string, EyesObservation>,
  computedAt: string,
): LensResultV1 {
  const cited = draft.evidence
    .map((e) => observations.get(e.observationId))
    .filter((o): o is EyesObservation => Boolean(o));

  const evidenceStandings = cited.map((o) => o.standing);
  const evidenceFloor = weakestStanding(evidenceStandings);

  let standing: EyesStanding;
  if (cited.length === 0) {
    standing = "unknown";
  } else if (draft.claimedStanding === "observed") {
    // Rule 2: a lens conclusion is never itself "observed".
    standing = derivedFrom(evidenceStandings);
  } else {
    // Rule 1: cap the claim at the evidence floor.
    standing =
      STANDING_RANK[draft.claimedStanding] > STANDING_RANK[evidenceFloor]
        ? evidenceFloor
        : draft.claimedStanding;
  }

  const confidence =
    standing === "unknown" || draft.confidence === undefined
      ? null
      : Math.max(0, Math.min(0.95, draft.confidence));

  // Every synthetic citation makes the whole result synthetic; a result with no
  // citations inherits nothing and is not claimed to be real either.
  const synthetic = cited.length > 0 && cited.every((o) => o.synthetic);

  return {
    contract: LENS_RESULT_CONTRACT,
    id: draft.id,
    lensId,
    lensVersion,
    statement: draft.statement,
    standing,
    confidence,
    severity: standing === "unknown" ? "informational" : draft.severity,
    evidence: draft.evidence,
    contradictions: draft.contradictions ?? [],
    coverageGaps: draft.coverageGaps ?? [],
    affects: draft.affects ?? [],
    falsifiedBy: draft.falsifiedBy ?? null,
    synthetic,
    computedAt,
  };
}

/** A lens: pure, deterministic, evidence-in / statements-out. No authority. */
export interface AnalystLens {
  readonly id: LensId;
  readonly version: string;
  readonly name: string;
  /** One line the operator sees under the analyst's name. */
  readonly question: string;
  /** What this lens cannot see, stated up front. */
  readonly blindSpots: readonly string[];
  analyse(input: LensInput): readonly LensResultV1[];
}

export interface LensInput {
  observations: readonly EyesObservation[];
  byId: ReadonlyMap<string, EyesObservation>;
  /** Deterministic clock so lens output is reproducible in tests. */
  now: string;
}
