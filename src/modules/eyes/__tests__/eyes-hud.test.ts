import { describe, expect, it } from "vitest";
import { runEyes } from "../engine";
import { createSyntheticAdapter, DEMO_PROFILES } from "../adapters/synthetic-console";
import { buildHudFrame, HUD_OWNERSHIP_NOTICE } from "../hud";

const now = new Date().toISOString();
const window = { from: new Date(Date.parse(now) - 60 * 24 * 3600_000).toISOString(), to: now };

async function projection() {
  return runEyes({
    adapters: DEMO_PROFILES.map(createSyntheticAdapter),
    window,
    now,
    trigger: "requested",
  });
}

describe("Eyes HUD frame", () => {
  it("compact shows fewer context lines than full", async () => {
    const p = await projection();
    const compact = buildHudFrame(p, "compact");
    const full = buildHudFrame(p, "full");
    expect(compact.context.length).toBeLessThanOrEqual(full.context.length);
    expect(compact.context.length).toBeLessThanOrEqual(2);
  });

  it("never claims ownership of source records", async () => {
    const frame = buildHudFrame(await projection(), "full");
    expect(frame.ownershipNotice).toBe(HUD_OWNERSHIP_NOTICE);
    expect(frame.handoffs.length).toBeGreaterThan(0);
  });

  it("next action is always a human step, never execution", async () => {
    const frame = buildHudFrame(await projection(), "full");
    if (frame.focus) {
      expect(frame.focus.nextAction).toMatch(/decide|not watched long enough/i);
      expect(frame.focus.nextAction).not.toMatch(/automatically|Atlas will apply/i);
    }
  });

  it("is pure — same input yields an identical frame", async () => {
    const p = await projection();
    expect(buildHudFrame(p, "full")).toEqual(buildHudFrame(p, "full"));
  });

  it("shows blind spots in full density", async () => {
    const p = await projection();
    const frame = buildHudFrame(p, "full");
    expect(frame.blindSpots.length).toBe(Math.min(6, p.doesNotKnow.length));
  });
});
