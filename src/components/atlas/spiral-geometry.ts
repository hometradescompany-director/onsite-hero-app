// Spiral geometry — pure maths, no React, no tokens.
//
// Two arms per body: the inward arm reads toward origin, the outward arm reads
// toward consequence. The same construction is used at every level; only the
// scale, arm count and emphasis change.

export interface SpiralArmOptions {
  /** Centre of the body. */
  cx: number;
  cy: number;
  /** Radius of the glowing core. */
  coreRadius: number;
  /** Outer reach of the arm. */
  reach: number;
  /** Angular offset of this arm, in radians. */
  phase: number;
  /** Total sweep of the arm, in radians. */
  sweep?: number;
  /** Inward arms wind toward the core; outward arms unwind away from it. */
  direction: "inward" | "outward";
  /** Vertical foreshortening, matching the Cosmos orbital projection. */
  squash?: number;
  /** Points sampled along the arm. */
  steps?: number;
}

/** One logarithmic-ish arm as an SVG path. */
export function spiralArmPath(o: SpiralArmOptions): string {
  const steps = o.steps ?? 48;
  const sweep = o.sweep ?? Math.PI * 1.65;
  const squash = o.squash ?? 0.72;
  const pts: string[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // Ease so the arm is dense near the core and sparse at the rim.
    const eased = t * t * (3 - 2 * t);
    const r = o.coreRadius + (o.reach - o.coreRadius) * eased;
    const spin = o.direction === "inward" ? -1 : 1;
    const a = o.phase + spin * sweep * eased;
    const x = o.cx + Math.cos(a) * r;
    const y = o.cy + Math.sin(a) * r * squash;
    pts.push(`${i === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  return pts.join(" ");
}

export interface ArmPlacement {
  path: string;
  direction: "inward" | "outward";
  /** 0..1 along the arm where a marker sits, if the arm carries one. */
  index: number;
}

/**
 * Lay out `inwardCount` origin arms and `outwardCount` consequence arms around
 * one body, evenly distributed and deterministic.
 */
export function buildSpiral(params: {
  cx: number;
  cy: number;
  coreRadius: number;
  reach: number;
  inwardCount: number;
  outwardCount: number;
  squash?: number;
  rotation?: number;
}): ArmPlacement[] {
  const total = Math.max(1, params.inwardCount + params.outwardCount);
  const rot = params.rotation ?? 0;
  const arms: ArmPlacement[] = [];

  const push = (n: number, direction: "inward" | "outward", offset: number) => {
    for (let i = 0; i < n; i++) {
      const phase = rot + ((offset + i) / total) * Math.PI * 2;
      arms.push({
        path: spiralArmPath({
          cx: params.cx,
          cy: params.cy,
          coreRadius: params.coreRadius,
          reach: params.reach,
          phase,
          direction,
          squash: params.squash,
        }),
        direction,
        index: n === 1 ? 0.5 : i / (n - 1),
      });
    }
  };

  push(params.inwardCount, "inward", 0);
  push(params.outwardCount, "outward", params.inwardCount);
  return arms;
}

/** A point on an arm, used to hang timeline markers off the spiral. */
export function pointOnArm(o: SpiralArmOptions, t: number): { x: number; y: number } {
  const sweep = o.sweep ?? Math.PI * 1.65;
  const squash = o.squash ?? 0.72;
  const eased = t * t * (3 - 2 * t);
  const r = o.coreRadius + (o.reach - o.coreRadius) * eased;
  const spin = o.direction === "inward" ? -1 : 1;
  const a = o.phase + spin * sweep * eased;
  return { x: o.cx + Math.cos(a) * r, y: o.cy + Math.sin(a) * r * squash };
}
