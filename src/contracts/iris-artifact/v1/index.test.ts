import { describe, expect, it } from "vitest";
import { parseIrisArtifact } from "./index";

describe("iris artifact contract", () => {
  it("accepts a well-formed receipt", () => {
    expect(parseIrisArtifact({ kind: "evidence_receipt", title: "t", source: "s", status: "simulated", facts: [] })).not.toBeNull();
  });
  it("rejects a proposal that claims approval", () => {
    expect(parseIrisArtifact({ kind: "action_proposal", title: "t", scope: "s", approval: "granted" })).toBeNull();
  });
  it("rejects unknown kinds", () => {
    expect(parseIrisArtifact({ kind: "execute", title: "t" })).toBeNull();
  });
});
