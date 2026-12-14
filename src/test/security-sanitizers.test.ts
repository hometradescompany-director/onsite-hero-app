import { describe, expect, it } from "vitest";
import { safeFilterToken, safeIlikePattern } from "@/lib/postgrest-filter";
import { neutralizeCsvFormula } from "@/lib/csv-safe";

describe("search filter sanitising", () => {
  it("cannot add extra filter clauses", () => {
    expect(safeIlikePattern("x,organisation_id.is.null")).toBe("%x organisation id is null%");
    expect(safeIlikePattern("a),or(id.neq.0")).not.toMatch(/[,()]/);
  });
  it("returns null when nothing searchable remains", () => expect(safeIlikePattern(" ,(). ")).toBeNull());
  it("accepts only identifier tokens", () => {
    expect(safeFilterToken("north_east")).toBe("north_east");
    expect(safeFilterToken("n,orientation_dependent.eq.true")).toBeNull();
  });
});

describe("CSV formula neutralising", () => {
  it.each(["=HYPERLINK(1)", "+1+1", "@SUM(A1)", "-2+3"])("prefixes %s", (v) => expect(neutralizeCsvFormula(v)).toBe(`'${v}`));
  it("keeps plain negative numbers", () => expect(neutralizeCsvFormula("-12.5")).toBe("-12.5"));
});
