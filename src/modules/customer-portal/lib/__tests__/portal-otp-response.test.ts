import { describe, expect, it } from "vitest";
import { parsePortalAcceptResult } from "../portal-otp-response";

describe("parsePortalAcceptResult", () => {
  const snapshot_id = "aaaaaaaa-0000-4000-8000-000000000001";

  it.each([
    { ok: true, snapshot_id },
    { ok: true, status: "accepted", snapshot_id },
  ])("accepts the canonical and version 0008 success receipts", (receipt) => {
    expect(parsePortalAcceptResult(receipt)).toEqual({ accepted: true, snapshot_id });
  });

  it.each(["expired", "code_locked", "invalid_code"])("retains refusal status %s", (status) => {
    expect(parsePortalAcceptResult({ ok: false, status })).toMatchObject({
      accepted: false,
      status,
    });
  });

  it.each([
    null,
    {},
    { ok: false, snapshot_id },
    { ok: true, status: "queued", snapshot_id },
    { ok: true, status: null, snapshot_id },
    { ok: true, status: "accepted" },
    { ok: true, snapshot_id: " " },
  ])("refuses incomplete or unfamiliar receipts", (receipt) => {
    expect(parsePortalAcceptResult(receipt)).toMatchObject({ accepted: false, status: "unknown" });
  });
});
