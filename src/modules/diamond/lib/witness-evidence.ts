/**
 * Read-only Diamond projection of a verified Witness chain.
 * Witness remains the evidence owner. This adapter grants no authority.
 */
import type { VerificationReport } from "../../../witness/protocol/types";

export type WitnessEvidenceStanding = "verified" | "unverified";
export interface DiamondWitnessEvidence {
  readonly standing: WitnessEvidenceStanding;
  readonly reason:
    | "verified_chain"
    | "empty_chain"
    | "verification_findings"
    | "missing_signatures"
    | "inconsistent_report";
  readonly headHash: string | null;
  readonly entryCount: number;
  readonly verifiedAt: string;
  readonly findingCodes: readonly string[];
}

/**
 * A clean hash chain is evidence of integrity and device attribution, NOT
 * evidence of factual truth, operator approval, skill activation or recovery.
 * Caller must obtain report from Recorder.verify(), never client-supplied claims.
 */
export function projectWitnessVerification(report: VerificationReport): DiamondWitnessEvidence {
  const codes = report.findings.map((f) => f.code);
  const consistent =
    Number.isSafeInteger(report.entryCount) &&
    report.entryCount >= 0 &&
    Number.isSafeInteger(report.signaturesChecked) &&
    report.signaturesChecked >= 0 &&
    report.signaturesChecked <= report.entryCount &&
    typeof report.verifiedAt === "string" &&
    !Number.isNaN(Date.parse(report.verifiedAt)) &&
    (report.entryCount === 0
      ? report.headHash === null
      : typeof report.headHash === "string" && report.headHash.length > 0) &&
    report.intact === (codes.length === 0);
  const reason = !consistent
    ? "inconsistent_report"
    : report.entryCount === 0
      ? "empty_chain"
      : codes.length
        ? "verification_findings"
        : report.signaturesChecked !== report.entryCount
          ? "missing_signatures"
          : "verified_chain";
  return {
    standing: reason === "verified_chain" ? "verified" : "unverified",
    reason,
    headHash: report.headHash,
    entryCount: report.entryCount,
    verifiedAt: report.verifiedAt,
    findingCodes: codes,
  };
}
