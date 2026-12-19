import { describe, expect, it } from "vitest";
import * as halo from "../simulation";
import * as legacy from "../../cat-jazza/simulation";
import { haloBarrierReceipt } from "../receipt";

describe("HALO rename", () => {
  it("keeps the CAT/JAZZA alias identical", () => {
    expect(legacy.simulate).toBe(halo.simulate);
  });
  it("receipt reports zero cross-cluster moves", () => {
    const r = haloBarrierReceipt();
    expect(r.facts.find((f) => f.label === "Cross-cluster moves")?.value).toBe("0");
  });
});
