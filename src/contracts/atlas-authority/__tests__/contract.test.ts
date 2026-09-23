import { describe, expect, it } from "vitest";

import {
  ATLAS_AUTHORITY_CONTRACT,
  AtlasAuthorityContractError,
  SWARM_RESIDENCE_ENTER_ACTION,
  parseAtlasAuthorityRequest,
} from "../v1";

describe("atlas-authority/v1", () => {
  const request = {
    contract: ATLAS_AUTHORITY_CONTRACT,
    action: SWARM_RESIDENCE_ENTER_ACTION,
    subject_ref: "agent:swarm_01",
  };

  it("accepts exactly the bounded Swarm residence question", () => {
    expect(parseAtlasAuthorityRequest(request)).toEqual(request);
  });

  it("refuses unsupported actions instead of widening authority", () => {
    expect(() =>
      parseAtlasAuthorityRequest({ ...request, action: "diamond.execute" }),
    ).toThrow(AtlasAuthorityContractError);
  });

  it.each(["short", "person@example.com", "Jane Smith", "agent/../../root"])(
    "refuses non-opaque subject ref %s",
    (subject_ref) => {
      expect(() => parseAtlasAuthorityRequest({ ...request, subject_ref })).toThrow(
        AtlasAuthorityContractError,
      );
    },
  );
});
