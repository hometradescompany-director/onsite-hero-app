// Atlas Cloud — pure token/cost estimator composer.
//
// Composes existing primitives only: estimateTokens + estimateVertexCostAud +
// assessSpend for the verdict, and the CropZero stable digest for a
// deterministic fingerprint of the exact input that was priced.
// No I/O, no model call, no persistence.

import {
  assessSpend,
  estimateTokens,
  estimateVertexCostAud,
  DEFAULT_MODEL_RATES,
  type SpendVerdict,
} from "./budgets";
import { DEFAULT_BUDGET_SETTINGS, type CloudBudgetSettings } from "./types";
import { stableDigest } from "@/cropzero/protocol/hash";

export const TOKEN_ESTIMATE_MODELS = Object.keys(DEFAULT_MODEL_RATES);

/** Number of cells per row/column in the fingerprint glyph. */
export const FINGERPRINT_GRID = 4;

export interface TokenEstimateInput {
  model: string;
  text: string;
  maxOutputTokens: number;
  calls: number;
  spentTodayAud: number;
  spentThisMonthAud: number;
  settings?: CloudBudgetSettings;
}

export interface TokenEstimate {
  model: string;
  knownModel: boolean;
  inputTokens: number;
  outputTokens: number;
  calls: number;
  perCallAud: number;
  totalAud: number;
  verdict: SpendVerdict;
  reason: string;
  remainingTodayAud: number;
  remainingMonthAud: number;
  /** Deterministic digest of the canonical priced input. */
  digest: string;
  /** FINGERPRINT_GRID² palette indices derived from the digest. */
  fingerprintCells: number[];
}

/** Palette slots the UI maps onto semantic design tokens. */
export const FINGERPRINT_PALETTE_SIZE = 6;

export function fingerprintCells(digest: string): number[] {
  const cells: number[] = [];
  const total = FINGERPRINT_GRID * FINGERPRINT_GRID;
  for (let i = 0; i < total; i += 1) {
    const char = digest[i % digest.length] ?? "0";
    const value = Number.parseInt(char, 16);
    cells.push((Number.isNaN(value) ? 0 : value) % FINGERPRINT_PALETTE_SIZE);
  }
  return cells;
}

export function buildTokenEstimate(input: TokenEstimateInput): TokenEstimate {
  const settings = input.settings ?? DEFAULT_BUDGET_SETTINGS;
  const model = input.model;
  const knownModel = Object.prototype.hasOwnProperty.call(DEFAULT_MODEL_RATES, model);

  const calls = Math.max(1, Math.floor(Number.isFinite(input.calls) ? input.calls : 1));
  const maxOutputTokens = Math.max(
    0,
    Math.floor(Number.isFinite(input.maxOutputTokens) ? input.maxOutputTokens : 0),
  );

  const inputTokens = estimateTokens(input.text ?? "");
  const perCallAud = estimateVertexCostAud(model, inputTokens, maxOutputTokens);
  const totalAud = round(perCallAud * calls, 6);

  const assessment = assessSpend(
    {
      service: "vertex_ai",
      estimatedAud: totalAud,
      spentTodayAud: input.spentTodayAud,
      spentThisMonthAud: input.spentThisMonthAud,
    },
    settings,
  );

  const digest = stableDigest({
    model,
    text: input.text ?? "",
    maxOutputTokens,
    calls,
  });

  return {
    model,
    knownModel,
    inputTokens,
    outputTokens: maxOutputTokens,
    calls,
    perCallAud,
    totalAud,
    verdict: assessment.verdict,
    reason: assessment.reason,
    remainingTodayAud: assessment.remainingTodayAud,
    remainingMonthAud: assessment.remainingMonthAud,
    digest,
    fingerprintCells: fingerprintCells(digest),
  };
}

function round(n: number, dp: number): number {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
}
