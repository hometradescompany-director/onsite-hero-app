import { describe, expect, it } from "vitest";
import { campaignRef, groupCodexByCampaign } from "../codex-campaign";
import { CAMPAIGN_IDENTITIES } from "../campaign-identity";

const doc = (id: string, refs: unknown) => ({ id, body_json: JSON.stringify({ subject_refs: refs }) });

describe("codex campaign lens", () => {
  it("joins only on an explicit identity.<campaign> subject ref", () => {
    const first = CAMPAIGN_IDENTITIES[0]!.id;
    const { byCampaign, unassigned } = groupCodexByCampaign([
      doc("a", [campaignRef(first)]),
      doc("b", ["event.something"]),
      { id: "c", body_json: "not json" },
    ]);
    expect(byCampaign.get(first)!.map((d) => d.id)).toEqual(["a"]);
    expect(unassigned.map((d) => d.id)).toEqual(["b", "c"]);
  });
});
