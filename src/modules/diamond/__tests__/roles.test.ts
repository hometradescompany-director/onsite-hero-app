// Diamond — role matrix controls. The console may never widen what the policy
// permits, and escalation above safe proof of exposure belongs to ownership.
import { describe, expect, it } from "vitest";
import { DIAMOND_ACTION_MATRIX, permitsDiamondAction, permitsTierApproval, projectMatrixForRoles } from "../lib/roles";
import { validateChannelInput } from "../lib/notifications";

describe("Diamond role matrix", () => {
  it("refuses every action to someone holding no staff role", () => {
    for (const policy of DIAMOND_ACTION_MATRIX) {
      const d = permitsDiamondAction(policy.action, ["customer", "researcher"]);
      expect(d.allowed).toBe(false);
      expect(d.reason).toMatch(/^Denied:/);
    }
  });

  it("lets any staff role engage the stop but not release it", () => {
    expect(permitsDiamondAction("diamond.emergency_stop.engage", ["apprentice"]).allowed).toBe(true);
    expect(permitsDiamondAction("diamond.emergency_stop.release", ["apprentice"]).allowed).toBe(false);
  });

  it("refuses an unknown action rather than guessing", () => {
    const d = permitsDiamondAction("diamond.not_a_real_action" as never, ["owner"]);
    expect(d.allowed).toBe(false);
    expect(d.reason).toMatch(/refused rather than guessed/);
  });

  it("reserves approval above safe proof of exposure to the owner", () => {
    expect(permitsTierApproval("safe_proof_of_exposure", ["admin"]).allowed).toBe(true);
    expect(permitsTierApproval("simulated_exploit", ["admin"]).allowed).toBe(false);
    expect(permitsTierApproval("simulated_exploit", ["owner"]).allowed).toBe(true);
  });

  it("projects a matrix an operator console can render without deciding anything itself", () => {
    const projected = projectMatrixForRoles(["office"]);
    expect(projected.roles).toEqual(["office"]);
    expect(projected.actions.length).toBe(DIAMOND_ACTION_MATRIX.length);
    expect(projected.actions.every((a) => typeof a.allowed === "boolean" && a.requires.length > 0)).toBe(true);
  });
});

describe("Diamond notification channels", () => {
  it("refuses a webhook that would carry findings in clear text", () => {
    expect(() =>
      validateChannelInput({ label: "Desk", kind: "webhook", destination: "http://example.com/h", events: ["run.completed"] }),
    ).toThrow(/https/);
  });

  it("refuses a channel subscribed to nothing Diamond emits", () => {
    expect(() =>
      validateChannelInput({ label: "Desk", kind: "webhook", destination: "https://example.com/h", events: ["run.invented"] }),
    ).toThrow(/at least one/);
  });

  it("accepts a signed https webhook on known events", () => {
    const c = validateChannelInput({
      label: "Security desk",
      kind: "webhook",
      destination: "https://example.com/hooks/diamond",
      events: ["run.completed", "run.completed", "remediation.verified"],
    });
    expect(c.events).toEqual(["run.completed", "remediation.verified"]);
    expect(c.kind).toBe("webhook");
  });

  it("validates an email destination", () => {
    expect(() => validateChannelInput({ label: "Desk", kind: "email", destination: "not-an-email", events: ["run.started"] })).toThrow();
    expect(validateChannelInput({ label: "Desk", kind: "email", destination: "a@b.co", events: ["run.started"] }).destination).toBe("a@b.co");
  });
});
