// Identity Coherence Budget — Policy-layer module (candidate C11).
// See DOCTRINE.md. Pure evaluator; no storage, no events, no side effects.
export * from "./types";
export { evaluateCoherenceBudget } from "./lib/evaluate";
export * from "./name-weight";
