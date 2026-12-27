/**
 * Relational transmission context.
 *
 * A communication's effect is not derivable from content alone. This projection
 * keeps source provenance, relationship history, timing, channel/presence and
 * observed recipient effect distinct so Atlas can explain carrier-sensitive
 * outcomes without inventing a human trust score or granting authority.
 *
 * This module owns no new truth and persists nothing. It is a projection over
 * existing Communication + Relationship + Provenance + Event + Time evidence.
 */

export type TransmissionPresence =
  | "remote_text"
  | "remote_voice"
  | "remote_video"
  | "co_present"
  | "unknown";

export type TransmissionEffect =
  | "settled"
  | "activated"
  | "escalated"
  | "unchanged"
  | "mixed"
  | "unknown";

export type TransmissionStanding =
  | "observed"
  | "asserted"
  | "inferred"
  | "unknown";

export interface ObservedTransmissionEffect {
  readonly effect: TransmissionEffect;
  readonly standing: TransmissionStanding;
  readonly eventRef: string;
  readonly observedAt: string;
}

export interface RelationalTransmissionInput {
  /** Opaque identity of the communication event/row. */
  readonly communicationRef: string;
  /**
   * Opaque semantic/content identity. Equal refs mean the caller is asserting
   * materially equivalent content for comparison purposes.
   */
  readonly contentRef: string;
  readonly occurredAt: string;
  readonly sourceIdentityRef: string | null;
  readonly recipientIdentityRef: string | null;
  readonly relationshipRef?: string | null;
  readonly provenanceRefs?: readonly string[];
  readonly relationshipEventRefs?: readonly string[];
  readonly presence?: TransmissionPresence;
  readonly observedEffect?: ObservedTransmissionEffect | null;
}

export interface RelationalTransmissionProjection {
  readonly contextRef: string;
  readonly communicationRef: string;
  readonly contentRef: string;
  readonly occurredAt: string;
  readonly sourceIdentityRef: string | null;
  readonly recipientIdentityRef: string | null;
  readonly relationshipRef: string | null;
  readonly provenanceRefs: readonly string[];
  readonly relationshipEventRefs: readonly string[];
  readonly presence: TransmissionPresence;
  readonly observedEffect: ObservedTransmissionEffect | null;
  readonly signals: {
    readonly sourceKnown: boolean;
    readonly recipientKnown: boolean;
    readonly relationshipKnown: boolean;
    readonly provenancePresent: boolean;
    readonly relationshipHistoryPresent: boolean;
    readonly effectObserved: boolean;
  };
  /** Context is explanatory evidence only. It never grants permission. */
  readonly authorityImplication: "none";
  /** Atlas deliberately does not collapse this projection into a human score. */
  readonly aggregateTrustScore: null;
}

export interface TransmissionComparison {
  readonly sameContent: boolean;
  readonly effectChanged: boolean | null;
  readonly changedContextDimensions: readonly (
    | "source"
    | "recipient"
    | "relationship"
    | "relationship_history"
    | "provenance"
    | "presence"
    | "timing"
  )[];
  /**
   * "observed_association" means the differing effects themselves were both
   * observed. It still does not claim that any changed context dimension caused
   * the difference.
   */
  readonly causalStanding:
    | "not_comparable"
    | "candidate"
    | "observed_association";
  readonly authorityImplication: "none";
}

function assertNonEmptyRef(value: string, label: string): void {
  if (!value.trim()) {
    throw new Error(`${label} must be a non-empty opaque reference`);
  }
}

function parseIso(value: string, label: string): number {
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) {
    throw new Error(`${label} must be a valid ISO-8601 timestamp`);
  }
  return parsed;
}

function freezeStrings(values: readonly string[] | undefined): readonly string[] {
  return Object.freeze([...(values ?? [])]);
}

export function projectRelationalTransmission(
  input: RelationalTransmissionInput,
): RelationalTransmissionProjection {
  assertNonEmptyRef(input.communicationRef, "communicationRef");
  assertNonEmptyRef(input.contentRef, "contentRef");
  const occurredMs = parseIso(input.occurredAt, "occurredAt");

  if (input.relationshipRef !== undefined && input.relationshipRef !== null) {
    assertNonEmptyRef(input.relationshipRef, "relationshipRef");
  }

  const provenanceRefs = freezeStrings(input.provenanceRefs);
  const relationshipEventRefs = freezeStrings(input.relationshipEventRefs);

  for (const ref of provenanceRefs) assertNonEmptyRef(ref, "provenanceRef");
  for (const ref of relationshipEventRefs) assertNonEmptyRef(ref, "relationshipEventRef");

  const observedEffect = input.observedEffect ?? null;
  if (observedEffect) {
    assertNonEmptyRef(observedEffect.eventRef, "observedEffect.eventRef");
    const observedMs = parseIso(observedEffect.observedAt, "observedEffect.observedAt");
    if (observedMs < occurredMs) {
      throw new Error("observed effect cannot precede the communication");
    }
  }

  const relationshipRef = input.relationshipRef ?? null;
  const presence = input.presence ?? "unknown";

  return Object.freeze({
    contextRef: `atlas:relational-transmission:${input.communicationRef}`,
    communicationRef: input.communicationRef,
    contentRef: input.contentRef,
    occurredAt: input.occurredAt,
    sourceIdentityRef: input.sourceIdentityRef,
    recipientIdentityRef: input.recipientIdentityRef,
    relationshipRef,
    provenanceRefs,
    relationshipEventRefs,
    presence,
    observedEffect: observedEffect ? Object.freeze({ ...observedEffect }) : null,
    signals: Object.freeze({
      sourceKnown: Boolean(input.sourceIdentityRef),
      recipientKnown: Boolean(input.recipientIdentityRef),
      relationshipKnown: Boolean(relationshipRef),
      provenancePresent: provenanceRefs.length > 0,
      relationshipHistoryPresent: relationshipEventRefs.length > 0,
      effectObserved: observedEffect?.standing === "observed",
    }),
    authorityImplication: "none",
    aggregateTrustScore: null,
  });
}

function sameStringSet(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const left = [...a].sort();
  const right = [...b].sort();
  return left.every((value, index) => value === right[index]);
}

export function compareRelationalTransmissions(
  left: RelationalTransmissionProjection,
  right: RelationalTransmissionProjection,
): TransmissionComparison {
  if (left.contentRef !== right.contentRef) {
    return Object.freeze({
      sameContent: false,
      effectChanged: null,
      changedContextDimensions: Object.freeze([]),
      causalStanding: "not_comparable",
      authorityImplication: "none",
    });
  }

  const changed: TransmissionComparison["changedContextDimensions"][number][] = [];
  if (left.sourceIdentityRef !== right.sourceIdentityRef) changed.push("source");
  if (left.recipientIdentityRef !== right.recipientIdentityRef) changed.push("recipient");
  if (left.relationshipRef !== right.relationshipRef) changed.push("relationship");
  if (!sameStringSet(left.relationshipEventRefs, right.relationshipEventRefs)) {
    changed.push("relationship_history");
  }
  if (!sameStringSet(left.provenanceRefs, right.provenanceRefs)) changed.push("provenance");
  if (left.presence !== right.presence) changed.push("presence");
  if (left.occurredAt !== right.occurredAt) changed.push("timing");

  const leftEffect = left.observedEffect;
  const rightEffect = right.observedEffect;
  const effectChanged =
    leftEffect && rightEffect
      ? leftEffect.effect !== rightEffect.effect
      : null;

  const bothObserved =
    leftEffect?.standing === "observed" &&
    rightEffect?.standing === "observed";

  return Object.freeze({
    sameContent: true,
    effectChanged,
    changedContextDimensions: Object.freeze(changed),
    causalStanding:
      bothObserved && effectChanged !== null
        ? "observed_association"
        : "candidate",
    authorityImplication: "none",
  });
}
