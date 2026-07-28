// Atlas — industry hub substrate types.
//
// An Industry Hub is NOT an application. It is an industry projection of the
// same Atlas substrate: eight ratified primitives (Event, Registry, Capability,
// Provenance, Relationship, Time, Place, Intent), the Registry framework, the
// Console layer, and the Steward spine.
//
// Everything in this file is declarative data. Nothing here causes a table to
// exist, a permission to be granted, or an event to be emitted. Hubs earn
// runtime surface one registry at a time, through the normal birth pattern.

import type { RegistryStatus } from "@/modules/registry/types";

export type HubId = "htc" | "healthcare" | "property-stewardship" | "ecology";

/**
 * A stage in an industry's continuity spine. The spine is the industry's
 * answer to "how does reality move through this domain?" — it is a
 * Projection of Event + Time + Relationship, never a new primitive.
 */
export interface SpineStage {
  /** Stable id, lowercase snake. */
  id: string;
  /** Industry-facing noun. */
  name: string;
  /** What this stage owns in one line. */
  owns: string;
  /** Canonical event verbs emitted as reality passes through this stage. */
  emits: string[];
}

/** A registry declared by an industry hub. Mirrors RegistryDefinition, trimmed. */
export interface HubRegistry {
  kind: string;
  name: string;
  /** Spine stage this registry primarily serves. */
  spineStageId: string;
  status: RegistryStatus;
  description: string;
  eventPrefix: string;
  /** Registries this one maintains relationships with (kind ids). */
  relatesTo: string[];
  /**
   * The pressure this registry is expected to apply to the substrate.
   * This is the whole point of a sibling hub — it is a test instrument.
   */
  pressure: string;
}

/** A console — the human projection of a domain inside a hub. */
export interface HubConsole {
  id: string;
  hubId: HubId;
  domainId: string;
  name: string;
  purpose: string;
  /** Registry kinds surfaced by this console. */
  registryKinds: string[];
  /** Event patterns this console subscribes to. */
  subscribedEventPatterns: string[];
  /** The three Mission Control questions, answered for this console. */
  answers: {
    happening: string;
    attention: string;
    next: string;
  };
}

/** Terminology overrides — the same substrate, spoken in the industry's language. */
export interface HubLexicon {
  /** Atlas term → industry term. */
  [atlasTerm: string]: string;
}

export interface IndustryHub {
  id: HubId;
  name: string;
  shortName: string;
  tagline: string;
  /** What dimension of the substrate this hub is designed to stress. */
  pressureAxis: string;
  /** Tailwind-safe accent token name used by the shell (semantic only). */
  accent: "primary" | "success" | "info" | "warning";
  status: "live" | "incubating" | "declared";
  spine: SpineStage[];
  registries: HubRegistry[];
  consoles: HubConsole[];
  lexicon: HubLexicon;
  /**
   * Industry-specific governance concerns that the shared permission layer
   * must satisfy. If any of these cannot be expressed by Capability +
   * Relationship + Provenance, that is a constitutional finding.
   */
  governanceStressors: string[];
}

/**
 * Four-tier classification applied to every existing HTC component before
 * anything is extracted into shared architecture. See COMPARISON.md.
 */
export type ComponentTier =
  | "atlas-primitive"
  | "reusable-cross-industry"
  | "industry-projection"
  | "htc-specific";

export interface ComponentClassification {
  path: string;
  name: string;
  tier: ComponentTier;
  /** Why it sits in this tier. */
  rationale: string;
  /**
   * Extraction posture. `extracted` = already shared. `hold` = contract not
   * yet clear enough; leave duplicated or incubating (Incubation Protocol).
   */
  posture: "extracted" | "extract-next" | "hold" | "fork-per-industry";
}
