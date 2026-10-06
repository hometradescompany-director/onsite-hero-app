/**
 * hub-tech-codex/v1 — the canonical codex layer: the compressed vocabulary any
 * external system must speak to be treated as *potential source* without
 * becoming *potential danger*.
 *
 * This file is the boundary. It is pure and dependency-free apart from zod, so
 * a consuming system can copy it verbatim and compile against the same shapes.
 *
 * Rules encoded here, not merely documented:
 *  - The codex conveys vocabulary and provenance. It never conveys authority.
 *    `grantsAuthority` is structurally false on every unit; there is no field
 *    that can carry an authority grant.
 *  - Every unit carries a provenance envelope. Origin, capture time and
 *    attributing actor are required, not optional.
 *  - Typed absence is first-class. A field that is not known states why it is
 *    not known; it is never flattened to null and never guessed.
 *  - A danger gate stands on every unit: the source declares its kind and
 *    trust tier, and the unit names the conditions under which it must be
 *    refused. An unknown source kind is rejected by construction, not by
 *    convention.
 *  - Every cross-boundary identifier is an opaque spine reference. No PII, no
 *    raw database ids, no addresses, no human names.
 *  - Versioned and additive-only. Breaking changes become v2; v1 is never
 *    edited in place.
 *
 * Epistemic standings are structurally distinct. `declared_intent`,
 * `demonstrated_capability`, `verified_evidence` and `effective_authority` are
 * separate kinds; an intended classification can never satisfy a capability,
 * evidence or authority field.
 */
import { z } from "zod";

export const HUB_TECH_CODEX_CONTRACT = "hub-tech-codex/v1" as const;
export type HubTechCodexContract = typeof HUB_TECH_CODEX_CONTRACT;

/** Contract versions this build will answer for. Newest first. */
export const SUPPORTED_CODEX_CONTRACTS = ["hub-tech-codex/v1"] as const;

// ---------------------------------------------------------------------------
// Opaque spine references
// ---------------------------------------------------------------------------

/**
 * Opaque pseudonymous references into Atlas's spine registries. The pattern
 * admits only lowercase dotted/colon identifiers — no emails, no spaces, no
 * path traversal, nothing that could carry a human name or a raw row id.
 */
export const SPINE_REF_PATTERN = /^[a-z][a-z0-9_]*(\.[a-z0-9_:-]+)*$/;

export const SPINE_REGISTRIES = [
  "identity",
  "event",
  "relationship",
  "evidence",
  "stewardship",
] as const;
export type SpineRegistry = (typeof SPINE_REGISTRIES)[number];

export const spineRefSchema = z
  .string()
  .min(3)
  .max(128)
  .regex(SPINE_REF_PATTERN, "spine reference must be a lowercase dotted identifier")
  .superRefine((value, ctx) => {
    const [registry, ...rest] = value.split(".");
    if (!(SPINE_REGISTRIES as readonly string[]).includes(registry)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `spine reference must name one of: ${SPINE_REGISTRIES.join(", ")}`,
      });
      return;
    }
    if (rest.length === 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "spine reference must carry a handle after the registry" });
      return;
    }
    for (const reserved of ["password", "email", "phone", "address", "name.", "person."]) {
      if (value.includes(reserved)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "spine references must not carry PII" });
        return;
      }
    }
  });

export type SpineRef = z.infer<typeof spineRefSchema>;

// ---------------------------------------------------------------------------
// Typed absence
// ---------------------------------------------------------------------------

export const ABSENCE_KINDS = [
  "never-existed",
  "cannot-locate",
  "superseded",
  "unresolvable",
  "not-yet-declared",
] as const;
export type AbsenceKind = (typeof ABSENCE_KINDS)[number];

export const absenceSchema = z.object({
  kind: z.enum(ABSENCE_KINDS),
  note: z.string().max(500).optional(),
});
export type Absence = z.infer<typeof absenceSchema>;

/** `T | Absence` — an absent value states why, it is never null and never a guess. */
export type CodexValue<T> = { kind: "known"; value: T } | { kind: "absent"; absence: Absence };

export function absent(reason: AbsenceKind, note?: string): CodexValue<never> {
  return { kind: "absent", absence: { kind: reason, note } };
}

export function known<T>(value: T): CodexValue<T> {
  return { kind: "known", value };
}

export const codexValueSchema = <T extends z.ZodTypeAny>(inner: T) =>
  z.union([z.object({ kind: z.literal("known"), value: inner }), z.object({ kind: z.literal("absent"), absence: absenceSchema })]);

// ---------------------------------------------------------------------------
// Provenance envelope — required on every unit
// ---------------------------------------------------------------------------

export const provenanceSchema = z.object({
  /** The system the unit was captured from. Never a person's name. */
  origin_system: z.string().min(3).max(128),
  /** ISO-8601 instant the unit was captured. */
  captured_at: z.string().min(20).max(64),
  /** Opaque reference to the actor (human or system) that attributed the unit. */
  attributed_by: spineRefSchema,
  /** How the unit reached Atlas. */
  channel: z.string().min(3).max(128),
});
export type Provenance = z.infer<typeof provenanceSchema>;

// ---------------------------------------------------------------------------
// Epistemic standings — structurally distinct, never interchangeable
// ---------------------------------------------------------------------------

export const EPISTEMIC_STANDINGS = [
  "declared_intent",
  "demonstrated_capability",
  "verified_evidence",
  "effective_authority",
] as const;
export type EpistemicStanding = (typeof EPISTEMIC_STANDINGS)[number];

/**
 * A standing claim. `declared_intent` is an aspiration recorded by the
 * steward; it is the *weakest* standing and can never be promoted into a
 * capability, evidence or authority claim by this contract — the mismatch
 * guard below fails closed on any attempt.
 */
export const epistemicClaimSchema = z.object({
  standing: z.enum(EPISTEMIC_STANDINGS),
  subject_ref: spineRefSchema,
  statement: z.string().min(3).max(2000),
  provenance: provenanceSchema,
});
export type EpistemicClaim = z.infer<typeof epistemicClaimSchema>;

export class CodexContractError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CodexContractError";
  }
}

/**
 * Fail-closed: a weaker standing may never be recorded as satisfying a
 * stronger one. Declared intent is not capability; capability is not
 * evidence; evidence is not authority. Deliberately asymmetric — the
 * strongest standing may still *reference* a weaker one (e.g. evidence about
 * a declared intent), but the weaker never satisfies the stronger.
 */
const STANDING_RANK: Record<EpistemicStanding, number> = {
  declared_intent: 0,
  demonstrated_capability: 1,
  verified_evidence: 2,
  effective_authority: 3,
};

export function standingSatisfies(claim: EpistemicStanding, required: EpistemicStanding): boolean {
  return STANDING_RANK[claim] >= STANDING_RANK[required];
}

export function assertStandingSatisfies(claim: EpistemicStanding, required: EpistemicStanding): void {
  if (!standingSatisfies(claim, required)) {
    throw new CodexContractError(
      `standing "${claim}" cannot satisfy a requirement of standing "${required}"`,
    );
  }
}

// ---------------------------------------------------------------------------
// Danger gate — on every unit
// ---------------------------------------------------------------------------

/**
 * Declared source kinds. Anything outside this list is rejected by
 * construction; the codex never guesses what an unknown source is.
 * Additive-only: new kinds extend this union in a minor revision, never
 * silently at runtime.
 */
export const SOURCE_KINDS = [
  "external_software",
  "human_declaration",
  "atlas_internal",
  "federated_product",
] as const;
export type SourceKind = (typeof SOURCE_KINDS)[number];

/**
 * Trust tiers. `unverified` is a real tier — recorded, not refused — but it
 * can never satisfy a `verified` requirement downstream.
 */
export const TRUST_TIERS = ["unverified", "attested", "verified"] as const;
export type TrustTier = (typeof TRUST_TIERS)[number];

export const refuseConditionsSchema = z.object({
  /** Conditions under which this unit must be refused intake or use. */
  conditions: z.array(z.string().min(3).max(300)).min(1),
  /** What the gate does when a refuse condition fires. */
  action: z.enum(["refuse", "refuse_and_record", "escalate_to_steward"]),
});

export const dangerGateSchema = z.object({
  source_kind: z.enum(SOURCE_KINDS),
  trust_tier: z.enum(TRUST_TIERS),
  refuse: refuseConditionsSchema,
});
export type DangerGate = z.infer<typeof dangerGateSchema>;

export class UnknownSourceKindError extends CodexContractError {
  constructor(public readonly sourceKind: string) {
    super(`unknown source kind "${sourceKind}" — the codex rejects what it cannot classify`);
  }
}

/**
 * The danger gate, enforced by construction. Unknown source kinds throw
 * rather than becoming units with implicit trust.
 */
export function parseDangerGate(input: unknown): DangerGate {
  const parsed = dangerGateSchema.safeParse(input);
  if (!parsed.success) {
    const kind = (input as { source_kind?: unknown } | null)?.source_kind;
    if (typeof kind === "string" && !(SOURCE_KINDS as readonly string[]).includes(kind)) {
      throw new UnknownSourceKindError(kind);
    }
    throw new CodexContractError(`invalid danger gate: ${parsed.error.issues[0]?.message ?? "malformed"}`);
  }
  return parsed.data;
}

/** A verified-tier gate must not pretend an unverified source is verified. */
export function trustTierSatisfies(actual: TrustTier, required: TrustTier): boolean {
  return TRUST_TIERS.indexOf(actual) >= TRUST_TIERS.indexOf(required);
}

// ---------------------------------------------------------------------------
// Codex units
// ---------------------------------------------------------------------------

export const CODEX_UNIT_KINDS = ["vocabulary_term", "source_declaration", "standing_claim", "interface_binding"] as const;
export type CodexUnitKind = (typeof CODEX_UNIT_KINDS)[number];

export const codexUnitSchema = z.object({
  contract: z.literal(HUB_TECH_CODEX_CONTRACT),
  unit_id: z.string().min(3).max(128).regex(SPINE_REF_PATTERN),
  kind: z.enum(CODEX_UNIT_KINDS),
  /** Opaque references to the spine registries this unit speaks about. */
  subject_refs: z.array(spineRefSchema).min(1).max(32),
  /** Human-readable, PII-free vocabulary definition. */
  definition: z.string().min(3).max(4000),
  provenance: provenanceSchema,
  danger_gate: dangerGateSchema,
  /** Structurally false. The codex is vocabulary; it never grants authority. */
  grants_authority: z.literal(false),
});
export type CodexUnit = z.infer<typeof codexUnitSchema>;

export function parseCodexUnit(input: unknown): CodexUnit {
  const parsed = codexUnitSchema.safeParse(input);
  if (!parsed.success) {
    throw new CodexContractError(`invalid codex unit: ${parsed.error.issues[0]?.message ?? "malformed"}`);
  }
  return parsed.data;
}

/** Read a codex unit that may be an envelope or already-parsed unit. */
export function readCodexUnit(input: unknown): CodexUnit | null {
  try {
    return parseCodexUnit(input);
  } catch {
    return null;
  }
}
