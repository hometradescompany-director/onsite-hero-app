import { describe, expect, it } from "vitest";
import { canExecute, decideApproval, parseApprovalRequest, EXECUTION_GATE, type ApprovalRecord } from "./index";

const requester = "11111111-1111-4111-8111-111111111111";
const owner = "22222222-2222-4222-8222-222222222222";
const base = {
  id: "33333333-3333-4333-8333-333333333333", title: "Revert scope binding", scope: "atlas:preview",
  evidenceRef: "receipt:rev-7c3e9d2", requestedBy: requester,
  requestedAt: "2026-12-09T00:00:00.000Z", expiresAt: "2026-12-10T00:00:00.000Z", status: "pending" as const,
};
const now = new Date("2026-12-09T12:00:00.000Z");
const ownerV = { actorUserId: owner, ownerVerified: true, isAgent: false };

describe("iris approval queue v1", () => {
  it("accepts a well-formed pending request", () => expect(parseApprovalRequest(base)).not.toBeNull());
  it("rejects self-certified approval", () => expect(parseApprovalRequest({ ...base, status: "approved" })).toBeNull());
  it("rejects smuggled execution fields", () => expect(parseApprovalRequest({ ...base, execute: true })).toBeNull());
  it("rejects expiry before request", () => expect(parseApprovalRequest({ ...base, expiresAt: base.requestedAt })).toBeNull());
  it("lets a verified owner approve with a reason", () => {
    const r = decideApproval(base, "approved", ownerV, now, "checked receipt");
    expect(r.ok && r.record.status).toBe("approved");
  });
  it("denies unverified actors", () => expect(decideApproval(base, "approved", { ...ownerV, ownerVerified: false }, now, "x").ok).toBe(false));
  it("denies agents even when marked verified", () => expect(decideApproval(base, "approved", { ...ownerV, isAgent: true }, now, "x").ok).toBe(false));
  it("denies self-approval", () => expect(decideApproval(base, "approved", { ...ownerV, actorUserId: requester }, now, "x").ok).toBe(false));
  it("denies expired requests", () => expect(decideApproval(base, "approved", ownerV, new Date(base.expiresAt), "x").ok).toBe(false));
  it("denies a second decision", () => {
    const done: ApprovalRecord = { ...base, status: "rejected" };
    expect(decideApproval(done, "approved", ownerV, now, "x").ok).toBe(false);
  });
  it("denies a blank reason", () => expect(decideApproval(base, "approved", ownerV, now, "  ").ok).toBe(false));
  it("never allows execution, even after approval", () => {
    const r = decideApproval(base, "approved", ownerV, now, "ok");
    if (!r.ok) throw new Error("expected approval");
    expect(canExecute(r.record).allowed).toBe(false);
    expect(EXECUTION_GATE.enabled).toBe(false);
  });
});
