// ModelAdapterManifest/v0 - the roads into the Model Commons.
//
// This layer exists because the external AI ecosystem can be large without the
// Council becoming large. Providers, routers, models and agents are represented
// as declarative adapter/offering records. A Council residence is OPTIONAL.
//
// The separation is deliberate:
//   provider/API -> adapter -> offering -> optional residence -> optional Council turn
//
// None of those arrows grants authority. An observed adapter does not make an
// offering trusted; an offering does not become a resident; a resident does not
// become connected; and a connected Council seat still remains advisory only.

import { COUNCIL_SEATS } from "./seats";
import type { CouncilSeatId } from "./types";

export const MODEL_ADAPTER_CONTRACT = "ModelAdapterManifest/v0" as const;
export const MODEL_ROAD_PREVIEW_CONTRACT = "ModelRoadPreview/v0" as const;
export const MODEL_ROAD_NETWORK_METAPHOR = "roads-to-rivendell" as const;

export type AdapterStanding = "observed" | "declared" | "unverified" | "retired";
export type OfferingStanding = "observed" | "declared" | "unverified" | "retired";

export type ModelTransportProtocol =
  | "openai-compatible-chat"
  | "anthropic-messages"
  | "google-generate-content"
  | "mcp"
  | "a2a"
  | "http-json"
  | "sdk"
  | "unknown";

export type OfferingKind =
  | "foundation-model"
  | "specialist-model"
  | "agent"
  | "router"
  | "embedding-model"
  | "media-model"
  | "unknown";

export type ModelCapability =
  | "respond_text"
  | "reason"
  | "code"
  | "tool_calling"
  | "search"
  | "vision"
  | "image_generation"
  | "audio_input"
  | "audio_output"
  | "video"
  | "embeddings"
  | "agentic_task"
  | "unknown";

export type SemanticEnvelope = "natural-language" | "json" | "hir" | "hsn" | "native" | "unknown";

/**
 * Failure taxonomy for the entire road, including stages that do not yet have
 * runtime implementations. This is intentionally enumerable so a future
 * integration cannot invent an invisible failure class.
 */
export const MODEL_ROAD_FAILURE_STAGES = [
  "discovery",
  "binding",
  "configuration",
  "authentication",
  "transport",
  "protocol",
  "rate-limit",
  "provider",
  "timeout",
  "capability",
  "semantic",
  "authority",
  "provenance",
  "budget",
  "unknown",
] as const;

export type ModelRoadFailureStage = (typeof MODEL_ROAD_FAILURE_STAGES)[number];
export type ModelRoadFailureSeverity = "degraded" | "blocked" | "containment";
export type ModelRoadFailureDisposition = "retry" | "repair" | "rebind" | "deny" | "quarantine";

export interface ModelRoadFailureSurface {
  stage: ModelRoadFailureStage;
  failClosed: boolean;
  defaultSeverity: ModelRoadFailureSeverity;
  defaultDisposition: ModelRoadFailureDisposition;
  description: string;
}

export const MODEL_ROAD_FAILURE_SURFACES: readonly ModelRoadFailureSurface[] = [
  { stage: "discovery", failClosed: false, defaultSeverity: "degraded", defaultDisposition: "repair", description: "Offering discovery is incomplete, stale or unverified." },
  { stage: "binding", failClosed: true, defaultSeverity: "blocked", defaultDisposition: "rebind", description: "Offering, adapter, residence or seat binding cannot be resolved exactly." },
  { stage: "configuration", failClosed: true, defaultSeverity: "blocked", defaultDisposition: "repair", description: "Required configuration is absent or malformed." },
  { stage: "authentication", failClosed: true, defaultSeverity: "blocked", defaultDisposition: "deny", description: "Authentication is absent, rejected or cannot be evidenced." },
  { stage: "transport", failClosed: true, defaultSeverity: "degraded", defaultDisposition: "retry", description: "The transport cannot complete a request reliably." },
  { stage: "protocol", failClosed: true, defaultSeverity: "blocked", defaultDisposition: "repair", description: "The endpoint contract or wire protocol is incompatible." },
  { stage: "rate-limit", failClosed: true, defaultSeverity: "degraded", defaultDisposition: "retry", description: "Provider or gateway rate limits prevent completion." },
  { stage: "provider", failClosed: true, defaultSeverity: "degraded", defaultDisposition: "retry", description: "The provider reports an availability or service failure." },
  { stage: "timeout", failClosed: true, defaultSeverity: "degraded", defaultDisposition: "retry", description: "The request exceeds the bounded execution window." },
  { stage: "capability", failClosed: true, defaultSeverity: "blocked", defaultDisposition: "rebind", description: "The offering cannot evidence the capability required by the requested use." },
  { stage: "semantic", failClosed: true, defaultSeverity: "blocked", defaultDisposition: "repair", description: "Input or output semantics cannot be reconstructed without loss or ambiguity." },
  { stage: "authority", failClosed: true, defaultSeverity: "containment", defaultDisposition: "deny", description: "Required authority is denied, ambiguous or unknown." },
  { stage: "provenance", failClosed: true, defaultSeverity: "containment", defaultDisposition: "quarantine", description: "Required source, lineage or evidence is missing or contradictory." },
  { stage: "budget", failClosed: true, defaultSeverity: "blocked", defaultDisposition: "deny", description: "The requested operation exceeds an evidenced budget or spend boundary." },
  { stage: "unknown", failClosed: true, defaultSeverity: "containment", defaultDisposition: "quarantine", description: "A failure occurred outside the declared taxonomy and must not be guessed through." },
];

export interface ModelRoadFailureSurfaceViolation {
  code: "DUPLICATE_FAILURE_SURFACE" | "MISSING_FAILURE_SURFACE";
  stage: ModelRoadFailureStage;
  detail: string;
}

export function modelRoadFailureSurfaceViolations(
  surfaces: readonly ModelRoadFailureSurface[] = MODEL_ROAD_FAILURE_SURFACES,
): ModelRoadFailureSurfaceViolation[] {
  const out: ModelRoadFailureSurfaceViolation[] = [];
  const seen = new Set<ModelRoadFailureStage>();
  for (const surface of surfaces) {
    if (seen.has(surface.stage)) {
      out.push({
        code: "DUPLICATE_FAILURE_SURFACE",
        stage: surface.stage,
        detail: `Failure stage ${surface.stage} is declared more than once.`,
      });
    }
    seen.add(surface.stage);
  }
  for (const stage of MODEL_ROAD_FAILURE_STAGES) {
    if (!seen.has(stage)) {
      out.push({
        code: "MISSING_FAILURE_SURFACE",
        stage,
        detail: `Failure stage ${stage} has no declared surface.`,
      });
    }
  }
  return out;
}

export interface ModelRoadFailureReceipt {
  id: string;
  roadId?: string;
  adapterId?: string;
  offeringId?: string;
  stage: ModelRoadFailureStage;
  severity: ModelRoadFailureSeverity;
  disposition: ModelRoadFailureDisposition;
  at: string;
  observed: string;
  evidence: readonly string[];
  retryable: boolean;
  previousFailureId?: string;
}

export type ModelRoadFailureTrend = "first-observation" | "better" | "same" | "worse";

const FAILURE_SEVERITY_RANK: Record<ModelRoadFailureSeverity, number> = {
  degraded: 0,
  blocked: 1,
  containment: 2,
};

/**
 * Compare impact, not narrative. Stage changes remain visible in the receipts;
 * the trend only says whether containment severity improved, stayed level or
 * worsened.
 */
export function compareModelRoadFailures(
  previous: ModelRoadFailureReceipt | undefined,
  next: ModelRoadFailureReceipt,
): ModelRoadFailureTrend {
  if (!previous) return "first-observation";
  const before = FAILURE_SEVERITY_RANK[previous.severity];
  const after = FAILURE_SEVERITY_RANK[next.severity];
  if (after < before) return "better";
  if (after > before) return "worse";
  return "same";
}

/**
 * One transport family. Adapter ids are infrastructure identities, not model
 * identities. Secrets are referenced by ENVIRONMENT VARIABLE NAME only.
 */
export interface ModelProviderAdapter {
  id: string;
  providerId: string;
  protocol: ModelTransportProtocol;
  /** Public/non-secret endpoint description only. */
  endpoint: string;
  requiredEnvNames: readonly string[];
  standing: AdapterStanding;
  evidence: readonly string[];
  notes?: string;
}

/**
 * One callable or discoverable model/agent offering behind an adapter.
 * providerModelId is intentionally a string rather than a union so catalogues
 * can grow to thousands of entries without changing the type system.
 */
export interface ModelOffering {
  id: string;
  adapterId: string;
  providerModelId: string;
  kind: OfferingKind;
  capabilities: readonly ModelCapability[];
  standing: OfferingStanding;
  evidence: readonly string[];
  notes?: string;
}

export type RoadStanding = "observed" | "declared" | "unverified" | "retired";
export type RoadClass = "direct" | "gateway" | "external-agent" | "discovery-only";

/**
 * A road says how an offering may approach Atlas. seatId is optional by design:
 * the long tail can be represented without manufacturing Council identities.
 */
export interface ModelRoad {
  id: string;
  offeringId: string;
  seatId?: CouncilSeatId;
  roadClass: RoadClass;
  ingress: SemanticEnvelope;
  egress: SemanticEnvelope;
  standing: RoadStanding;
  evidence: readonly string[];
  notes?: string;
}

/**
 * Seed only what this repository can currently evidence. The manifest is meant
 * to be populated by later discovery/import passes, not by guessing the wider
 * ecosystem from popularity lists.
 */
export const MODEL_PROVIDER_ADAPTERS: readonly ModelProviderAdapter[] = [
  {
    id: "adapter.lovable-ai-gateway.chat",
    providerId: "lovable-ai-gateway",
    protocol: "openai-compatible-chat",
    endpoint: "https://ai.gateway.lovable.dev/v1/chat/completions",
    requiredEnvNames: ["LOVABLE_API_KEY"],
    standing: "observed",
    evidence: [
      "src/modules/council/council.server.ts",
      "src/lib/ai-gateway.server.ts",
      "src/routes/api/chat.ts",
    ],
    notes: "Observed gateway transport. This is not the Lovable build agent itself.",
  },
];

export const MODEL_OFFERINGS: readonly ModelOffering[] = [
  {
    id: "offering.google.gemini-3-flash-preview.via-lovable",
    adapterId: "adapter.lovable-ai-gateway.chat",
    providerModelId: "google/gemini-3-flash-preview",
    kind: "foundation-model",
    capabilities: ["respond_text"],
    standing: "observed",
    evidence: ["src/modules/council/seats.ts", "src/routes/api/chat.ts"],
    notes: "Only the evidenced Council capability is declared here; additional model capabilities are not inferred.",
  },
];

export const MODEL_ROADS: readonly ModelRoad[] = [
  {
    id: "road.gemini.via-lovable-gateway",
    offeringId: "offering.google.gemini-3-flash-preview.via-lovable",
    seatId: "gemini",
    roadClass: "gateway",
    ingress: "natural-language",
    egress: "natural-language",
    standing: "observed",
    evidence: ["src/modules/council/council.server.ts", "src/modules/council/seats.ts"],
    notes: "Existing Council/v0 path, represented here as the first normalized road record.",
  },
];

export interface ModelRoadViolation {
  code:
    | "DUPLICATE_ADAPTER_ID"
    | "DUPLICATE_OFFERING_ID"
    | "DUPLICATE_ROAD_ID"
    | "UNKNOWN_ADAPTER"
    | "UNKNOWN_OFFERING"
    | "UNKNOWN_SEAT"
    | "OBSERVED_WITHOUT_EVIDENCE"
    | "SECRET_VALUE_SHAPED_ENV_NAME";
  id: string;
  detail: string;
}

const looksLikeSecretValue = (value: string): boolean =>
  value.includes(" ") || value.includes("=") || value.startsWith("sk-") || value.startsWith("Bearer ");

/** Structural validator. Zero findings is the asserted manifest state. */
export function modelRoadViolations(
  adapters: readonly ModelProviderAdapter[] = MODEL_PROVIDER_ADAPTERS,
  offerings: readonly ModelOffering[] = MODEL_OFFERINGS,
  roads: readonly ModelRoad[] = MODEL_ROADS,
): ModelRoadViolation[] {
  const out: ModelRoadViolation[] = [];
  const adapterIds = new Set<string>();
  const offeringIds = new Set<string>();
  const roadIds = new Set<string>();
  const seatIds = new Set(COUNCIL_SEATS.map((seat) => seat.id));

  for (const adapter of adapters) {
    if (adapterIds.has(adapter.id)) {
      out.push({ code: "DUPLICATE_ADAPTER_ID", id: adapter.id, detail: "Adapter id declared more than once." });
    }
    adapterIds.add(adapter.id);
    if (adapter.standing === "observed" && adapter.evidence.length === 0) {
      out.push({ code: "OBSERVED_WITHOUT_EVIDENCE", id: adapter.id, detail: "Observed adapter has no evidence." });
    }
    for (const envName of adapter.requiredEnvNames) {
      if (looksLikeSecretValue(envName)) {
        out.push({
          code: "SECRET_VALUE_SHAPED_ENV_NAME",
          id: adapter.id,
          detail: `Configuration entry must be an environment variable name only: ${envName}`,
        });
      }
    }
  }

  for (const offering of offerings) {
    if (offeringIds.has(offering.id)) {
      out.push({ code: "DUPLICATE_OFFERING_ID", id: offering.id, detail: "Offering id declared more than once." });
    }
    offeringIds.add(offering.id);
    if (!adapterIds.has(offering.adapterId)) {
      out.push({ code: "UNKNOWN_ADAPTER", id: offering.id, detail: `Unknown adapter ${offering.adapterId}.` });
    }
    if (offering.standing === "observed" && offering.evidence.length === 0) {
      out.push({ code: "OBSERVED_WITHOUT_EVIDENCE", id: offering.id, detail: "Observed offering has no evidence." });
    }
  }

  for (const road of roads) {
    if (roadIds.has(road.id)) {
      out.push({ code: "DUPLICATE_ROAD_ID", id: road.id, detail: "Road id declared more than once." });
    }
    roadIds.add(road.id);
    if (!offeringIds.has(road.offeringId)) {
      out.push({ code: "UNKNOWN_OFFERING", id: road.id, detail: `Unknown offering ${road.offeringId}.` });
    }
    if (road.seatId && !seatIds.has(road.seatId)) {
      out.push({ code: "UNKNOWN_SEAT", id: road.id, detail: `Unknown Council seat ${road.seatId}.` });
    }
    if (road.standing === "observed" && road.evidence.length === 0) {
      out.push({ code: "OBSERVED_WITHOUT_EVIDENCE", id: road.id, detail: "Observed road has no evidence." });
    }
  }

  return out;
}

export interface ModelRoadSnapshotEntry {
  road: ModelRoad;
  offering: ModelOffering;
  adapter: ModelProviderAdapter;
}

/** Resolve roads without invoking them. This is topology, not a router. */
export function modelRoadSnapshot(
  adapters: readonly ModelProviderAdapter[] = MODEL_PROVIDER_ADAPTERS,
  offerings: readonly ModelOffering[] = MODEL_OFFERINGS,
  roads: readonly ModelRoad[] = MODEL_ROADS,
): ModelRoadSnapshotEntry[] {
  const adapterById = new Map(adapters.map((adapter) => [adapter.id, adapter]));
  const offeringById = new Map(offerings.map((offering) => [offering.id, offering]));

  return roads.flatMap((road) => {
    const offering = offeringById.get(road.offeringId);
    if (!offering) return [];
    const adapter = adapterById.get(offering.adapterId);
    if (!adapter) return [];
    return [{ road, offering, adapter }];
  });
}

export type ModelRoadAdmissionState = "inspect-only" | "eligible-for-test" | "blocked" | "quarantined";

export interface ModelRoadAdmissionDecision {
  state: ModelRoadAdmissionState;
  reasons: readonly string[];
}

/**
 * Static admission is deliberately weaker than runtime permission. It answers
 * whether a road is mature enough to test, not whether Atlas may execute an
 * action through it.
 */
export function modelRoadAdmission(
  entry: ModelRoadSnapshotEntry,
  failures: readonly ModelRoadFailureReceipt[] = [],
): ModelRoadAdmissionDecision {
  const reasons: string[] = [];

  if (failures.some((failure) => failure.severity === "containment")) {
    return { state: "quarantined", reasons: ["an unresolved containment-class failure is present"] };
  }
  if (failures.some((failure) => failure.severity === "blocked")) {
    return { state: "blocked", reasons: ["an unresolved blocked-class failure is present"] };
  }
  if ([entry.road.standing, entry.offering.standing, entry.adapter.standing].includes("retired")) {
    return { state: "blocked", reasons: ["a required road component is retired"] };
  }
  if (entry.adapter.protocol === "unknown" || entry.road.ingress === "unknown" || entry.road.egress === "unknown") {
    reasons.push("protocol or semantic envelope remains unknown");
  }
  if ([entry.road.standing, entry.offering.standing, entry.adapter.standing].some((standing) => standing !== "observed")) {
    reasons.push("one or more road components are not observed");
  }
  if (entry.road.evidence.length === 0 || entry.offering.evidence.length === 0 || entry.adapter.evidence.length === 0) {
    reasons.push("one or more road components lack evidence");
  }

  if (reasons.length > 0) return { state: "inspect-only", reasons };
  return { state: "eligible-for-test", reasons: ["all static road components are observed and evidenced"] };
}

export interface ModelRoadPreviewArtifact {
  contract: typeof MODEL_ROAD_PREVIEW_CONTRACT;
  roadId: string;
  offeringId: string;
  adapterId: string;
  seatId?: CouncilSeatId;
  providerId: string;
  providerModelId: string;
  protocol: ModelTransportProtocol;
  endpoint: string;
  requiredEnvNames: readonly string[];
  ingress: SemanticEnvelope;
  egress: SemanticEnvelope;
  admission: ModelRoadAdmissionDecision;
  evidence: readonly string[];
  executionOccurred: false;
  authorityGranted: false;
  runtimeHandoffAllowed: false;
}

/**
 * Non-executing manifestation of a road. It reveals what would be used without
 * reading secret values, making a network request, granting authority or
 * pretending a runtime handoff occurred.
 */
export function previewModelRoad(
  roadId: string,
  failures: readonly ModelRoadFailureReceipt[] = [],
  adapters: readonly ModelProviderAdapter[] = MODEL_PROVIDER_ADAPTERS,
  offerings: readonly ModelOffering[] = MODEL_OFFERINGS,
  roads: readonly ModelRoad[] = MODEL_ROADS,
): ModelRoadPreviewArtifact | undefined {
  const entry = modelRoadSnapshot(adapters, offerings, roads).find((candidate) => candidate.road.id === roadId);
  if (!entry) return undefined;
  return {
    contract: MODEL_ROAD_PREVIEW_CONTRACT,
    roadId: entry.road.id,
    offeringId: entry.offering.id,
    adapterId: entry.adapter.id,
    ...(entry.road.seatId ? { seatId: entry.road.seatId } : {}),
    providerId: entry.adapter.providerId,
    providerModelId: entry.offering.providerModelId,
    protocol: entry.adapter.protocol,
    endpoint: entry.adapter.endpoint,
    requiredEnvNames: entry.adapter.requiredEnvNames,
    ingress: entry.road.ingress,
    egress: entry.road.egress,
    admission: modelRoadAdmission(entry, failures),
    evidence: [...entry.adapter.evidence, ...entry.offering.evidence, ...entry.road.evidence],
    executionOccurred: false,
    authorityGranted: false,
    runtimeHandoffAllowed: false,
  };
}

export type RuntimeAuthorityStanding = "allowed" | "denied" | "unknown";
export type RuntimeProvenanceStanding = "known" | "missing" | "unknown";
export type RuntimeSourceStanding = "safe" | "unsafe" | "unknown";

export interface ModelRoadRuntimeFacts {
  authority: RuntimeAuthorityStanding;
  provenance: RuntimeProvenanceStanding;
  sourceSafety: RuntimeSourceStanding;
}

export interface ModelRoadRuntimeHandoffDecision {
  allowed: boolean;
  reasons: readonly string[];
}

/**
 * Broken Arrow landing principle applied to model roads: unknown authority,
 * provenance or source safety is a denial, never an invitation to guess.
 * This is a guard contract only; this module still contains no execution path.
 */
export function modelRoadRuntimeHandoffGate(
  admission: ModelRoadAdmissionDecision,
  facts: ModelRoadRuntimeFacts,
): ModelRoadRuntimeHandoffDecision {
  const reasons: string[] = [];
  if (admission.state !== "eligible-for-test") reasons.push(`static admission is ${admission.state}`);
  if (facts.authority !== "allowed") reasons.push(`authority is ${facts.authority}`);
  if (facts.provenance !== "known") reasons.push(`provenance is ${facts.provenance}`);
  if (facts.sourceSafety !== "safe") reasons.push(`source safety is ${facts.sourceSafety}`);
  return { allowed: reasons.length === 0, reasons };
}

export const MODEL_ROAD_INVARIANTS: readonly string[] = [
  "The adapter manifest describes roads; it does not invoke them.",
  "Provider, adapter, offering, residence and Council seat are separate identities.",
  "An offering may exist with no Model Commons residence and no Council seat.",
  "Adding thousands of offerings must not require adding thousands of Council seat ids.",
  "Observed records require evidence; unknown ecosystem entries are imported as unverified rather than promoted by popularity.",
  "Secret values never enter the manifest; only configuration names may be declared.",
  "Road standing does not grant authority, routing priority, trust or spending rights.",
  "A preview never executes, grants authority or authorises runtime handoff.",
  "Unknown authority, provenance or source safety fails closed at the runtime handoff guard.",
  "Every declared failure stage has an explicit surface and disposition.",
  "HIR/HSN may become semantic envelopes when their package seam is established; their names here do not assert that runtime integration exists today.",
];
