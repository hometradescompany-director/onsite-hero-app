import { describe, expect, it } from "vitest";

import { assessAdvisoryContribution } from "../index";

describe("Architect–Oracle advisory boundary", () => {
  it("accepts an evidenced structural proposal as advice only", () => {
    expect(
      assessAdvisoryContribution({
        role: "architect",
        kind: "structural_proposal",
        evidenceRefs: ["mem://doctrine/four-layers"],
      }),
    ).toEqual({
      standing: "advisory",
      role: "architect",
      kind: "structural_proposal",
      authority: "none",
      evidenceRefs: ["mem://doctrine/four-layers"],
      confidence: null,
    });
  });

  it("accepts an evidenced consequence forecast without promoting it to authority", () => {
    expect(
      assessAdvisoryContribution({
        role: "oracle",
        kind: "consequence_forecast",
        evidenceRefs: ["event://decision-observed"],
        confidence: 0.72,
      }),
    ).toMatchObject({
      standing: "advisory",
      role: "oracle",
      authority: "none",
      confidence: 0.72,
    });
  });

  it("refuses role and contribution-kind collapse", () => {
    expect(
      assessAdvisoryContribution({
        role: "oracle",
        kind: "structural_proposal",
        evidenceRefs: ["evidence://one"],
      }),
    ).toMatchObject({
      standing: "refused",
      reasons: ["role_kind_mismatch"],
    });
  });

  it("requires evidence for both roles", () => {
    expect(
      assessAdvisoryContribution({
        role: "architect",
        kind: "structural_proposal",
        evidenceRefs: [],
      }),
    ).toMatchObject({
      standing: "refused",
      reasons: ["evidence_required"],
    });
  });

  it.each([-0.01, 1.01, Number.NaN, Number.POSITIVE_INFINITY])(
    "refuses invalid confidence %s",
    (confidence) => {
      expect(
        assessAdvisoryContribution({
          role: "oracle",
          kind: "consequence_forecast",
          evidenceRefs: ["evidence://one"],
          confidence,
        }),
      ).toMatchObject({
        standing: "refused",
        reasons: ["invalid_confidence"],
      });
    },
  );

  it("refuses certainty claims from forecasts", () => {
    expect(
      assessAdvisoryContribution({
        role: "oracle",
        kind: "consequence_forecast",
        evidenceRefs: ["evidence://one"],
        claimsCertainty: true,
      }),
    ).toMatchObject({
      standing: "refused",
      reasons: ["forecast_cannot_claim_certainty"],
    });
  });

  it.each(["architect", "oracle"] as const)(
    "refuses execution authority claimed by %s advice",
    (role) => {
      expect(
        assessAdvisoryContribution({
          role,
          kind: role === "architect" ? "structural_proposal" : "consequence_forecast",
          evidenceRefs: ["evidence://one"],
          claimsExecutionAuthority: true,
        }),
      ).toMatchObject({
        standing: "refused",
        authority: "none",
        reasons: ["advice_cannot_claim_execution_authority"],
      });
    },
  );

  it("reports every independent refusal instead of hiding the path", () => {
    expect(
      assessAdvisoryContribution({
        role: "oracle",
        kind: "structural_proposal",
        evidenceRefs: [],
        confidence: 2,
        claimsCertainty: true,
        claimsExecutionAuthority: true,
      }),
    ).toEqual({
      standing: "refused",
      role: "oracle",
      kind: "structural_proposal",
      authority: "none",
      reasons: [
        "role_kind_mismatch",
        "evidence_required",
        "invalid_confidence",
        "forecast_cannot_claim_certainty",
        "advice_cannot_claim_execution_authority",
      ],
    });
  });
});
