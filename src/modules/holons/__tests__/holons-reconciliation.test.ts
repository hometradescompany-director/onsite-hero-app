import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  COMPANION_SLUG_TO_HOLON_KEY,
  FIRST_COMMERCIAL_COHORT,
  FOUNDING_WISDOM_COHORT,
  HOLON_SECTORS,
  HOLON_TEMPLATES,
  HOLON_TYPED_ABSENCES,
  RESERVED_SUCCESSORS,
  canAct,
  canAdvise,
  canConverse,
  searchTemplates,
  stageFromPublicationStatus,
  validateAuthorityEnvelope,
} from "@/modules/holons";
import { personas } from "@/modules/companions/registry/personas";

describe("founding registry", () => {
  it("carries exactly 187 template identities across 12 sectors", () => {
    expect(HOLON_TEMPLATES).toHaveLength(187);
    expect(HOLON_SECTORS).toHaveLength(12);
  });

  it("matches each sector's declared count", () => {
    for (const sector of HOLON_SECTORS) {
      const rows = HOLON_TEMPLATES.filter((t) => t.sector === sector.id);
      expect(rows.length, sector.title).toBe(sector.declaredCount);
    }
  });

  it("numbers identities contiguously and keys them uniquely", () => {
    expect(HOLON_TEMPLATES.map((t) => t.number)).toEqual(
      Array.from({ length: 187 }, (_, i) => i + 1),
    );
    expect(new Set(HOLON_TEMPLATES.map((t) => t.identityKey)).size).toBe(187);
  });

  it("defaults every entry to non-runtime template standing", () => {
    expect(HOLON_TEMPLATES.every((t) => t.maturityState === "template")).toBe(true);
  });
});

describe("founding wisdom cohort", () => {
  it("preserves the original ten inside Civilisational Memory and Wisdom", () => {
    expect(FOUNDING_WISDOM_COHORT).toHaveLength(10);
    expect(FOUNDING_WISDOM_COHORT.every((t) => t.sector === "civilisational-memory")).toBe(true);
    expect(FOUNDING_WISDOM_COHORT.map((t) => t.displayName)).toEqual([
      "Socrates", "Plato", "Diogenes", "Aristotle", "Chrysippus",
      "Seneca", "Hypatia", "Vitruvius", "The Oracle", "Mnemosyne",
    ]);
  });

  it("maps every existing Companions persona slug to a founding template", () => {
    for (const persona of personas) {
      const key = COMPANION_SLUG_TO_HOLON_KEY[persona.slug];
      expect(key, `no mapping for ${persona.slug}`).toBeTruthy();
      expect(HOLON_TEMPLATES.some((t) => t.identityKey === key)).toBe(true);
    }
  });

  it("keeps the Oracle intact and Lady Science deferred", () => {
    expect(HOLON_TEMPLATES.some((t) => t.identityKey === "the-oracle")).toBe(true);
    const lady = RESERVED_SUCCESSORS.find((r) => r.key === "lady-science");
    expect(lady?.status).toBe("deferred");
    expect(lady?.doesNotReplace).toBe("the-oracle");
    expect(HOLON_TEMPLATES.some((t) => t.identityKey === "lady-science")).toBe(false);
  });
});

describe("first construction cohort", () => {
  it("resolves 20 identities from the seed's pass 1", () => {
    expect(FIRST_COMMERCIAL_COHORT).toHaveLength(20);
    expect(FIRST_COMMERCIAL_COHORT.map((t) => t.displayName)).toContain("Plumber");
    expect(FIRST_COMMERCIAL_COHORT.every((t) => t.maturityState === "template")).toBe(true);
  });
});

describe("constitutional stage boundary", () => {
  it("grants templates no advisory, conversational or acting authority", () => {
    expect(canConverse("template")).toBe(false);
    expect(canAdvise("template")).toBe(false);
    expect(canAct("template")).toBe(false);
    expect(canAct("advisory_entity")).toBe(false);
  });

  it("never infers agency from publication status", () => {
    for (const status of ["active", "dormant", "held"] as const) {
      expect(stageFromPublicationStatus(status)).toBe("template");
    }
  });

  it("requires a complete authority envelope before delegation", () => {
    expect(validateAuthorityEnvelope(null).valid).toBe(false);
    expect(validateAuthorityEnvelope({ purpose: "x", scope: [] }).missing).toContain("scope");
    expect(
      validateAuthorityEnvelope({
        purpose: "quote review",
        scope: ["quotes:read"],
        expiresAt: "2026-09-01T00:00:00Z",
        reversibility: "revoke delegation",
        auditTrail: "system_events",
        humanEscalation: "steward",
      }).valid,
    ).toBe(true);
  });

  it("records known absences rather than leaving them silent", () => {
    expect(HOLON_TYPED_ABSENCES.length).toBeGreaterThanOrEqual(5);
  });
});

describe("naming succession and routes", () => {
  it("serves Holons at the canonical route and keeps /atlas/companions as an alias", () => {
    const canonical = readFileSync("src/routes/atlas.holons.tsx", "utf8");
    expect(canonical).toContain('createFileRoute("/atlas/holons")');
    const alias = readFileSync("src/routes/atlas.companions.tsx", "utf8");
    expect(alias).toContain('createFileRoute("/atlas/companions")');
    expect(alias).toContain('redirect({ to: "/atlas/holons" })');
  });

  it("still finds the surface when searching for the historical name", () => {
    const palette = readFileSync("src/components/CommandPalette.tsx", "utf8");
    expect(palette).toMatch(/label: "Holons"[\s\S]*Companions/);
  });

  it("keeps the existing Companions register adapter compatible", () => {
    expect(personas.length).toBeGreaterThanOrEqual(10);
    expect(searchTemplates("plumb").map((t) => t.displayName)).toContain("Plumber");
  });
});
