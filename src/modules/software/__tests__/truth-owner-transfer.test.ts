import { describe, expect, it } from "vitest";
import {
  evaluateTruthOwnerTransfer,
  type TransferProposal,
} from "../truth-owner-transfer";

const complete: TransferProposal = {
  subjectId: "homeflow.product-truth",
  from: "atlas",
  to: "product",
  decidedBy: "Jarrod Cobb",
  decidedAt: "2026-09-11T00:00:00.000Z",
  provenanceRef: "docs/integration/atlas-consolidation-2026-09-11.md",
  priorOwnerRelinquished: true,
  readersRepointed: true,
  copyExistsAtDestination: true,
};

describe("truth-owner transfer", () => {
  it("transfers only with complete evidence", () => {
    const j = evaluateTruthOwnerTransfer(complete);
    expect(j.outcome).toBe("transferred");
    expect(j.canonicalOwnerAfter).toBe("product");
  });

  it("treats a copy without relinquishment as duplication, not transfer", () => {
    const j = evaluateTruthOwnerTransfer({ ...complete, priorOwnerRelinquished: false });
    expect(j.outcome).toBe("duplicated_not_transferred");
    expect(j.canonicalOwnerAfter).toBe("atlas");
  });

  it("refuses anonymous transfer and keeps the prior owner", () => {
    const j = evaluateTruthOwnerTransfer({
      ...complete,
      decidedBy: null,
      copyExistsAtDestination: false,
    });
    expect(j.outcome).toBe("refused");
    expect(j.canonicalOwnerAfter).toBe("atlas");
  });
});
