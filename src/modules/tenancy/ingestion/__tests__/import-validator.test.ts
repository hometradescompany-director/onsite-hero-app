import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { validateAndSanitizeFixtureInput } from "../import.functions";
import { importFixture } from "../import.server";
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

  it.each(["organisation_id", "id", "job_id", "__proto__"])(
    "rejects a relationship column %s that is not allowed for customers",
    (column) => {
      const relationships = JSON.parse(`{"${column}":"C-2"}`);
      const input = basePayload([{ type: "customer", source_id: "C-1", payload: {}, relationships }]);
      expect(() => validateAndSanitizeFixtureInput(input)).toThrow(/relationship.*not allowed/i);
    },
  );

  it("rejects invalid relationship values rather than silently dropping them", () => {
    const input = basePayload([{ type: "job", source_id: "J-1", payload: {}, relationships: { customer_id: "" } }]);
    expect(() => validateAndSanitizeFixtureInput(input)).toThrow(/invalid source ID/i);
  });

  it.each(["TBP", "TFP", "TBM"])("preserves approved %s fixture relationships", (prefix) => {
    const payload = JSON.parse(readFileSync(`fixtures/parsed/${prefix}-90D-2026-05-01.json`, "utf8")) as FixturePayload;
    const clean = validateAndSanitizeFixtureInput({ payload }).payload;
    expect(clean.records.map((r) => r.relationships ?? {}))
      .toEqual(payload.records.map((r) => r.relationships ?? {}));
  });

  it.each(["organisation_id", "job_id"])("executor refuses injected %s before any database access", async (column) => {
    const payload = JSON.parse(readFileSync("fixtures/parsed/TBP-90D-2026-05-01.json", "utf8")) as FixturePayload;
    payload.records[0]!.relationships = { [column]: payload.records[1]!.source_id };
    const from = () => { throw new Error("database must not be accessed"); };
    for (const dryRun of [false, true]) {
      const result = await importFixture({ from }, payload, { authorised: true, dryRun });
      expect(result.ok).toBe(false);
      expect(result.refused).toMatch(/relationship.*not allowed/i);
    }
  });
});