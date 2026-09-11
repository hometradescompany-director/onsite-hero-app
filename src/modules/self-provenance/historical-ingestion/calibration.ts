// 25-image calibration harness — deterministic selection + honest accounting.

import type { CustodyEntry } from "@/modules/provenance-intake/types";
import { verifyCustodyEntry } from "./custody-gate";
import { classifyByFilename, isSkippedCategory, type ClassificationPolicy } from "./classify";
import {
  CALIBRATION_MAX_IMAGES,
  type CalibrationAccounting,
  type HistoricalTransitionCandidate,
  type SourceCategory,
} from "./types";

export interface CalibrationSelection {
  selected: CustodyEntry[];
  skipped: { entry: CustodyEntry; reason: string }[];
  categoryMix: Record<string, number>;
}

/**
 * Round-robin across categories rather than "first 25", so the sample spreads
 * over source kinds. Deterministic: stable input order gives stable output.
 */
export function selectCalibrationSample(
  entries: readonly CustodyEntry[],
  options: { max?: number; policy?: ClassificationPolicy } = {},
): CalibrationSelection {
  const max = Math.min(options.max ?? CALIBRATION_MAX_IMAGES, CALIBRATION_MAX_IMAGES);
  const skipped: { entry: CustodyEntry; reason: string }[] = [];
  const buckets = new Map<SourceCategory, CustodyEntry[]>();
  const order: SourceCategory[] = [];

  for (const entry of entries) {
    const verdict = verifyCustodyEntry(entry);
    if (!verdict.verified) {
      skipped.push({ entry, reason: `custody_unverified: ${verdict.reason}` });
      continue;
    }
    if (!entry.mimeType.startsWith("image/")) {
      skipped.push({ entry, reason: "unsupported_source_type" });
      continue;
    }
    const category = classifyByFilename(entry.originalName);
    if (isSkippedCategory(category, options.policy)) {
      skipped.push({ entry, reason: `policy_skipped_category: ${category}` });
      continue;
    }
    if (!buckets.has(category)) {
      buckets.set(category, []);
      order.push(category);
    }
    buckets.get(category)!.push(entry);
  }

  const selected: CustodyEntry[] = [];
  let progressed = true;
  while (selected.length < max && progressed) {
    progressed = false;
    for (const category of order) {
      if (selected.length >= max) break;
      const next = buckets.get(category)!.shift();
      if (!next) continue;
      selected.push(next);
      progressed = true;
    }
  }

  for (const category of order) {
    for (const leftover of buckets.get(category)!) {
      skipped.push({ entry: leftover, reason: "calibration_cap_reached" });
    }
  }

  const categoryMix: Record<string, number> = {};
  for (const e of selected) {
    const c = classifyByFilename(e.originalName);
    categoryMix[c] = (categoryMix[c] ?? 0) + 1;
  }

  return { selected, skipped, categoryMix };
}

export function accountCalibration(input: {
  selection: CalibrationSelection;
  candidates: readonly HistoricalTransitionCandidate[];
  /** Atlas text-token heuristic. Labelled, never presented as a prediction. */
  heuristicEstimatedCostAud: number;
}): CalibrationAccounting {
  const { selection, candidates } = input;
  const skipReasons: Record<string, number> = {};
  for (const s of selection.skipped) {
    const key = s.reason.split(":")[0] ?? "unknown";
    skipReasons[key] = (skipReasons[key] ?? 0) + 1;
  }

  let actualInputTokens = 0;
  let actualOutputTokens = 0;
  let actualCostAud = 0;
  for (const c of candidates) {
    if (c.usage?.actual) {
      actualInputTokens += c.usage.inputTokens;
      actualOutputTokens += c.usage.outputTokens;
      actualCostAud += c.usage.estimatedCostAud;
    }
  }

  const accepted = candidates.filter((c) => c.eligibility === "admissible_as_derived");
  const withheld = candidates.filter((c) => c.eligibility === "withheld");
  const seen = new Set<string>();
  let duplicateCount = 0;
  for (const c of candidates) {
    const key = c.custody.custodySha256;
    if (seen.has(key)) duplicateCount += 1;
    else seen.add(key);
  }

  return {
    selectedCount: selection.selected.length,
    skippedCount: selection.skipped.length,
    skipReasons,
    categoryMix: selection.categoryMix,
    actualInputTokens,
    actualOutputTokens,
    actualCostAud,
    heuristicEstimatedCostAud: input.heuristicEstimatedCostAud,
    heuristicComparable: false,
    acceptedCount: accepted.length,
    withheldCount: withheld.length,
    withheldRate: candidates.length ? withheld.length / candidates.length : 0,
    duplicateCount,
    corroboratedCount: candidates.filter((c) => c.corroboratedBy.length > 0).length,
    contradictionCount: candidates.reduce((n, c) => n + c.contradictions.length, 0),
    costPerAcceptedClaimAud: accepted.length ? actualCostAud / accepted.length : null,
  };
}
