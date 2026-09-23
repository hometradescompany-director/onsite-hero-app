import { describe, expect, it } from "vitest";
import {
  FORGE_PROVIDER_OBSERVATION_CONTRACT,
  FORGE_PROVIDER_OBSERVATION_PRODUCER,
  validateForgeProviderObservation,
  type ForgeProviderObservationV1,
} from "@/contracts/forge-provider-observation/v1";

function validObservation(): ForgeProviderObservationV1 {
  return {
    contract: FORGE_PROVIDER_OBSERVATION_CONTRACT,
    producerSoftwareId: FORGE_PROVIDER_OBSERVATION_PRODUCER,
    observationId: "provider-observation:openai:sora-2:2026-09-20",
    providerRef: "openai",
    modelRef: "sora-2",
    capabilities: ["video.generate"],
    lifecycle: {
      standing: "deprecated",
      scheduledEndDate: "2026-09-24",
    },
    serviceHealth: "unknown",
    replacement: {
      kind: "unknown",
      reason: "First-party shutdown notice names no successor.",
    },
    source: {
      kind: "first_party_docs",
      ref: "https://developers.openai.com/api/docs/guides/video-generation",
      observedAt: "2026-09-20T00:00:00Z",
    },
    privacy: {
      containsRawMedia: false,
      containsPromptText: false,
      containsPii: false,
      containsCredentials: false,
    },
    grantsAuthority: false,
  };
}

describe("ForgeProviderObservation/v1", () => {
  it("accepts bounded lifecycle evidence without promoting it to authority", () => {
    expect(validateForgeProviderObservation(validObservation())).toEqual([]);
  });

  it("preserves unknown replacement instead of inventing a successor", () => {
    const observation = validObservation();
    expect(observation.replacement).toEqual({
      kind: "unknown",
      reason: "First-party shutdown notice names no successor.",
    });
  });

  it("rejects media, prompt text, credentials, PII and authority", () => {
    const observation = {
      ...validObservation(),
      rawMedia: "base64",
      promptText: "cross-boundary prompt",
      providerApiKey: "secret",
      privacy: {
        containsRawMedia: true,
        containsPromptText: true,
        containsPii: true,
        containsCredentials: true,
      },
      grantsAuthority: true,
    };
    const violations = validateForgeProviderObservation(observation).join(" ");
    expect(violations).toContain("rawMedia");
    expect(violations).toContain("promptText");
    expect(violations).toContain("providerApiKey");
    expect(violations).toContain("raw media may not cross");
    expect(violations).toContain("prompt text may not cross");
    expect(violations).toContain("PII may not cross");
    expect(violations).toContain("credentials may not cross");
    expect(violations).toContain("grantsAuthority must be false");
  });

  it("requires typed lifecycle, health and source evidence", () => {
    const observation = {
      ...validObservation(),
      lifecycle: { standing: "probably-fine", scheduledEndDate: "soon" },
      serviceHealth: "fine",
      source: { kind: "unknown", ref: "", observedAt: "later" },
    };
    const violations = validateForgeProviderObservation(observation).join(" ");
    expect(violations).toContain("lifecycle.standing is unsupported");
    expect(violations).toContain("scheduledEndDate must be YYYY-MM-DD");
    expect(violations).toContain("serviceHealth is unsupported");
    expect(violations).toContain("source.ref must be non-empty");
    expect(violations).toContain("source.observedAt must be a timestamp");
  });
});
