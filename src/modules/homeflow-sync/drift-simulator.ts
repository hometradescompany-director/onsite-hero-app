/**
 * Development-only Atlas contract drift simulator.
 *
 * Reproduces pinned-v1 failures locally so the fallback path and the user-safe
 * messaging can be verified without touching Atlas, a token, or real data.
 * Every scenario is synthetic and labelled as such; nothing here calls Atlas.
 *
 * `isDriftSimulatorAvailable()` gates the UI: the simulator must never be
 * reachable in a production build.
 */

import { ATLAS_KNOWLEDGE_CONTRACT } from "@/contracts/atlas-knowledge/v1";
import { EVENT_INGEST_CONTRACT } from "@/modules/gateway/lib/event-ingest";
import type { DetectedAtlasSurface } from "@/contracts/homeflow-boundary/v1/remote-sync";
import type { HomeflowSyncRuntime } from "./runtime";

export function isDriftSimulatorAvailable(): boolean {
  return import.meta.env.DEV === true;
}

export type DriftScenarioId =
  | "healthy"
  | "review-state-removed"
  | "unknown-review-state"
  | "contract-major-bump"
  | "no-contract-token"
  | "response-aggregate-score"
  | "event-shape-mismatch";

export interface DriftScenario {
  id: DriftScenarioId;
  label: string;
  /** What an operator should expect to see when this is applied. */
  expectation: string;
  kind: "negotiation" | "runtime";
  surface?: DetectedAtlasSurface;
  operation?: "knowledge" | "event";
  violations?: string[];
}

const HEALTHY: DetectedAtlasSurface = {
  knowledgeContract: ATLAS_KNOWLEDGE_CONTRACT,
  eventContract: EVENT_INGEST_CONTRACT,
  reviewStates: ["approved", "labelled"],
};

export const DRIFT_SCENARIOS: DriftScenario[] = [
  {
    id: "healthy",
    label: "Healthy pinned surface",
    expectation: "Negotiates native-v1; sync returns to live once the gates pass.",
    kind: "negotiation",
    surface: HEALTHY,
  },
  {
    id: "review-state-removed",
    label: "Atlas stops exposing `labelled`",
    expectation: "Negotiates v1-reduced-review-states; accepted states narrow to `approved`.",
    kind: "negotiation",
    surface: { ...HEALTHY, reviewStates: ["approved"] },
  },
  {
    id: "unknown-review-state",
    label: "Atlas exposes an unknown review state",
    expectation: "Unsupported; remote sync is blocked rather than guessing.",
    kind: "negotiation",
    surface: { ...HEALTHY, reviewStates: ["approved", "labelled", "provisional"] },
  },
  {
    id: "contract-major-bump",
    label: "Knowledge contract bumped to v2",
    expectation: "Unsupported; requires homeflow-boundary/v2, not an Atlas v1 edit.",
    kind: "negotiation",
    surface: { ...HEALTHY, knowledgeContract: "atlas-knowledge/v2" },
  },
  {
    id: "no-contract-token",
    label: "Atlas advertises no event contract token",
    expectation: "Unsupported; sync stays blocked.",
    kind: "negotiation",
    surface: { ...HEALTHY, eventContract: null },
  },
  {
    id: "response-aggregate-score",
    label: "Knowledge response carries an aggregate score",
    expectation: "Runtime drift; falls back to offline compatibility and queues retries.",
    kind: "runtime",
    operation: "knowledge",
    violations: ["response carries an aggregate score; no such score exists in Atlas"],
  },
  {
    id: "event-shape-mismatch",
    label: "Event response omits the idempotency echo",
    expectation: "Runtime drift on events; falls back and queues the attempt.",
    kind: "runtime",
    operation: "event",
    violations: ["event response omitted `event_id`, so idempotency cannot be confirmed"],
  },
];

export function getDriftScenario(id: DriftScenarioId): DriftScenario {
  const found = DRIFT_SCENARIOS.find((s) => s.id === id);
  if (!found) throw new Error(`unknown drift scenario: ${id}`);
  return found;
}

/**
 * Apply a scenario to a runtime. Dev-only by contract: callers must check
 * `isDriftSimulatorAvailable()` first.
 */
export function applyDriftScenario(runtime: HomeflowSyncRuntime, id: DriftScenarioId): void {
  const scenario = getDriftScenario(id);
  if (scenario.kind === "negotiation") {
    runtime.clearRuntimeDrift("simulator");
    runtime.observeAtlasSurface(scenario.surface ?? HEALTHY);
    return;
  }
  runtime.reportRuntimeDrift(scenario.operation ?? "knowledge", scenario.violations ?? [], "simulator");
  runtime.queueRequest(scenario.operation ?? "knowledge", "simulated runtime drift");
}
