// C16 §§3–5 — evidence classification and incongruence detection.
//
// Pure. The single most important invariant in this file: suspicion,
// hypothesis, model, moral judgement and unresolved material can NEVER
// ground an Atlas action. Only adjudicated wrongdoing or corroborated fact
// may do so, and even then only through an authorised action path.

import type {
  EpistemicStanding,
  EvidenceAssessment,
  EvidenceInput,
  IncongruenceAssessment,
  IncongruenceSignal,
} from "../types";

const clamp01 = (n: number) => (Number.isNaN(n) ? 0 : Math.max(0, Math.min(1, n)));

/** Standings that may never, under any circumstance, ground an action. */
export const NON_ACTIONABLE_STANDINGS: ReadonlySet<EpistemicStanding> = new Set([
  "suspicion",
  "hypothesis",
  "model",
  "moral_judgement",
  "unresolved",
  "inference",
  "testimony",
]);

const CANONICAL_TESTIMONY_LABEL =
  "High-value firsthand testimony; specific action observed; surrounding context " +
  "supported; final destination, intent, or consequence not independently corroborated.";

export function classifyEvidence(input: EvidenceInput): EvidenceAssessment {
  const corroborations = Math.max(0, input.independentCorroborations ?? 0);
  const corroborated = corroborations >= 2;

  let standing: EpistemicStanding;
  let investigativeValue = 0.4;
  let confidence = 0.5;
  let label: string;
  let reason: string;

  if (input.adjudicated) {
    standing = "verified_wrongdoing";
    investigativeValue = 0.3;
    confidence = 0.95;
    label = "Verified wrongdoing; established through adjudication.";
    reason = "An adjudicating process established the finding. Punitive weight is admissible.";
  } else if (input.normative) {
    standing = "moral_judgement";
    investigativeValue = 0.2;
    confidence = 0.4;
    label = "Moral judgement; a normative claim, not a finding of fact.";
    reason = "Claim carries an 'ought'. It is never evidence of what occurred.";
  } else {
    switch (input.evidenceClass) {
      case "direct_observation":
      case "forensic":
        standing = corroborated ? "fact" : "testimony";
        investigativeValue = 0.85;
        confidence = corroborated ? 0.9 : 0.65;
        label = corroborated
          ? "Corroborated direct/forensic evidence."
          : "Uncorroborated direct/forensic evidence; strong but singular.";
        reason = corroborated
          ? "Two or more independent sources establish the same specific assertion."
          : "Single-source observation. Strong lead, not proof.";
        break;
      case "firsthand_report":
        standing = "testimony";
        investigativeValue = input.specificActionObserved ? 0.9 : 0.6;
        confidence = input.consequenceCorroborated ? 0.75 : 0.55;
        label = input.specificActionObserved && !input.consequenceCorroborated
          ? CANONICAL_TESTIMONY_LABEL
          : "Firsthand testimony; treated seriously, not treated as proof.";
        reason =
          "Testimony is never dismissed for absence from reporting, and never " +
          "inflated into certainty without corroboration.";
        break;
      case "secondhand_report":
        standing = "testimony";
        investigativeValue = 0.45;
        confidence = 0.35;
        label = "Secondhand report; attribution chain incomplete.";
        reason = "Reported at one remove. Requires a firsthand anchor before it can strengthen.";
        break;
      case "documentary":
      case "public_record":
        standing = corroborated ? "fact" : "testimony";
        investigativeValue = 0.7;
        confidence = corroborated ? 0.85 : 0.6;
        label = "Documentary/public record evidence.";
        reason = "Documents establish what was written, not necessarily what occurred.";
        break;
      case "institutional_statement":
        standing = "testimony";
        investigativeValue = 0.5;
        confidence = 0.4;
        label = "Institutional statement; establishes the institution's position only.";
        reason =
          "An institutional statement is never treated as automatically complete. " +
          "Ask what it carefully avoids establishing.";
        break;
      case "inferred_supply_chain":
        standing = "inference";
        investigativeValue = 0.65;
        confidence = 0.4;
        label = "Inferred from supply-chain structure; not observed.";
        reason = "Structural inference. Plausible mechanism, unproven instance.";
        break;
      case "unresolved_discrepancy":
        standing = "unresolved";
        investigativeValue = 0.75;
        confidence = 0.25;
        label = "Unresolved discrepancy; recorded rather than resolved.";
        reason = "Nothing is fabricated to close the gap. The gap itself is the record.";
        break;
      default:
        standing = "unresolved";
        label = "Unclassified material.";
        reason = "Unknown evidence class. Fails closed to unresolved.";
    }
  }

  // Absence from the public record may only LOWER confidence. It can never
  // raise suspicion or investigative value. (C16 §5.)
  if (input.publicRecordSilent) {
    confidence = clamp01(confidence - 0.1);
  }

  const mayGroundAction = standing === "verified_wrongdoing" || standing === "fact";
  const punitiveWeight = standing === "verified_wrongdoing" ? clamp01(confidence) : 0;

  return {
    standing,
    mayGroundAction,
    requiresHumanReview: !mayGroundAction,
    investigativeValue: Number(clamp01(investigativeValue).toFixed(3)),
    punitiveWeight: Number(punitiveWeight.toFixed(3)),
    confidence: Number(clamp01(confidence).toFixed(3)),
    label,
    reason,
  };
}

const FALSIFIERS: Record<IncongruenceSignal, string> = {
  narrow_denial: "What broader question would the denial fail if asked directly?",
  contractor_fragmentation: "Which single party holds the contract covering the whole chain?",
  intermediary_obscures_end_user: "Who is the final end user named on the delivery record?",
  answers_smaller_question: "What was the original question, and who narrowed it?",
  records_altered_or_deleted: "Does an independent archive hold the prior version?",
  unexplained_classification_change: "What statutory basis was cited for the change?",
  private_profit_public_risk: "Who is contractually liable for long-term remediation?",
  legality_presented_as_legitimacy: "What harm remains lawful but unaddressed?",
  no_actor_owns_whole_chain: "Which party has authority to halt the entire chain?",
};

export function assessIncongruence(signals: IncongruenceSignal[]): IncongruenceAssessment {
  const unique = Array.from(new Set(signals));
  // Saturating, not linear: many weak signals never reach certainty.
  const inquiryPriority = clamp01(1 - Math.pow(0.75, unique.length));

  return {
    signals: unique,
    inquiryPriority: Number(inquiryPriority.toFixed(3)),
    impliesGuilt: false,
    falsifiers: unique.map((s) => FALSIFIERS[s]),
    reason:
      unique.length === 0
        ? "No incongruence signals recorded."
        : `${unique.length} incongruence signal(s) raise inquiry priority. ` +
          "Secrecy is not evidence of wrongdoing; each signal is paired with a falsifier.",
  };
}
