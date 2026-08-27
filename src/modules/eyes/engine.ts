// Eyes engine — adapters in, projection out. Pure apart from the adapter reads.
//
// The whole pipeline is one direction:
//
//   adapters → observations (PII-refused, typed absences)
//            → lens results (standing capped by evidence)
//            → recommendations (gated by 2T)
//            → what-I-know / what-I-don't-know
//
// Nothing flows back. Eyes never writes to a source, and never edits an
// observation after the fact — a later observation supersedes, it does not
// overwrite.

import {
  assertNoPii,
  type AdapterReadResult,
  type EyesObservation,
  type ObservationAdapterV1,
  type ObservationWindow,
  type TypedAbsence,
} from "./contracts/observation-adapter.v1";
import type { LensResultV1 } from "./contracts/lens-result.v1";
import type { RecommendationV1 } from "./contracts/recommendation.v1";
import { ANALYST_LENSES } from "./lenses";
import { readSufficiency, sealRecommendation, type SufficiencyReading } from "./maturity";
import { STANDING_EXPLANATION } from "./contracts/standing";

export interface RefusedObservation {
  observationId: string;
  adapterId: string;
  reason: string;
}

export interface AdapterReport {
  adapterId: string;
  name: string;
  method: string;
  synthetic: boolean;
  observationCount: number;
  authorisation: string;
  limitations: readonly string[];
  notCollected: readonly string[];
  freshness: AdapterReadResult["freshness"];
  error: string | null;
}

export interface KnowledgeStatement {
  statement: string;
  standing: string;
  standingExplanation: string;
  evidenceCount: number;
  synthetic: boolean;
  lens: string;
}

export interface UnknownStatement {
  field: string;
  absence: TypedAbsence["absence"];
  note: string;
  wouldEnable: string;
  raisedBy: string;
}

export interface EyesProjection {
  window: ObservationWindow;
  now: string;
  adapters: readonly AdapterReport[];
  observations: readonly EyesObservation[];
  /** Observations Eyes refused to accept. Refusal is evidence, so it is kept. */
  refused: readonly RefusedObservation[];
  lensResults: readonly LensResultV1[];
  recommendations: readonly RecommendationV1[];
  sufficiency: SufficiencyReading;
  knows: readonly KnowledgeStatement[];
  doesNotKnow: readonly UnknownStatement[];
  /** True when every contributing adapter was synthetic. */
  allSynthetic: boolean;
}

export interface RunEyesOptions {
  adapters: readonly ObservationAdapterV1[];
  window: ObservationWindow;
  now: string;
  /** Set when the operator explicitly asked, which changes gate wording. */
  trigger?: "unsolicited" | "requested";
}

export async function runEyes(options: RunEyesOptions): Promise<EyesProjection> {
  const { adapters, window, now } = options;
  const trigger = options.trigger ?? "unsolicited";

  const observations: EyesObservation[] = [];
  const refused: RefusedObservation[] = [];
  const reports: AdapterReport[] = [];
  const adapterGaps: Array<{ adapterId: string; gap: TypedAbsence }> = [];

  for (const adapter of adapters) {
    try {
      const result = await adapter.observe(window);
      let accepted = 0;
      for (const observation of result.observations) {
        try {
          assertNoPii(observation);
          observations.push(observation);
          accepted += 1;
        } catch (error) {
          refused.push({
            observationId: observation.id,
            adapterId: adapter.id,
            reason: error instanceof Error ? error.message : "Refused.",
          });
        }
      }
      for (const gap of result.coverageGaps) adapterGaps.push({ adapterId: adapter.id, gap });
      reports.push({
        adapterId: adapter.id,
        name: adapter.name,
        method: adapter.method,
        synthetic: adapter.synthetic,
        observationCount: accepted,
        authorisation: adapter.authorisation.statement,
        limitations: adapter.reliability.knownLimitations,
        notCollected: adapter.reliability.notCollected,
        freshness: result.freshness,
        error: null,
      });
    } catch (error) {
      reports.push({
        adapterId: adapter.id,
        name: adapter.name,
        method: adapter.method,
        synthetic: adapter.synthetic,
        observationCount: 0,
        authorisation: adapter.authorisation.statement,
        limitations: adapter.reliability.knownLimitations,
        notCollected: adapter.reliability.notCollected,
        freshness: adapter.freshness(),
        error: error instanceof Error ? error.message : "Adapter failed to read.",
      });
    }
  }

  const byId = new Map(observations.map((o) => [o.id, o]));
  const lensInput = { observations, byId, now };
  const lensResults = ANALYST_LENSES.flatMap((lens) => lens.analyse(lensInput));

  const sufficiency = readSufficiency(observations, lensResults, now);
  const recommendations = buildRecommendations(lensResults, sufficiency, window, now, trigger);

  const knows: KnowledgeStatement[] = lensResults
    .filter((r) => r.standing !== "unknown" && r.evidence.length > 0)
    .map((r) => ({
      statement: r.statement,
      standing: r.standing,
      standingExplanation: STANDING_EXPLANATION[r.standing],
      evidenceCount: r.evidence.length,
      synthetic: r.synthetic,
      lens: r.lensId,
    }));

  const doesNotKnow: UnknownStatement[] = [
    ...lensResults.flatMap((r) =>
      r.coverageGaps.map((gap) => ({
        field: gap.field,
        absence: gap.absence,
        note: gap.note ?? "",
        wouldEnable: gap.wouldEnable,
        raisedBy: r.lensId,
      })),
    ),
    ...adapterGaps.map(({ adapterId, gap }) => ({
      field: gap.field,
      absence: gap.absence,
      note: gap.note ?? "",
      wouldEnable: "Broader coverage from this source.",
      raisedBy: adapterId,
    })),
  ];

  return {
    window,
    now,
    adapters: reports,
    observations,
    refused,
    lensResults,
    recommendations,
    sufficiency,
    knows,
    doesNotKnow,
    allSynthetic: reports.length > 0 && reports.every((r) => r.synthetic),
  };
}

/**
 * Turn the lens results worth acting on into gated proposals.
 *
 * Only `pressing` and `notable` results with real evidence become proposals —
 * an `unknown` never becomes advice, which is the point of rule 3 in
 * `sealLensResult`.
 */
function buildRecommendations(
  lensResults: readonly LensResultV1[],
  sufficiency: SufficiencyReading,
  window: ObservationWindow,
  now: string,
  trigger: "unsolicited" | "requested",
): RecommendationV1[] {
  const actionable = lensResults.filter(
    (r) => r.evidence.length > 0 && (r.severity === "pressing" || r.severity === "notable"),
  );

  return actionable.map((result) =>
    sealRecommendation(
      {
        id: `rec.${result.id}`,
        title: proposalTitle(result),
        proposal:
          `One option worth considering: ${proposalBody(result)} ` +
          "This is a proposal for a person to weigh, not an instruction, and Eyes will not " +
          "make the change itself.",
        trigger,
        basedOn: [result],
        evidenceSummary:
          `${result.evidence.length} observation(s), standing "${result.standing}".` +
          (result.synthetic ? " All evidence is synthetic demo data." : ""),
        coverageState:
          result.coverageGaps.length === 0
            ? "No coverage gaps declared for this finding."
            : `Known gaps: ${result.coverageGaps.map((g) => g.field).join(", ")}.`,
        affectedRoles: result.affects.filter((a) => a.kind === "role").map((a) => a.ref),
        affectedWorkflows: result.affects.filter((a) => a.kind === "workflow").map((a) => a.ref),
        affectedAccounts: [],
        alternatives: [
          { option: "Do nothing and keep watching.", tradeoff: "Costs nothing; the pattern may or may not persist." },
          { option: "Investigate the cause before changing anything.", tradeoff: "Slower, but avoids acting on a misread." },
        ],
        expectedBenefit: "Less repeated work at the point identified, if the reading is correct.",
        risks: [
          "The reading may be an artefact of what Eyes cannot see.",
          ...result.coverageGaps.map((g) => `Unknown: ${g.field} — ${g.wouldEnable}`),
        ],
        costs: ["Someone's attention to check whether the pattern is real."],
        reversibility: "reversible",
        falsifiedBy: result.falsifiedBy ?? "Evidence that contradicts the underlying finding.",
        observationWindow: { from: window.from, to: window.to },
      },
      sufficiency,
      now,
    ),
  );
}

function proposalTitle(result: LensResultV1): string {
  const target = result.affects[0]?.ref;
  return target ? `Look at ${target}` : `Look at ${result.lensId.replace(".", " ")}`;
}

function proposalBody(result: LensResultV1): string {
  return `${result.statement} It may be worth checking whether that is intended.`;
}
