// Holon Genome — the seven transitions. Pure functions of their inputs:
// no clock, no randomness, no I/O. Every refusal is a typed value; nothing throws.

import { canonicalGenomeDigest } from "./digest";
import {
  GENESIS_DIGEST,
  GENOME_SCHEMA,
  type EncounterInput,
  type FocusInput,
  type FocusState,
  type GenomeEvent,
  type GenomeRefusal,
  type GenomeResult,
  type HolonGenomeSnapshot,
  type NameRecord,
  type NamingDisposition,
  type OrientInput,
  type ProposeNameInput,
  type RefusalCode,
  type ResolveNameInput,
  type ReturnInput,
  type SeedInput,
  type TransitionEnvelope,
} from "./types";

type Body = Omit<HolonGenomeSnapshot, "headDigest">;

const text = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const texts = (v: unknown): v is readonly string[] => Array.isArray(v) && v.every(text);

function refuse(code: RefusalCode, reason: string): GenomeResult {
  return { ok: false, refusal: { code, reason } };
}

function seal(body: Body): HolonGenomeSnapshot {
  return { ...body, headDigest: canonicalGenomeDigest(body) };
}

/** Everything inside the genome that a claim could point back at. */
function ownRefs(s: HolonGenomeSnapshot): ReadonlySet<string> {
  return new Set<string>([
    s.genomeId,
    s.continuity.id,
    ...s.events.map((e) => e.id),
    ...s.orientations.map((o) => o.id),
    ...s.encounters.map((e) => e.id),
    ...s.relationships.map((r) => r.id),
    ...s.names.map((n) => n.proposalId),
  ]);
}

function gate(s: HolonGenomeSnapshot, e: TransitionEnvelope): GenomeRefusal | null {
  if (!e || !text(e.eventId) || !text(e.at) || !text(e.previousDigest)) {
    return { code: "malformed_envelope", reason: "eventId, at and previousDigest are required." };
  }
  if (!texts(e.provenanceRefs) || e.provenanceRefs.length === 0) {
    return { code: "provenance_required", reason: "A transition needs at least one provenance reference." };
  }
  if (s.returnRecord !== null) {
    return { code: "genome_returned", reason: "This genome has returned; a successor is a new genome." };
  }
  if (e.previousDigest !== s.headDigest) {
    return { code: "previous_digest_mismatch", reason: "previousDigest is not the digest of the current state." };
  }
  if (s.events.some((ev) => ev.id === e.eventId)) {
    return { code: "duplicate_event_id", reason: `Event id ${e.eventId} is already in the chain.` };
  }
  if (e.authorityClaim !== undefined) {
    const own = ownRefs(s);
    const basis = Array.isArray(e.authorityClaim.basisRefs) ? e.authorityClaim.basisRefs : [];
    if (basis.some((b) => own.has(b))) {
      return {
        code: "self_authorisation_refused",
        reason: "A claim resting on the genome's own records cannot authorise the genome.",
      };
    }
    return { code: "authority_not_grantable", reason: "This model can never hold or grant authority." };
  }
  return null;
}

function base(e: TransitionEnvelope) {
  return {
    id: e.eventId,
    at: e.at,
    provenanceRefs: [...e.provenanceRefs],
    previousDigest: e.previousDigest,
  };
}

function commit(s: HolonGenomeSnapshot, patch: Partial<Body>, event: GenomeEvent): GenomeResult {
  const { headDigest: _prev, ...body } = s;
  void _prev;
  const continuity = patch.continuity ?? s.continuity;
  const snapshot = seal({
    ...body,
    ...patch,
    continuity: { ...continuity, eventIds: [...continuity.eventIds, event.id] },
    events: [...s.events, event],
  });
  return { ok: true, snapshot, event };
}

export function createGenomeSeed(input: SeedInput): GenomeResult {
  if (!input || !text(input.genomeId) || !text(input.eventId) || !text(input.at)) {
    return refuse("malformed_envelope", "genomeId, eventId and at are required.");
  }
  if (!texts(input.provenanceRefs) || input.provenanceRefs.length === 0) {
    return refuse("provenance_required", "A seed needs at least one provenance reference.");
  }
  const field = input.field;
  if (!field || !text(field.id) || !Array.isArray(field.possibilities)) {
    return refuse("malformed_envelope", "A seed needs a declared field.");
  }
  if (field.possibilities.length === 0) {
    return refuse("field_has_no_possibilities", "A field that offers nothing cannot be focused on.");
  }
  const ids = field.possibilities.map((p) => p?.id);
  if (!texts(ids) || new Set(ids).size !== ids.length) {
    return refuse("malformed_envelope", "Possibility ids must be non-empty and unique.");
  }
  const event: GenomeEvent = {
    kind: "genome.seeded",
    id: input.eventId,
    at: input.at,
    provenanceRefs: [...input.provenanceRefs],
    previousDigest: GENESIS_DIGEST,
    fieldId: field.id,
  };
  const snapshot = seal({
    schema: GENOME_SCHEMA,
    genomeId: input.genomeId,
    field: {
      id: field.id,
      label: field.label,
      possibilities: field.possibilities.map((p) => ({ id: p.id, label: p.label })),
    },
    orientations: [],
    focus: { kind: "unallocated" },
    encounters: [],
    relationships: [],
    names: [],
    continuity: { id: `${input.genomeId}.thread`, phase: "open", eventIds: [event.id] },
    returnRecord: null,
    events: [event],
    authority: { kind: "none" },
    implementationAuthority: "inspection_only",
    externalOntologyEstablished: false,
    simulated: true,
  });
  return { ok: true, snapshot, event };
}

export function orientGenome(s: HolonGenomeSnapshot, input: OrientInput): GenomeResult {
  const no = gate(s, input);
  if (no) return { ok: false, refusal: no };
  if (!text(input.orientationId) || !text(input.attractor) || !Array.isArray(input.inheritedFromRefs)) {
    return refuse("malformed_envelope", "orientationId, attractor and inheritedFromRefs are required.");
  }
  if (s.orientations.some((o) => o.id === input.orientationId)) {
    return refuse("malformed_envelope", `Orientation ${input.orientationId} already exists.`);
  }
  return commit(
    s,
    {
      orientations: [
        ...s.orientations,
        {
          id: input.orientationId,
          attractor: input.attractor,
          register: input.register,
          standing: input.standing,
          inheritedFromRefs: [...input.inheritedFromRefs],
          provenanceRefs: [...input.provenanceRefs],
          grantsPermission: false,
          eventId: input.eventId,
        },
      ],
    },
    { ...base(input), kind: "orientation.inherited", orientationId: input.orientationId },
  );
}

export function directFocus(s: HolonGenomeSnapshot, input: FocusInput): GenomeResult {
  const no = gate(s, input);
  if (no) return { ok: false, refusal: no };
  const intent = input.intent;
  if (!intent || !["allocate", "move", "release"].includes(intent.kind)) {
    return refuse("malformed_envelope", "A focus intent is allocate, move or release.");
  }
  if (intent.kind === "release") {
    if (s.focus.kind !== "allocated") return refuse("focus_not_allocated", "There is no focus to release.");
    const last = s.focus.possibilityId;
    return commit(
      s,
      { focus: { kind: "released", lastPossibilityId: last, byEventId: input.eventId } },
      { ...base(input), kind: "focus.released", lastPossibilityId: last },
    );
  }
  if (!s.field.possibilities.some((p) => p.id === intent.possibilityId)) {
    return refuse("possibility_outside_field", "Focus cannot be directed beyond the declared field.");
  }
  const focus: FocusState = {
    kind: "allocated",
    possibilityId: intent.possibilityId,
    sinceEventId: input.eventId,
  };
  if (intent.kind === "allocate") {
    if (s.focus.kind === "allocated") {
      return refuse("focus_already_allocated", "Focus is already allocated; move or release it.");
    }
    return commit(s, { focus }, { ...base(input), kind: "focus.allocated", possibilityId: intent.possibilityId });
  }
  if (s.focus.kind !== "allocated") return refuse("focus_not_allocated", "There is no focus to move.");
  return commit(s, { focus }, { ...base(input), kind: "focus.moved", possibilityId: intent.possibilityId });
}

export function recordEncounter(s: HolonGenomeSnapshot, input: EncounterInput): GenomeResult {
  const no = gate(s, input);
  if (no) return { ok: false, refusal: no };
  if (!text(input.encounterId) || !text(input.withRef) || typeof input.description !== "string") {
    return refuse("malformed_envelope", "encounterId, withRef and description are required.");
  }
  if (s.encounters.some((e) => e.id === input.encounterId)) {
    return refuse("malformed_envelope", `Encounter ${input.encounterId} already exists.`);
  }
  if (s.focus.kind !== "allocated") {
    return refuse("focus_not_allocated", "An encounter happens where focus is allocated.");
  }
  const relationshipId = `rel.${input.encounterId}`;
  return commit(
    s,
    {
      encounters: [
        ...s.encounters,
        {
          id: input.encounterId,
          possibilityId: s.focus.possibilityId,
          withRef: input.withRef,
          description: input.description,
          eventId: input.eventId,
        },
      ],
      relationships: [
        ...s.relationships,
        {
          id: relationshipId,
          withRef: input.withRef,
          relation: input.relation,
          standing: input.standing,
          fromEncounterId: input.encounterId,
          authorityGrant: { kind: "none" },
        },
      ],
    },
    { ...base(input), kind: "encounter.recorded", encounterId: input.encounterId, relationshipId },
  );
}

export function proposeName(s: HolonGenomeSnapshot, input: ProposeNameInput): GenomeResult {
  const no = gate(s, input);
  if (no) return { ok: false, refusal: no };
  if (!text(input.proposalId) || !text(input.name) || !text(input.proposedByRef)) {
    return refuse("malformed_envelope", "proposalId, name and proposedByRef are required.");
  }
  if (s.encounters.length === 0) {
    return refuse("premature_naming", "A name cannot be proposed before anything has been encountered.");
  }
  if (s.names.some((n) => n.proposalId === input.proposalId)) {
    return refuse("duplicate_proposal", `Proposal ${input.proposalId} already exists.`);
  }
  const record: NameRecord = {
    proposalId: input.proposalId,
    name: input.name,
    disposition: "proposed",
    proposedByRef: input.proposedByRef,
    successorProposalId: null,
    history: [{ disposition: "proposed", name: input.name, eventId: input.eventId }],
    provesIdentity: false,
    grantsAuthority: false,
  };
  return commit(
    s,
    { names: [...s.names, record] },
    { ...base(input), kind: "name.proposed", proposalId: input.proposalId, name: input.name },
  );
}

/** Spec §5 — naming transitions (`from → allowed`). */
const NAMING_TRANSITIONS: Readonly<Record<NamingDisposition, readonly NamingDisposition[]>> = {
  proposed: ["accepted", "held", "revised", "layered", "relinquished"],
  held: ["accepted", "revised", "layered", "relinquished"],
  revised: ["accepted", "held", "revised", "layered", "relinquished"],
  accepted: ["revised", "relinquished", "succeeded"],
  layered: ["revised", "relinquished", "succeeded"],
  relinquished: [],
  succeeded: [],
};

export function resolveName(s: HolonGenomeSnapshot, input: ResolveNameInput): GenomeResult {
  const no = gate(s, input);
  if (no) return { ok: false, refusal: no };
  const current = s.names.find((n) => n.proposalId === input.proposalId);
  if (!current) return refuse("unknown_proposal", `No proposal ${String(input.proposalId)} exists.`);
  const to = input.disposition;
  if (!NAMING_TRANSITIONS[current.disposition]?.includes(to)) {
    return refuse("invalid_naming_transition", `A ${current.disposition} name cannot become ${String(to)}.`);
  }
  let name = current.name;
  let successorProposalId = current.successorProposalId;
  if (to === "revised") {
    if (!text(input.revisedName) || input.revisedName === current.name) {
      return refuse("invalid_naming_transition", "A revision needs a new, non-empty name.");
    }
    name = input.revisedName;
  }
  if (to === "layered") {
    const other = s.names.some((n) => n.proposalId !== current.proposalId && n.disposition === "accepted");
    if (!other) return refuse("invalid_naming_transition", "Layering needs another currently accepted name.");
  }
  if (to === "succeeded") {
    const successor = s.names.find((n) => n.proposalId === input.successorProposalId);
    if (
      !successor ||
      successor.proposalId === current.proposalId ||
      (successor.disposition !== "accepted" && successor.disposition !== "layered")
    ) {
      return refuse("invalid_naming_transition", "Succession needs a different, currently live name.");
    }
    successorProposalId = successor.proposalId;
  }
  const next: NameRecord = {
    ...current,
    name,
    disposition: to,
    successorProposalId,
    history: [...current.history, { disposition: to, name, eventId: input.eventId }],
  };
  return commit(
    s,
    { names: s.names.map((n) => (n.proposalId === current.proposalId ? next : n)) },
    { ...base(input), kind: "name.resolved", proposalId: current.proposalId, disposition: to, name },
  );
}

export function returnInheritance(s: HolonGenomeSnapshot, input: ReturnInput): GenomeResult {
  const no = gate(s, input);
  if (no) return { ok: false, refusal: no };
  if (!text(input.returnsToRef) || !Array.isArray(input.inheritance)) {
    return refuse("malformed_envelope", "returnsToRef and inheritance are required.");
  }
  if (!["dissolution", "completion", "relinquishment"].includes(input.cause)) {
    return refuse("malformed_envelope", "cause is dissolution, completion or relinquishment.");
  }
  if (ownRefs(s).has(input.returnsToRef)) {
    return refuse("self_return", "A genome cannot return its inheritance to itself.");
  }
  const focus: FocusState =
    s.focus.kind === "allocated"
      ? { kind: "released", lastPossibilityId: s.focus.possibilityId, byEventId: input.eventId }
      : s.focus;
  return commit(
    s,
    {
      focus,
      continuity: { ...s.continuity, phase: "returned" },
      returnRecord: {
        cause: input.cause,
        returnsToRef: input.returnsToRef,
        lineage: {
          threadId: s.continuity.id,
          eventIds: [...s.events.map((e) => e.id), input.eventId],
          nameProposalIds: s.names.map((n) => n.proposalId),
        },
        semanticResonance: input.resonance
          ? {
              kind: "recorded",
              withRef: input.resonance.withRef,
              note: input.resonance.note,
              isCausalEvidence: false,
            }
          : { kind: "none_recorded" },
        assertedSameness: input.assertedSameness
          ? {
              kind: "asserted_unverified",
              assertedByRef: input.assertedSameness.assertedByRef,
              withRef: input.assertedSameness.withRef,
              standing: "unknown",
            }
          : { kind: "not_asserted", standing: "unknown" },
        inheritance: [...input.inheritance],
        consciousnessClaim: "none",
        eventId: input.eventId,
      },
    },
    { ...base(input), kind: "inheritance.returned", returnsToRef: input.returnsToRef },
  );
}
