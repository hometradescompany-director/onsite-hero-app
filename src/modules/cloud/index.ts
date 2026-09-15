// Atlas Cloud — public barrel.
// Server-only modules (*.server.ts) are deliberately NOT re-exported here.
export * from "./types";
export * from "./errors";
export * from "./redaction";
export * from "./budgets";
export * from "./incubation";
export {
  buildTokenEstimate, fingerprintCells, TOKEN_ESTIMATE_MODELS,
  FINGERPRINT_GRID, FINGERPRINT_PALETTE_SIZE,
} from "./token-estimate";
export type { TokenEstimate, TokenEstimateInput } from "./token-estimate";
export {
  CLOUD_INTEGRATIONS, getCloudIntegration, allRequiredApis, setupProgress,
} from "./manifest";
export {
  guideIntegration, guidanceQueue, overallReadiness, outstandingSecrets,
} from "./setup-guide";
export type {
  IntegrationGuidance, SetupStep, SetupStepState, NextAction, NextActionKind, SetupReadiness,
} from "./setup-guide";
export {
  BIGQUERY_ARCHITECTURE, bqDataset, personalFields, HEALTH_CHECK_SQL,
} from "./bigquery-schema";
export type { BqDataset, BqTable, BqField, BqType } from "./bigquery-schema";
export {
  STORAGE_ZONES, zonePolicy, objectPath, validateUpload, lifecycleRules,
} from "./storage-layout";
export type {
  StorageZone, ZonePolicy, UploadIntent, UploadDecision, ObjectMetadata,
} from "./storage-layout";
export {
  SERVICE_BOUNDARIES, serviceBoundary, guardDeployment, deployCommand,
} from "./cloudrun";
export type { ServiceBoundary, ServiceBoundaryKey, DeploymentGuardResult } from "./cloudrun";
export {
  MODEL_PURPOSES, ALLOWED_MODELS, isModelPurpose, isAllowedModel,
} from "./providers/types";
export type {
  ModelProvider, WarehouseProvider, ObjectStoreProvider, ModelPurpose,
  StructuredModelRequest, StructuredModelResponse, ModelUsage,
  WarehouseQuery, WarehouseResult,
} from "./providers/types";
export {
  getCloudOverview, setCloudIntegrationEnabled, updateCloudBudgetSettings,
  testCloudIntegration, testCloudModelCall, testCloudQuery, inspectReadOnlyQuery,
  runCloudConnectivitySweep,
} from "./lib/cloud.functions";
export {
  assessConnectivity, assessIntegrationConnectivity, summariseConnectivity,
} from "./connectivity";
export type {
  IntegrationConnectivity, ConnectivitySummary, CredentialPresence, ProbeEligibility,
} from "./connectivity";
export { inspectReadOnly } from "./providers/read-only-inspect";
export type {
  ReadOnlyInspection, GuardMatch, GuardView, InspectionTransforms,
} from "./providers/read-only-inspect";
