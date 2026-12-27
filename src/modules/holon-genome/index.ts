// Holon Genome — public surface. Inspection only; see DOCTRINE.md.
export * from "./types";
export { canonicalGenomeDigest } from "./digest";
export {
  createGenomeSeed,
  directFocus,
  orientGenome,
  proposeName,
  recordEncounter,
  resolveName,
  returnInheritance,
} from "./engine";
export * from "./projection";
export * from "./replay";
export { GENOME_SCENARIOS, SCENARIO_EXPECTED_DIGESTS } from "./fixtures/scenarios";
