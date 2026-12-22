// Atlas provenance intake — candidate-only reconciliation of GitHub work receipts.

export type GitHubWorkReceiptKind = "issue" | "pull_request" | "commit";
export type EvidenceTargetKind =
  "markdown_document" | "screenshot" | "conversation" | "agent_run" | "atlas_receipt";

export interface GitHubWorkReceipt {
  kind: GitHubWorkReceiptKind;
  repository: string;
  ref: string;
  url: string;
  sourceOccurredAt: string | null;
  observedAt: string;
  sourceIdentityStanding: "source_asserted" | "unverified";
}

export interface EvidenceTarget {
  kind: EvidenceTargetKind;
  ref: string;
  evidenceLevel: "source_bytes" | "source_metadata" | "unknown";
}

export interface DiamondReceiptRelationship {
  receipt: GitHubWorkReceipt;
  target: EvidenceTarget;
  relationship: "candidate_related";
  relationshipStanding: "candidate";
  causalStanding: "not_inferred";
  unknowns: readonly string[];
}

function required(value: string, field: string): void {
  if (!value.trim()) throw new Error(`${field} is required`);
}

/**
 * Produces candidate links only. A GitHub authentication context is not treated
 * as a signed Atlas event receipt, and no causal relationship is inferred.
 */
export function reconcileDiamondWorkReceipts(input: {
  receipts: readonly GitHubWorkReceipt[];
  targets: readonly EvidenceTarget[];
}): DiamondReceiptRelationship[] {
  return input.receipts.flatMap((receipt) => {
    required(receipt.repository, "receipt.repository");
    required(receipt.ref, "receipt.ref");
    required(receipt.url, "receipt.url");
    required(receipt.observedAt, "receipt.observedAt");
    if (!Number.isFinite(Date.parse(receipt.observedAt)))
      throw new Error("receipt.observedAt must be ISO-8601");
    if (
      receipt.sourceOccurredAt !== null &&
      !Number.isFinite(Date.parse(receipt.sourceOccurredAt))
    ) {
      throw new Error("receipt.sourceOccurredAt must be ISO-8601 or null");
    }
    return input.targets.map((target) => {
      required(target.ref, "target.ref");
      return {
        receipt: { ...receipt },
        target: { ...target },
        relationship: "candidate_related" as const,
        relationshipStanding: "candidate" as const,
        causalStanding: "not_inferred" as const,
        unknowns: [
          "No causal relationship is established by this reconciliation.",
          "GitHub authentication is not a signed Atlas event receipt.",
        ],
      };
    });
  });
}
