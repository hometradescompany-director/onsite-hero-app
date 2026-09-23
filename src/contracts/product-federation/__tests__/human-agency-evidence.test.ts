import { describe, expect, it } from "vitest";
import { k, u } from "@/modules/software/types";
import {
  HUMAN_AGENCY_EVIDENCE_CONTRACT,
  HUMAN_AGENCY_GUARANTEES,
  validateHumanAgencyEvidenceReceipt,
  type HumanAgencyEvidenceReceipt,
} from "@/contracts/product-federation/v0";

const prov = { source: "test", confidence: "observed" as const };

function receipt(
  over: Partial<HumanAgencyEvidenceReceipt> = {},
): HumanAgencyEvidenceReceipt {
  return {
    contract: HUMAN_AGENCY_EVIDENCE_CONTRACT,
    softwareId: "example",
    generatedAt: "2026-09-20T01:00:00.000Z",
    guarantees: HUMAN_AGENCY_GUARANTEES.map((guarantee) => ({
      guarantee,
      standing: "tested" as const,
      evidence: [{ source: `${guarantee}.test.ts`, kind: "test" as const }],
    })),
    openProtocolInteroperability: {
      protocol: k("example-open-protocol/v1", prov),
      standing: "tested",
      evidence: [{ source: "interop.test.ts", kind: "test" }],
    },
    ...over,
  };
}

describe("HumanAgencyEvidence/v1", () => {
  it("accepts an evidence-complete receipt", () => {
    expect(validateHumanAgencyEvidenceReceipt(receipt())).toEqual([]);
  });

  it("requires every constitutional guarantee exactly once", () => {
    const r = receipt({
      guarantees: receipt().guarantees.filter(
        (item) => item.guarantee !== "portable-exit",
      ),
    });

    expect(validateHumanAgencyEvidenceReceipt(r).map((x) => x.rule)).toContain(
      "guarantee-completeness",
    );
  });

  it("does not accept a tested guarantee without test or runtime evidence", () => {
    const r = receipt({
      guarantees: receipt().guarantees.map((item) =>
        item.guarantee === "portable-exit"
          ? { ...item, evidence: [{ source: "export.ts", kind: "code" as const }] }
          : item,
      ),
    });

    expect(validateHumanAgencyEvidenceReceipt(r).map((x) => x.rule)).toContain(
      "guarantee-evidence",
    );
  });

  it("keeps an unknown guarantee evidence-free and explained", () => {
    const r = receipt({
      guarantees: receipt().guarantees.map((item) =>
        item.guarantee === "provider-choice"
          ? {
              ...item,
              standing: "unknown" as const,
              evidence: [],
              note: "Provider-switch proof has not been run.",
            }
          : item,
      ),
    });

    expect(validateHumanAgencyEvidenceReceipt(r)).toEqual([]);
  });

  it("keeps open-protocol interoperability typed unknown until proved", () => {
    const r = receipt({
      openProtocolInteroperability: {
        protocol: u("not-yet-declared", "Which open protocol is actually implemented?"),
        standing: "unknown",
        evidence: [],
        note: "No conformance target has been tested.",
      },
    });

    expect(validateHumanAgencyEvidenceReceipt(r)).toEqual([]);
  });

  it("refuses tested interoperability without a named, tested protocol", () => {
    const r = receipt({
      openProtocolInteroperability: {
        protocol: u("status-unknown"),
        standing: "tested",
        evidence: [{ source: "architecture.md", kind: "doc" }],
      },
    });

    expect(validateHumanAgencyEvidenceReceipt(r).map((x) => x.rule)).toContain(
      "open-protocol-evidence",
    );
  });
});
