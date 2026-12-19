import { describe, expect, it } from "vitest";
import { sanitizeRecordPayload } from "../ingestion/import.server";

describe("synthetic fixture payload allowlist", () => {
  it("keeps allowlisted customer columns and strips unapproved fields", () => {
    const clean = sanitizeRecordPayload("customers", {
      name: "Acme Plumbing",
      email: "acme@example.com",
      id: "00000000-0000-0000-0000-000000000001",
      organisation_id: "00000000-0000-0000-0000-000000000002",
      created_at: "2020-01-01T00:00:00Z",
      is_admin: true,
    });
    expect(clean).toEqual({
      name: "Acme Plumbing",
      email: "acme@example.com",
    });
  });

  it("returns an empty object for unknown target tables", () => {
    expect(sanitizeRecordPayload("user_roles", { role: "admin", user_id: "x" })).toEqual({});
  });
});