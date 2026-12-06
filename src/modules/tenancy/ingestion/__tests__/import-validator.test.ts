import { describe, expect, it } from "vitest";
import { validateAndSanitizeFixtureInput } from "../import.functions";
import type { FixturePayload } from "../contract";

function basePayload(records: FixturePayload["records"]): { payload: FixturePayload } {
  return {
    payload: {
      fixture_id: "fx-test-001",
      source_name: "synthetic-test",
      source_seed: "seed-1",
      period_start: "2026-01-01",
      period_end: "2026-03-31",
      synthetic: true,
      business: { slug: "test-biz", name: "Test Biz" },
      records,
    },
  };
}

describe("fixture import input validator boundary (lov_finding_8cc4bba5a5afeabf)", () => {
  it("strips unapproved fields from record.payload at the validator boundary", () => {
    const result = validateAndSanitizeFixtureInput(
      basePayload([
        {
          type: "customer",
          source_id: "C-1",
          payload: {
            name: "Alice",
            email: "alice@example.test",
            organisation_id: "forged-org-id",
            id: "forged-uuid",
            is_admin: true,
          },
        },
      ]),
    );
    expect(result.payload.records[0]?.payload).toEqual({
      name: "Alice",
      email: "alice@example.test",
    });
  });

  it("refuses unsupported record types", () => {
    expect(() =>
      validateAndSanitizeFixtureInput(
        basePayload([
          {
            type: "user_roles" as never,
            source_id: "BAD-1",
            payload: { role: "admin" },
          },
        ]),
      ),
    ).toThrow(/unsupported record type/i);
  });

  it("refuses non-synthetic payloads", () => {
    const input = basePayload([]);
    (input.payload as unknown as { synthetic: boolean }).synthetic = false;
    expect(() => validateAndSanitizeFixtureInput(input)).toThrow(/not marked synthetic/i);
  });
});