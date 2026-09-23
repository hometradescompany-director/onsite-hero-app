import type { Field } from "@/modules/software/types";
import type { FederationEvidence } from "./index";

/**
 * Product-level evidence seam for HumanAgencyBoundary/v1.
 *
 * The federation boundary states constitutional guarantees. This receipt does
 * not make those guarantees true by declaration; it records the evidence a
 * product can actually supply for each one.
 */
export const HUMAN_AGENCY_EVIDENCE_CONTRACT = "HumanAgencyEvidence/v1" as const;

export const HUMAN_AGENCY_GUARANTEES = [
  "personal-data-control",
  "portable-exit",
  "provider-choice",
  "observation-not-authority",
  "cognitive-liberty",
  "purpose-bound-personalization",
] as const;

export type HumanAgencyGuarantee = (typeof HUMAN_AGENCY_GUARANTEES)[number];

export type HumanAgencyEvidenceStanding =
  | "unknown"
  | "declared"
  | "implemented"
  | "tested";

export interface HumanAgencyGuaranteeEvidence {
  readonly guarantee: HumanAgencyGuarantee;
  readonly standing: HumanAgencyEvidenceStanding;
  readonly evidence: readonly FederationEvidence[];
  readonly note?: string;
}

export interface OpenProtocolInteroperabilityEvidence {
  /**
   * Protocol name is typed evidence. Unknown stays unknown until a product
   * names and proves an interoperability target.
   */
  readonly protocol: Field<string>;
  readonly standing: "unknown" | "declared" | "tested";
  readonly evidence: readonly FederationEvidence[];
  readonly note?: string;
}

export interface HumanAgencyEvidenceReceipt {
  readonly contract: typeof HUMAN_AGENCY_EVIDENCE_CONTRACT;
  readonly softwareId: string;
  readonly generatedAt: string;
  readonly guarantees: readonly HumanAgencyGuaranteeEvidence[];
  readonly openProtocolInteroperability: OpenProtocolInteroperabilityEvidence;
}

export interface HumanAgencyEvidenceViolation {
  readonly softwareId: string;
  readonly rule:
    | "contract-version"
    | "identity"
    | "timestamp"
    | "guarantee-completeness"
    | "guarantee-evidence"
    | "open-protocol-evidence";
  readonly detail: string;
}

function hasEvidenceKind(
  evidence: readonly FederationEvidence[],
  kinds: readonly FederationEvidence["kind"][],
): boolean {
  return evidence.some((item) => kinds.includes(item.kind));
}

/**
 * Validate evidence without converting aspiration into proof.
 *
 * - unknown must remain evidence-free and explain what is unknown;
 * - declared requires a source record;
 * - implemented requires code or runtime evidence;
 * - tested requires test or runtime evidence;
 * - every constitutional guarantee appears exactly once;
 * - open-protocol conformance cannot be inferred from architectural alignment.
 */
export function validateHumanAgencyEvidenceReceipt(
  receipt: HumanAgencyEvidenceReceipt,
): HumanAgencyEvidenceViolation[] {
  const out: HumanAgencyEvidenceViolation[] = [];
  const fail = (
    rule: HumanAgencyEvidenceViolation["rule"],
    detail: string,
  ) => out.push({ softwareId: receipt.softwareId, rule, detail });

  if (receipt.contract !== HUMAN_AGENCY_EVIDENCE_CONTRACT) {
    fail("contract-version", `Unexpected evidence contract tag: ${String(receipt.contract)}`);
  }
  if (!receipt.softwareId.trim()) {
    fail("identity", "softwareId must be a stable non-empty slug.");
  }
  if (Number.isNaN(Date.parse(receipt.generatedAt))) {
    fail("timestamp", "generatedAt must be a parseable timestamp.");
  }

  const seen = new Set<HumanAgencyGuarantee>();
  for (const item of receipt.guarantees) {
    if (seen.has(item.guarantee)) {
      fail("guarantee-completeness", `Duplicate guarantee evidence: ${item.guarantee}.`);
      continue;
    }
    seen.add(item.guarantee);

    if (item.standing === "unknown") {
      if (item.evidence.length > 0) {
        fail(
          "guarantee-evidence",
          `${item.guarantee} is unknown but carries evidence; classify the evidence or keep the state unknown.`,
        );
      }
      if (!item.note?.trim()) {
        fail(
          "guarantee-evidence",
          `${item.guarantee} is unknown and must state what remains unknown.`,
        );
      }
    } else if (item.standing === "declared") {
      if (item.evidence.length === 0) {
        fail(
          "guarantee-evidence",
          `${item.guarantee} is declared without a source record.`,
        );
      }
    } else if (item.standing === "implemented") {
      if (!hasEvidenceKind(item.evidence, ["code", "runtime"])) {
        fail(
          "guarantee-evidence",
          `${item.guarantee} claims implementation without code or runtime evidence.`,
        );
      }
    } else if (!hasEvidenceKind(item.evidence, ["test", "runtime"])) {
      fail(
        "guarantee-evidence",
        `${item.guarantee} claims tested standing without test or runtime evidence.`,
      );
    }
  }

  for (const guarantee of HUMAN_AGENCY_GUARANTEES) {
    if (!seen.has(guarantee)) {
      fail("guarantee-completeness", `Missing guarantee evidence: ${guarantee}.`);
    }
  }

  const open = receipt.openProtocolInteroperability;
  if (open.standing === "unknown") {
    if (open.protocol.kind !== "unknown") {
      fail(
        "open-protocol-evidence",
        "Open-protocol standing is unknown but a protocol name is asserted.",
      );
    }
    if (open.evidence.length > 0) {
      fail(
        "open-protocol-evidence",
        "Open-protocol standing is unknown but evidence is attached; classify it before making a claim.",
      );
    }
    if (!open.note?.trim()) {
      fail(
        "open-protocol-evidence",
        "Unknown open-protocol interoperability must state what remains unverified.",
      );
    }
  } else {
    if (open.protocol.kind !== "known") {
      fail(
        "open-protocol-evidence",
        "Declared or tested interoperability must name the protocol with provenance.",
      );
    }
    if (open.standing === "declared" && open.evidence.length === 0) {
      fail(
        "open-protocol-evidence",
        "Declared interoperability requires a source record.",
      );
    }
    if (
      open.standing === "tested" &&
      !hasEvidenceKind(open.evidence, ["test", "runtime"])
    ) {
      fail(
        "open-protocol-evidence",
        "Tested interoperability requires test or runtime evidence.",
      );
    }
  }

  return out;
}
