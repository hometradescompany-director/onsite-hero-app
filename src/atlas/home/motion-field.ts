// Ambient motion field for the Atlas spatial stage.
//
// A slowly evolving trigonometric particle field with a temporal trail and a
// chromatic progression. Purely decorative: it reads nothing from the Atlas
// model and carries no meaning. Kept framework-free so it is unit-testable.

export const MOTION_PARTICLES = 400;
export const MOTION_T_STEP = 0.000005;
const TWO_PI = 2 * Math.PI;
const REFERENCE_RADIUS = 400;
const REFERENCE_SPAN = 800;

/** Advance the phase, wrapping at a full turn. */
export function advancePhase(t: number): number {
  return (t + MOTION_T_STEP) % TWO_PI;
}

/** Hue for particle i: the decimal digits of i followed by "12", as in the source field. */
export function particleHue(i: number): number {
  return (i * 100 + 12) % 360;
}

export interface FieldPoint {
  x: number;
  y: number;
}

/** Position of particle i for a phase t on a width x height field. */
export function particlePoint(i: number, t: number, width: number, height: number): FieldPoint {
  const scale = Math.max(width, height) / REFERENCE_SPAN;
  const r = REFERENCE_RADIUS * scale * Math.sin(i * Math.sin(t) * TWO_PI);
  return { x: Math.sin(i) * r + width / 2, y: Math.cos(i) * r + height / 2 };
}

/** Draw one frame (fading trail, then particles). Returns the next phase. */
export function drawMotionFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
): number {
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "hsla(0,0%,0%,.1)";
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < MOTION_PARTICLES; i += 1) {
    const p = particlePoint(i, t, width, height);
    ctx.fillStyle = `hsla(${particleHue(i)},100%,60%,1)`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 1.5, 0, TWO_PI);
    ctx.fill();
  }
  return advancePhase(t);
}
