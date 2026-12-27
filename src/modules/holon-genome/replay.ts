// Holon Genome — scenario replay. Deterministic: the same scenario always
// yields the same snapshots, digests and receipt.

import {
  createGenomeSeed,
  directFocus,
  orientGenome,
  proposeName,
  recordEncounter,
  resolveName,
  returnInheritance,
} from "./engine";
import {
  GENOME_SCHEMA,
  type EncounterInput,
  type FocusInput,
  type GenomeRefusal,
  type GenomeResult,
  type HolonGenomeSnapshot,
  type OrientInput,
  type ProposeNameInput,
  type ResolveNameInput,
  type ReturnInput,
  type SeedInput,
} from "./types";

type Unchained<T> = Omit<T, "previousDigest">;

export type ScenarioStep = { readonly label: string } & (
  | { readonly op: "orient"; readonly input: Unchained<OrientInput> }
  | { readonly op: "focus"; readonly input: Unchained<FocusInput> }
  | { readonly op: "encounter"; readonly input: Unchained<EncounterInput> }
  | { readonly op: "propose"; readonly input: Unchained<ProposeNameInput> }
  | { readonly op: "resolve"; readonly input: Unchained<ResolveNameInput> }
  | { readonly op: "return"; readonly input: Unchained<ReturnInput> }
);

export interface GenomeScenario {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly seed: SeedInput;
  readonly steps: readonly ScenarioStep[];
}

export interface ScenarioReceipt {
  readonly scenarioId: string;
  readonly schema: typeof GENOME_SCHEMA;
  readonly eventCount: number;
  readonly finalDigest: string;
  readonly authority: "none";
  readonly simulated: true;
  readonly samenessStanding: "unknown";
}

export interface ScenarioRun {
  readonly scenarioId: string;
  /** snapshots[0] is the seed; snapshots[n] is the state after step n. */
  readonly snapshots: readonly HolonGenomeSnapshot[];
  readonly refusals: readonly { readonly stepIndex: number; readonly refusal: GenomeRefusal }[];
  readonly receipt: ScenarioReceipt;
}

function apply(s: HolonGenomeSnapshot, step: ScenarioStep): GenomeResult {
  const previousDigest = s.headDigest;
  switch (step.op) {
    case "orient":
      return orientGenome(s, { ...step.input, previousDigest });
    case "focus":
      return directFocus(s, { ...step.input, previousDigest });
    case "encounter":
      return recordEncounter(s, { ...step.input, previousDigest });
    case "propose":
      return proposeName(s, { ...step.input, previousDigest });
    case "resolve":
      return resolveName(s, { ...step.input, previousDigest });
    case "return":
      return returnInheritance(s, { ...step.input, previousDigest });
  }
}

export function replayScenario(scenario: GenomeScenario): ScenarioRun {
  const snapshots: HolonGenomeSnapshot[] = [];
  const refusals: { stepIndex: number; refusal: GenomeRefusal }[] = [];
  const seeded = createGenomeSeed(scenario.seed);
  if (!seeded.ok) {
    refusals.push({ stepIndex: -1, refusal: seeded.refusal });
  } else {
    let current = seeded.snapshot;
    snapshots.push(current);
    for (let i = 0; i < scenario.steps.length; i++) {
      const step = scenario.steps[i];
      if (!step) break;
      const result = apply(current, step);
      if (!result.ok) {
        refusals.push({ stepIndex: i, refusal: result.refusal });
        break;
      }
      current = result.snapshot;
      snapshots.push(current);
    }
  }
  const last = snapshots[snapshots.length - 1];
  return {
    scenarioId: scenario.id,
    snapshots,
    refusals,
    receipt: {
      scenarioId: scenario.id,
      schema: GENOME_SCHEMA,
      eventCount: last ? last.events.length : 0,
      finalDigest: last ? last.headDigest : "none",
      authority: "none",
      simulated: true,
      samenessStanding: "unknown",
    },
  };
}
