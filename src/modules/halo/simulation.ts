/** HALO (formerly CAT/JAZZA) simulation. Pure functions; no I/O, no authority. */
export type StateId = "origin" | "A1" | "A2";

export interface SimulationResult {
  proposals: number;
  rejected: number;
  absorbed: Record<"A1" | "A2", number>;
  crossCluster: number;
}

/** Deterministic PRNG (mulberry32) so runs are repeatable. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hard barrier: quarantine clusters are absorbing; no path between them. */
export function isTransitionPermitted(from: StateId, to: StateId): boolean {
  if (from === to) return true;
  return from === "origin";
}

export function simulate(opts: { trajectories: number; steps: number; drift: number; seed: number }): SimulationResult {
  const rand = seededRandom(opts.seed);
  const result: SimulationResult = { proposals: 0, rejected: 0, absorbed: { A1: 0, A2: 0 }, crossCluster: 0 };
  const targets: StateId[] = ["origin", "A1", "A2"];
  for (let t = 0; t < opts.trajectories; t++) {
    let state: StateId = "origin";
    for (let s = 0; s < opts.steps; s++) {
      result.proposals++;
      const proposed: StateId = rand() < opts.drift ? targets[1 + Math.floor(rand() * 2)]! : targets[Math.floor(rand() * 3)]!;
      if (!isTransitionPermitted(state, proposed)) { result.rejected++; continue; }
      if (state !== "origin" && proposed !== state) result.crossCluster++;
      state = proposed;
    }
    if (state !== "origin") result.absorbed[state]++;
  }
  return result;
}

/** g_t = g_max · Q · R · e^(−αD − βC), clamped to [0, g_max]. */
export function growthBudget(p: { gMax: number; quality: number; repeatability: number; drift: number; clusterPressure: number; alpha: number; beta: number }): number {
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  return p.gMax * clamp(p.quality) * clamp(p.repeatability) * Math.exp(-p.alpha * p.drift - p.beta * p.clusterPressure);
}

export type JazzaOperation = "entry" | "exit" | "harden" | "soften";
export interface JazzaTuple { potential: number; eligible: boolean; requirementsMet: boolean; witnessed: boolean }

/** Capacity is not authority: potential alone never authorises. */
export function isOperationAuthorised(j: JazzaTuple): boolean {
  return j.eligible && j.requirementsMet && j.witnessed && j.potential > 0;
}
