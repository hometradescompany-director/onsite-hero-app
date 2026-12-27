import { describe, expect, it } from "vitest";
import {
  compareRelationalTransmissions,
  projectRelationalTransmission,
} from "../relational-transmission";

describe("relational transmission context", () => {
  it("preserves identical content while exposing carrier-context differences", () => {
    const contentRef = "content:reassurance:v1";

    const lowContext = projectRelationalTransmission({
      communicationRef: "comm:one",
      contentRef,
      occurredAt: "2026-09-21T01:00:00.000Z",
      sourceIdentityRef: "identity:source-a",
      recipientIdentityRef: "identity:recipient",
      provenanceRefs: [],
      relationshipEventRefs: [],
      presence: "remote_text",
      observedEffect: {
        effect: "unchanged",
        standing: "observed",
        eventRef: "event:effect-one",
        observedAt: "2026-09-21T01:01:00.000Z",
      },
    });

    const grounded = projectRelationalTransmission({
      communicationRef: "comm:two",
      contentRef,
      occurredAt: "2026-09-21T01:05:00.000Z",
      sourceIdentityRef: "identity:source-b",
      recipientIdentityRef: "identity:recipient",
      relationshipRef: "relationship:long-lived",
      provenanceRefs: ["provenance:source-history"],
      relationshipEventRefs: ["event:relationship-1", "event:relationship-2"],
      presence: "remote_voice",
      observedEffect: {
        effect: "settled",
        standing: "observed",
        eventRef: "event:effect-two",
        observedAt: "2026-09-21T01:06:00.000Z",
      },
    });

    expect(compareRelationalTransmissions(lowContext, grounded)).toEqual({
      sameContent: true,
      effectChanged: true,
      changedContextDimensions: [
        "source",
        "relationship",
        "relationship_history",
        "provenance",
        "presence",
        "timing",
      ],
      causalStanding: "observed_association",
      authorityImplication: "none",
    });
  });

  it("never turns relational context into authority or an aggregate human trust score", () => {
    const projected = projectRelationalTransmission({
      communicationRef: "comm:three",
      contentRef: "content:three",
      occurredAt: "2026-09-21T02:00:00.000Z",
      sourceIdentityRef: "identity:source",
      recipientIdentityRef: "identity:recipient",
      relationshipRef: "relationship:known",
      provenanceRefs: ["provenance:one"],
      relationshipEventRefs: ["event:one"],
      presence: "co_present",
    });

    expect(projected.authorityImplication).toBe("none");
    expect(projected.aggregateTrustScore).toBeNull();
    expect(projected.signals).toEqual({
      sourceKnown: true,
      recipientKnown: true,
      relationshipKnown: true,
      provenancePresent: true,
      relationshipHistoryPresent: true,
      effectObserved: false,
    });
  });

  it("refuses an effect observation that predates the communication", () => {
    expect(() =>
      projectRelationalTransmission({
        communicationRef: "comm:four",
        contentRef: "content:four",
        occurredAt: "2026-09-21T03:00:00.000Z",
        sourceIdentityRef: null,
        recipientIdentityRef: null,
        observedEffect: {
          effect: "settled",
          standing: "observed",
          eventRef: "event:effect-four",
          observedAt: "2026-09-21T02:59:59.000Z",
        },
      }),
    ).toThrow(/cannot precede/);
  });

  it("does not compare materially different content", () => {
    const left = projectRelationalTransmission({
      communicationRef: "comm:left",
      contentRef: "content:left",
      occurredAt: "2026-09-21T04:00:00.000Z",
      sourceIdentityRef: "identity:a",
      recipientIdentityRef: "identity:b",
    });
    const right = projectRelationalTransmission({
      communicationRef: "comm:right",
      contentRef: "content:right",
      occurredAt: "2026-09-21T04:00:01.000Z",
      sourceIdentityRef: "identity:c",
      recipientIdentityRef: "identity:b",
    });

    expect(compareRelationalTransmissions(left, right).causalStanding).toBe(
      "not_comparable",
    );
  });
});
