// Steward Research — counter-model construction. Pure, no IO.
//
// Every trajectory ships with an opposing reading. A projection that
// cannot be argued against is a warning dressed as analysis.

export interface CounterModel {
  premise: string;
  reasoning: string;
}

export function buildCounterModel(
  scenario: string,
  assumptions: string[],
): CounterModel {
  const weakest = assumptions[0] ?? "the scenario holds as stated";
  return {
    premise: `Assume instead that "${weakest}" does not hold.`,
    reasoning:
      `If that assumption fails, the trajectory for "${scenario}" loses its ` +
      `driving mechanism. Absorption, redundancy or substitution elsewhere in ` +
      `the system may hold the outcome inside normal variation. Treat the ` +
      `trajectory as conditional on the listed assumptions, not as a forecast.`,
  };
}

/** A trajectory is only presentable when it is conditional and countered. */
export function isPresentable(
  conditional: boolean,
  counter: Partial<CounterModel> | null | undefined,
): boolean {
  return Boolean(conditional && counter?.premise && counter?.reasoning);
}
