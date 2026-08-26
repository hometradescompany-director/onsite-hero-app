// Role authority over stewardship lifecycle transitions.
import { describe, expect, it } from "vitest";
import {
  AUTHORITY_LIMITS,
  STEWARDSHIP_ACTION_MATRIX,
  actionForTransition,
  permitsStewardshipAction,
  permitsTransition,
} from "../stewardship-authority";
import { STEWARDSHIP_STATES } from "../stewardship-lifecycle";

describe("stewardship authority · matrix", () => {
  it("names a policy for every action, with roles and a rationale", () => {
    for (const p of STEWARDSHIP_ACTION_MATRIX) {
      expect(p.roles.length).toBeGreaterThan(0);
      expect(p.rationale.length).toBeGreaterThan(20);
    }
  });

  it("refuses an unrecorded action rather than guessing", () => {
    const d = permitsStewardshipAction("stewardship.nope" as never, ["owner"]);
    expect(d.allowed).toBe(false);
    expect(d.reason).toContain("refused");
  });

  it("refuses an actor holding no role", () => {
    const d = permitsTransition("unknown", "proposed", []);
    expect(d.allowed).toBe(false);
    expect(d.requires).toContain("owner");
  });

  it("never grants a researcher any write action", () => {
    for (const p of STEWARDSHIP_ACTION_MATRIX) {
      if (p.consequence === "read") continue;
      expect(p.roles).not.toContain("researcher");
    }
    expect(permitsStewardshipAction("stewardship.view", ["researcher"]).allowed).toBe(true);
    expect(permitsStewardshipAction("stewardship.activate", ["researcher"]).allowed).toBe(false);
  });

  it("never grants a customer any stewardship action", () => {
    for (const p of STEWARDSHIP_ACTION_MATRIX) {
      expect(p.roles).not.toContain("customer");
    }
  });
});

describe("stewardship authority · transitions", () => {
  it("maps every state to a declared action", () => {
    for (const s of STEWARDSHIP_STATES) {
      const action = actionForTransition("unknown", s.state);
      expect(STEWARDSHIP_ACTION_MATRIX.some((p) => p.action === action)).toBe(true);
    }
  });

  it("distinguishes resuming from suspension from a first activation", () => {
    expect(actionForTransition("suspended", "active")).toBe("stewardship.resume");
    expect(actionForTransition("proposed", "active")).toBe("stewardship.activate");
  });

  it("restricts activation approval to owner and admin", () => {
    expect(permitsTransition("proposed", "active", ["office"]).allowed).toBe(false);
    expect(permitsTransition("proposed", "active", ["admin"]).allowed).toBe(true);
    expect(permitsTransition("proposed", "active", ["owner"]).allowed).toBe(true);
  });

  it("restricts transfer execution to owner alone", () => {
    expect(permitsTransition("active", "transferred", ["admin"]).allowed).toBe(false);
    expect(permitsTransition("active", "transferred", ["owner"]).allowed).toBe(true);
  });

  it("lets office propose and suspend but never resume or transfer", () => {
    expect(permitsTransition("unknown", "proposed", ["office"]).allowed).toBe(true);
    expect(permitsTransition("active", "suspended", ["office"]).allowed).toBe(true);
    expect(permitsTransition("suspended", "active", ["office"]).allowed).toBe(false);
    expect(permitsTransition("active", "transferred", ["office"]).allowed).toBe(false);
  });

  it("states plainly that authority over an episode is not ownership of an identity", () => {
    expect(AUTHORITY_LIMITS.join(" ")).toMatch(/never over the identity/i);
  });
});
