import { describe, expect, it } from "vitest";
import {
  FORGE_MEDIA_HANDOFF_CONTRACT,
  FORGE_MEDIA_PRODUCER,
  validateForgeMediaHandoff,
  type ForgeMediaHandoffV1,
} from "@/contracts/forge-media-handoff/v1";

function validHandoff(): ForgeMediaHandoffV1 {
  return {
    contract: FORGE_MEDIA_HANDOFF_CONTRACT,
    producerSoftwareId: FORGE_MEDIA_PRODUCER,
    handoffId: "handoff:forge:art-007",
    artifactRef: "forge:artifact:art-007",
    parentRefs: ["forge:artifact:art-006"],
    transformationCount: 2,
    manifestDigest: { kind: "known", value: "abc123", algorithm: "sha256" },
    sidecarDigests: [{ kind: "unknown", reason: "no sidecar digest supplied" }],
    rightsStanding: "unknown",
    protectedRegionStatuses: ["preserved", "indeterminate"],
    recordedAt: { kind: "known", value: "2026-09-08T08:17:54Z" },
    privacy: {
      containsRawMedia: false,
      containsPromptText: false,
      containsPii: false,
    },
    grantsAuthority: false,
  };
}

describe("ForgeMediaHandoff/v1", () => {
  it("accepts a bounded evidence-only handoff", () => {
    expect(validateForgeMediaHandoff(validHandoff())).toEqual([]);
  });

  it("preserves typed unknown evidence rather than inventing completeness", () => {
    const handoff = validHandoff() as any;
    handoff.manifestDigest = { kind: "unknown", reason: "digest is computed outside Forge" };
    handoff.recordedAt = { kind: "unknown", reason: "producer timestamp not supplied" };
    expect(validateForgeMediaHandoff(handoff)).toEqual([]);
  });

  it("rejects raw media, prompt text, PII and authority crossing", () => {
    const handoff = {
      ...validHandoff(),
      rawMedia: "base64-not-allowed",
      promptText: "do not cross",
      privacy: {
        containsRawMedia: true,
        containsPromptText: true,
        containsPii: true,
      },
      grantsAuthority: true,
    };
    const violations = validateForgeMediaHandoff(handoff).join(" ");
    expect(violations).toContain("rawMedia");
    expect(violations).toContain("promptText");
    expect(violations).toContain("raw media may not cross");
    expect(violations).toContain("prompt text may not cross");
    expect(violations).toContain("PII may not cross");
    expect(violations).toContain("grantsAuthority must be false");
  });

  it("rejects untyped missing digest and rights standing", () => {
    const handoff = {
      ...validHandoff(),
      manifestDigest: null,
      rightsStanding: "assumed",
    };
    const violations = validateForgeMediaHandoff(handoff).join(" ");
    expect(violations).toContain("manifestDigest must be a typed digest reference");
    expect(violations).toContain("rightsStanding must be unknown, declared or verified");
  });

  it("rejects malformed producer, artifact and transformation identity", () => {
    const handoff = {
      ...validHandoff(),
      producerSoftwareId: "atlas",
      artifactRef: "",
      transformationCount: -1,
    };
    const violations = validateForgeMediaHandoff(handoff).join(" ");
    expect(violations).toContain("producerSoftwareId must equal world-weaver");
    expect(violations).toContain("artifactRef must be non-empty");
    expect(violations).toContain("transformationCount must be a non-negative integer");
  });

  it("accepts optional typed likeness-rights evidence without breaking v1 producers", () => {
    const handoff = {
      ...validHandoff(),
      likenessRightsEvidence: {
        standing: "verified",
        evidenceRef: {
          kind: "known",
          ref: "rights:subject-a",
          sourceType: "source_manifest",
        },
        subjectCount: 1,
        assessedAt: "2026-09-20T01:00:00Z",
      },
    };
    expect(validateForgeMediaHandoff(handoff)).toEqual([]);
    expect(validateForgeMediaHandoff(validHandoff())).toEqual([]);
  });

  it("refuses verified likeness standing without known evidence", () => {
    const handoff = {
      ...validHandoff(),
      likenessRightsEvidence: {
        standing: "verified",
        evidenceRef: { kind: "unknown", reason: "not located" },
        subjectCount: 1,
        assessedAt: "2026-09-20T01:00:00Z",
      },
    };
    const violations = validateForgeMediaHandoff(handoff).join(" ");
    expect(violations).toContain("verified likeness rights require known evidence");
  });

  it("keeps unknown likeness evidence from carrying known evidence as fact", () => {
    const handoff = {
      ...validHandoff(),
      likenessRightsEvidence: {
        standing: "unknown",
        evidenceRef: {
          kind: "known",
          ref: "rights:assertion-only",
          sourceType: "operator_evidence",
        },
        subjectCount: 1,
        assessedAt: "2026-09-20T01:00:00Z",
      },
    };
    const violations = validateForgeMediaHandoff(handoff).join(" ");
    expect(violations).toContain("unknown likeness rights may not carry evidence as verified fact");
  });

  it.each([undefined, null, "known", 1, true, []])(
    "refuses malformed likeness evidence references (%j) without throwing",
    (evidenceRef) => {
      const handoff = {
        ...validHandoff(),
        likenessRightsEvidence: {
          standing: "verified",
          evidenceRef,
          subjectCount: 1,
          assessedAt: "2026-09-20T01:00:00Z",
        },
      };
      const violations = validateForgeMediaHandoff(handoff).join(" ");
      expect(violations).toContain("likenessRightsEvidence.evidenceRef must be typed");
      expect(violations).toContain("verified likeness rights require known evidence");
    },
  );

});
