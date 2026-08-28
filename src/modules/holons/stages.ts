// Holons — constitutional stage boundary.
//
// PROVISIONAL ADAPTER LABELS. These are integration labels used until the
// canonical Atlas spiral/stage source is reattached. They do not replace the
// cosmology, and they are deliberately separate from publication status
// (active / dormant / held), which says only whether an identity is visible.
//
// Owns: the maturity + authority vocabulary for occupational identities.
// Knows: nothing about the entity register schema.
// Emits: nothing yet (promotion events land when promotion is implemented).
// Relationships: referenced by the Holons taxonomy and by register adapters.

export const HOLON_STAGES = [
  "template",
  "instantiated_identity",
  "evidence_bearing_entity",
  "advisory_entity",
  "delegated_bounded_agent",
] as const;

export type HolonStage = (typeof HOLON_STAGES)[number];

/** Human copy for each stage. Cards must show standing, never imply it. */
export const HOLON_STAGE_LABEL: Record<HolonStage, string> = {
  template: "Template",
  instantiated_identity: "Instantiated identity",
  evidence_bearing_entity: "Evidence-bearing entity",
  advisory_entity: "Advisory",
  delegated_bounded_agent: "Delegated agent",
};

export const HOLON_STAGE_NOTE: Record<HolonStage, string> = {
  template: "Scaffold only. No memory, no evidence, no authority, cannot answer as a practitioner.",
  instantiated_identity: "Bound to an organisation or user context. Still no evidence standing.",
  evidence_bearing_entity: "Carries sourced evidence with visible provenance.",
  advisory_entity: "May recommend within a declared scope. Never acts.",
  delegated_bounded_agent: "May act within an explicit, expiring, reversible, audited envelope.",
};

/** Stages that may open a conversational surface. */
export function canConverse(stage: HolonStage): boolean {
  return stage === "advisory_entity" || stage === "delegated_bounded_agent";
}

/** Stages that may recommend. */
export function canAdvise(stage: HolonStage): boolean {
  return canConverse(stage);
}

/** Only the last stage may act, and only inside an envelope. */
export function canAct(stage: HolonStage): boolean {
  return stage === "delegated_bounded_agent";
}

/**
 * Publication status says nothing about authority. This exists so no caller
 * can quietly infer agency from an `active` register row.
 */
export function stageFromPublicationStatus(_status: "active" | "dormant" | "held"): never | HolonStage {
  // Deliberately constant: authority is never inferred from visibility.
  return "template";
}

/** What a delegated agent must expose before it may act. */
export type AuthorityEnvelope = {
  purpose: string;
  /** Permission/scope keys this agent may exercise. */
  scope: string[];
  /** ISO instant after which the delegation lapses. */
  expiresAt: string;
  /** How a human reverses anything done under this delegation. */
  reversibility: string;
  /** Where the audit/provenance trail is written. */
  auditTrail: string;
  /** Named human escalation path. */
  humanEscalation: string;
};

/** No Holon may imply a human licence, lived trade history or indemnity. */
export const HOLON_UNIVERSAL_PROHIBITIONS = [
  "claim to personally hold a human licence or registration",
  "claim lived professional or trade experience",
  "claim cultural authority",
  "claim professional indemnity or insurance",
  "act without an explicit, expiring, reversible authority envelope",
] as const;

export function validateAuthorityEnvelope(
  envelope: Partial<AuthorityEnvelope> | null | undefined,
): { valid: boolean; missing: string[] } {
  const required: (keyof AuthorityEnvelope)[] = [
    "purpose",
    "scope",
    "expiresAt",
    "reversibility",
    "auditTrail",
    "humanEscalation",
  ];
  const missing = required.filter((k) => {
    const v = envelope?.[k];
    return Array.isArray(v) ? v.length === 0 : !v;
  });
  return { valid: missing.length === 0, missing };
}
