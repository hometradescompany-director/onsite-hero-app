// Candidate construction — pure. Ties custody, classification, interpretation,
// privacy and reconciliation together without doing any I/O.

import type { CustodyEntry } from "@/modules/provenance-intake/types";
import type { SelfAspect } from "../types";
import { verifyCustodyEntry } from "./custody-gate";
import { classifyByFilename } from "./classify";
import { screenText } from "./privacy";
import { reconcile } from "./reconcile";
import { applyEmissionDecision } from "./emission";
import type { RawInterpretation } from "./interpreter";
import type {
  ContradictionRef,
  EvidenceRef,
  HistoricalTransitionCandidate,
  InterpretationUsage,
} from "./types";

export interface BuildCandidateInput {
  entry: CustodyEntry;
  interpretation: RawInterpretation;
  usage: InterpretationUsage | null;
  interpretationSource: HistoricalTransitionCandidate["interpretationSource"];
  aspect?: SelfAspect;
  evidence?: readonly EvidenceRef[];
  contradictions?: readonly ContradictionRef[];
  recordedAt: string;
  zone?: HistoricalTransitionCandidate["zone"];
}

export type BuildCandidateResult =
  | { ok: true; candidate: HistoricalTransitionCandidate }
  | { ok: false; reason: "custody_unverified"; detail: string };

/**
 * Occurrence time comes ONLY from evidence visible in the material, or from a
 * filename-derived candidate. Custody copy time, upload time and model-call
 * time are never substituted.
 */
function resolveOccurredAt(
  entry: CustodyEntry,
  interpretation: RawInterpretation,
): { occurredAt: string | null; absence: string | null } {
  if (interpretation.visibleTimestamp) {
    const parsed = Date.parse(interpretation.visibleTimestamp);
    if (!Number.isNaN(parsed)) {
      return { occurredAt: new Date(parsed).toISOString(), absence: null };
    }
  }
  if (entry.captureTimeCandidate) {
    return { occurredAt: entry.captureTimeCandidate.value, absence: null };
  }
  return { occurredAt: null, absence: "no visible or filename-established occurrence time" };
}

export function buildCandidate(input: BuildCandidateInput): BuildCandidateResult {
  const verdict = verifyCustodyEntry(input.entry);
  if (!verdict.verified) {
    return { ok: false, reason: "custody_unverified", detail: verdict.reason };
  }

  const privacy = screenText(
    [input.interpretation.summary, ...input.interpretation.identifiers].join(" \u00b7 "),
  );
  const summary = privacy.withhold
    ? "Sensitive material detected in the source; the claim was withheld."
    : screenText(input.interpretation.summary).sanitized;

  const { occurredAt, absence } = resolveOccurredAt(input.entry, input.interpretation);
  const reconciliation = reconcile({
    candidate: { summary, occurredAt, identifiers: input.interpretation.identifiers },
    evidence: input.evidence ?? [],
    ...(input.contradictions ? { contradictions: input.contradictions } : {}),
  });

  const draft: HistoricalTransitionCandidate = {
    candidateId: `${verdict.ref.sourceFileId}:${verdict.ref.custodySha256.slice(0, 12)}`,
    aspect: input.aspect ?? "implementation_state",
    summary,
    zone: input.zone ?? "external",
    // Ceiling is `derived`; model confidence never raises standing.
    standing: input.interpretationSource === "steward_assertion" ? "asserted" : "derived",
    occurredAt,
    occurredAtAbsence: absence,
    recordedAt: input.recordedAt,
    confidence: input.interpretation.confidence,
    custody: verdict.ref,
    category: classifyByFilename(input.entry.originalName),
    evidence: [...(input.evidence ?? [])],
    corroboratedBy: reconciliation.corroboratedBy,
    contradictions: reconciliation.contradictions,
    unresolved: reconciliation.unresolved,
    interpretationSource: input.interpretationSource,
    usage: input.usage,
    redacted: privacy.redacted,
    sensitiveWithheld: privacy.withhold,
    eligibility: reconciliation.eligibility,
    ineligibilityReason: reconciliation.reason,
    dedupKey: null,
    emittedEventName: null,
  };

  return { ok: true, candidate: applyEmissionDecision(draft) };
}
