// Atlas — public barrel. One substrate, many industry projections.
export * from "./types";
export {
  INDUSTRY_HUBS, getHub, getConsole, hubRegistry,
  sharedRegistryKinds, DEFAULT_HUB_ID,
} from "./manifest";
export {
  CLASSIFICATION, TIER_LABEL, TIER_ORDER, byTier, tierCounts,
} from "./classification";
export { COMPARISON_FINDINGS, FINDING_KIND_LABEL } from "./comparison";
export {
  HUB_CORES, getCore, coreCoherence, maturityProgress, INCUBATION_STAGES,
} from "./core";
export type {
  HubCore, CoherenceMeasure, UnknownFrontier, IncubationStage, Primitive,
} from "./core";
export {
  PROJECTION_QUESTIONS, projectHub, projectAll, discoverCandidates,
  detectNexuses, hubVitality, coreGaps,
} from "./genesis";
export type { ProjectionNode, ProjectionRelation, HubCandidate, Nexus, HubVitality } from "./genesis";
export { detectNexusCores, getNexusCore, nexusCoherence } from "./nexus";
export type { NexusCore, ContestedKind, NexusPlanPhase, NexusCoherenceTest } from "./nexus";
export {
  buildWorkflow, incubationQueue, incubationSummary,
  PHASE_ORDER, PHASE_LABEL, PHASE_STAGES, phaseOfStage,
} from "./candidate-ladder";
export type {
  IncubationWorkflow, IncubationStep, IncubationCheck, IncubationPhase, IncubationSummary,
} from "./candidate-ladder";
export {
  buildProjectionTree, buildAllProjectionTrees, unownedSystems,
} from "./projection-tree";
export type { ProjectionTree, ProjectionTreeNode, ProjectionNodeKind } from "./projection-tree";
export { useActiveHub } from "./hooks/useActiveHub";

export { HTC_HUB } from "./industries/htc";
export { HEALTHCARE_HUB } from "./industries/healthcare";
export { PROPERTY_STEWARDSHIP_HUB } from "./industries/property-stewardship";
export { ECOLOGY_HUB } from "./industries/ecology";
