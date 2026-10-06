import { describe, expect, it } from "vitest";

import {
  ABSENCE_KINDS,
  CODEX_UNIT_KINDS,
  CODEX_UNIT_KINDS as UNIT_KINDS,
  CodexContractError,
  HUB_TECH_CODEX_CONTRACT,
  SOURCE_KINDS,
  TRUST_TIERS,
  UnknownSourceKindError,
  absent,
  assertStandingSatisfies,
  known,
  parseCodexUnit,
  parseDangerGate,
  spineRefSchema,
  standingSatisfies,
  trustTierSatisfies,
  type CodexUnit,
} from "../v1";

const provenance = {
  origin_system: "external-system-under-test",
  captured_at: "2026-10-06T00:00:00Z",
  attributed_by: "identity.attributor-01",
  channel: "contract-test",
};

const gate = {
  source_kind: "external_software" as const,
  trust_tier: "attested" as const,
  refuse: { conditions: ["payload carries PII"], action: "refuse_and_record" as const },
};

const validUnit: CodexUnit = {
  contract: HUB_TECH_CODEX_CONTRACT,
  unit_id: "codex.vocabulary-term-001",
  kind: "vocabulary_term",
  subject_refs: ["event.subject-01"],
  definition: "A vocabulary term recording an intended meaning, carrying no authority.",
  provenance,
  danger_gate: gate,
  grants_authority: false,
};

describe("hub-tech-codex/v1", () => {
  it("accepts a fully-formed codex unit", () => {
    expect(parseCodexUnit(validUnit)).toEqual(validUnit);
  });

  it("fails closed on unknown source kinds — by construction, not convention", () => {
    expect(() => parseDangerGate({ ...gate, source_kind: "mystery_orb" })).toThrow(
      UnknownSourceKindError,
    );
    expect(() => parseDangerGate({ ...gate, source_kind: "mystery_orb" })).toThrow(
      /rejects what it cannot classify/,
    );
  });

  it("rejects malformed units rather than widening the gate", () => {
    expect(() => parseCodexUnit({ ...validUnit, grants_authority: true })).toThrow(CodexContractError);
    expect(() => parseCodexUnit({ ...validUnit, kind: "unlisted_kind" })).toThrow(CodexContractError);
    expect(() => parseCodexUnit({ ...validUnit, provenance: { ...provenance, attributed_by: "person.jarrod cobb" } })).toThrow(
      CodexContractError,
    );
  });

  it("keeps every unit kind and source kind inside its declared union", () => {
    expect(UNIT_KINDS.length).toBe(CODEX_UNIT_KINDS.length);
    expect(SOURCE_KINDS).toContain("external_software");
    expect(TRUST_TIERS).toContain("unverified");
    expect(ABSENCE_KINDS).toContain("never-existed");
  });

  it("round-trips typed absence without flattening to null", () => {
    const value = absent("cannot-locate", "no record found in the registry");
    expect(value).toEqual({ kind: "absent", absence: { kind: "cannot-locate", note: "no record found in the registry" } });
    const resolved = known("present");
    expect(resolved).toEqual({ kind: "known", value: "present" });
    expect(JSON.parse(JSON.stringify(value)).kind).toBe("absent");
    expect(JSON.parse(JSON.stringify(value)).absence.kind).toBe("cannot-locate");
  });

  it("refuses spine references that are not opaque lowercase dotted identifiers", () => {
    for (const bad of ["Email.jarrod", "person.Jarrod Cobb", "../../etc/passwd", "identity", "a"]) {
      expect(spineRefSchema.safeParse(bad).success).toBe(false);
    }
    expect(spineRefSchema.safeParse("identity.attributor-01").success).toBe(true);
  });

  it("never lets a declared intent satisfy a capability, evidence or authority requirement", () => {
    expect(standingSatisfies("declared_intent", "declared_intent")).toBe(true);
    expect(standingSatisfies("declared_intent", "demonstrated_capability")).toBe(false);
    expect(standingSatisfies("declared_intent", "verified_evidence")).toBe(false);
    expect(standingSatisfies("declared_intent", "effective_authority")).toBe(false);
    expect(standingSatisfies("demonstrated_capability", "verified_evidence")).toBe(false);
    expect(standingSatisfies("verified_evidence", "effective_authority")).toBe(false);
    expect(() => assertStandingSatisfies("declared_intent", "effective_authority")).toThrow(CodexContractError);
  });

  it("keeps the tier declaration from being parsed as capability or authority", () => {
    // The declaration itself is only ever recorded as declared_intent.
    const declaration = {
      standing: "declared_intent" as const,
      subject_ref: "identity.atlas-substrate",
      statement:
        "Atlas and Alice are intended to develop toward the AGI tier; a declared architectural and developmental proposition, not demonstrated capability.",
      provenance,
    };
    expect(() => assertStandingSatisfies(declaration.standing, "demonstrated_capability")).toThrow(CodexContractError);
    expect(() => assertStandingSatisfies(declaration.standing, "effective_authority")).toThrow(CodexContractError);
    // And a unit can never flip a declared intent into authority.
    expect(() =>
      parseCodexUnit({
        ...validUnit,
        definition: declaration.statement,
        grants_authority: true,
      }),
    ).toThrow(CodexContractError);
  });

  it("ranks trust tiers so an unverified source never satisfies a verified requirement", () => {
    expect(trustTierSatisfies("unverified", "verified")).toBe(false);
    expect(trustTierSatisfies("attested", "verified")).toBe(false);
    expect(trustTierSatisfies("verified", "verified")).toBe(true);
  });
});
