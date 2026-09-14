import { describe, expect, it } from "vitest";
import { REQUIRED_CONFIRMATION_PHRASE } from "../types";
import { activeApproval, approvalRequirement, approvalStanding, checkApprovalGrant, grantableTiers } from "../lib/approvals";
import type { ApprovalRow } from "../lib/approvals";

const row = (over: Partial<ApprovalRow> = {}): ApprovalRow => ({
  id: "a1",
  target_id: "t1",
  run_id: null,
  tier: "authenticated_probe",
  approved_by: "u1",
  reason: "Operator-supplied read-only credentials for the staging surface.",
  confirmation_phrase: null,
  expires_at: new Date(Date.now() + 3_600_000).toISOString(),
  consumed_at: null,
  revoked_at: null,
  created_at: new Date().toISOString(),
  ...over,
});

describe("Diamond tier approvals", () => {
  it("never offers a tier above the build ceiling", () => {
    const tiers = grantableTiers();
    expect(tiers).not.toContain("active_exploit");
    expect(tiers).not.toContain("destructive");
    expect(tiers).toContain("authenticated_probe");
  });

  it("refuses categorically forbidden tiers whatever the reason", () => {
    const out = checkApprovalGrant({ tier: "destructive", reason: "a very good reason indeed" });
    expect(out.ok).toBe(false);
    expect(out.level).toBe("impossible");
  });

  it("refuses to theatre-approve the passive tier", () => {
    expect(checkApprovalGrant({ tier: "passive_observation", reason: "documented reason here" }).ok).toBe(false);
  });

  it("requires a stated reason", () => {
    expect(checkApprovalGrant({ tier: "authenticated_probe", reason: "meh" }).ok).toBe(false);
  });

  it("requires the typed phrase at the top permitted rung", () => {
    expect(approvalRequirement("simulated_exploit")).toBe("human_approval_with_typed_confirmation");
    expect(checkApprovalGrant({ tier: "simulated_exploit", reason: "modelled exploit review" }).ok).toBe(false);
    expect(
      checkApprovalGrant({
        tier: "simulated_exploit",
        reason: "modelled exploit review",
        confirmationPhrase: REQUIRED_CONFIRMATION_PHRASE,
      }).ok,
    ).toBe(true);
  });

  it("reads standing from the record, not from intent", () => {
    expect(approvalStanding(row())).toBe("active");
    expect(approvalStanding(row({ revoked_at: new Date().toISOString() }))).toBe("revoked");
    expect(approvalStanding(row({ consumed_at: new Date().toISOString() }))).toBe("consumed");
    expect(approvalStanding(row({ expires_at: new Date(Date.now() - 1000).toISOString() }))).toBe("expired");
  });

  it("never lets a lower tier or another target authorise a higher one", () => {
    const rows = [row(), row({ id: "a2", tier: "safe_proof_of_exposure", target_id: "t2" })];
    expect(activeApproval(rows, { tier: "safe_proof_of_exposure", targetId: "t1" })).toBeNull();
    expect(activeApproval(rows, { tier: "authenticated_probe", targetId: "t1" })?.id).toBe("a1");
    expect(activeApproval(rows, { tier: "simulated_exploit", targetId: "t1" })).toBeNull();
  });

  it("refuses a row with no target binding to prevent null-target widening", () => {
    const rows = [row({ target_id: null })];
    // A null-target row must never match any target query.
    expect(activeApproval(rows, { tier: "authenticated_probe", targetId: "t1" })).toBeNull();
    // Even without a target filter, a null-target row must not surface.
    expect(activeApproval(rows, { tier: "authenticated_probe" })).toBeNull();
  });
});
