import { describe, expect, it, vi } from "vitest";
import {
  MOTION_PARTICLES,
  advancePhase,
  drawMotionFrame,
  particleHue,
  particlePoint,
} from "../motion-field";

describe("motion field", () => {
  it("wraps the phase at a full turn", () => {
    expect(advancePhase(0)).toBeCloseTo(0.000005);
    expect(advancePhase(2 * Math.PI)).toBeCloseTo(0.000005);
  });
  it("follows the source hue progression", () => {
    expect(particleHue(0)).toBe(12);
    expect(particleHue(3)).toBe(312);
  });
  it("centres particle 0 and scales with the field", () => {
    expect(particlePoint(0, 1, 800, 600)).toEqual({ x: 400, y: 300 });
  });
  it("draws a trail then one arc per particle", () => {
    const ctx = {
      fillRect: vi.fn(),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
    } as unknown as CanvasRenderingContext2D;
    const next = drawMotionFrame(ctx, 100, 100, 0);
    expect(ctx.fillRect).toHaveBeenCalledTimes(1);
    expect(ctx.arc).toHaveBeenCalledTimes(MOTION_PARTICLES);
    expect(next).toBeGreaterThan(0);
  });
});
