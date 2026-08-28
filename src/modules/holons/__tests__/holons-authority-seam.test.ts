import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  HOLON_STAGES,
  HOLON_TEMPLATES,
  canAct,
  canAdvise,
  canConverse,
  stageFromPublicationStatus,
  validateAuthorityEnvelope,
} from "@/modules/holons";

const ROUTE = readFileSync("src/routes/atlas.holons.tsx", "utf8");
const CARD = readFileSync("src/modules/holons/components/HolonTemplateCard.tsx", "utf8");

describe("template cards never gain advisory capability", () => {
  it("keeps every founding template at non-conversational standing", () => {
    for (const t of HOLON_TEMPLATES) {
      expect(canConverse(t.maturityState), t.identityKey).toBe(false);
      expect(canAdvise(t.maturityState), t.identityKey).toBe(false);
      expect(canAct(t.maturityState), t.identityKey).toBe(false);
    }
  });

  it("does not wire the template card to any persona or chat surface", () => {
    expect(CARD).not.toMatch(/PersonaChat|persona|Banter|thread|message/i);
    // The card exposes selection only — no summon handler.
    expect(CARD).not.toMatch(/onSummon/);
  });

  it("summons PersonaChat only from evidence-bearing register records", () => {
    // PersonaChat is fed by `summoned`, and `summoned` is only ever set by the
    // register-backed PortraitFrame — never by a template card.
    expect(ROUTE).toMatch(/onSummon=\{setSummoned\}/);
    expect(ROUTE).not.toMatch(/HolonTemplateCard[\s\S]{0,400}setSummoned/);
    const summonAssignments = ROUTE.match(/setSummoned\(/g) ?? [];
    expect(summonAssignments.length).toBeLessThanOrEqual(1);
  });

  it("cannot be talked into authority by broadened permissions", () => {
    // Authority is a property of the stage, not of the caller's role. There is
    // no role, capability or permission input anywhere in the predicates.
    for (const stage of HOLON_STAGES) {
      expect(canAct(stage)).toBe(stage === "delegated_bounded_agent");
      expect(canConverse(stage)).toBe(
        stage === "advisory_entity" || stage === "delegated_bounded_agent",
      );
    }
    expect(canAct.length).toBe(1);
    expect(canAdvise.length).toBe(1);
  });

  it("refuses delegation without a complete, expiring, reversible envelope", () => {
    const partial = {
      purpose: "quote review",
      scope: ["quotes:read"],
      auditTrail: "system_events",
    };
    const result = validateAuthorityEnvelope(partial);
    expect(result.valid).toBe(false);
    expect(result.missing).toEqual(
      expect.arrayContaining(["expiresAt", "reversibility", "humanEscalation"]),
    );
  });
});

describe("typed UI/data seam — no silent promotion", () => {
  it("never promotes a template from publication status alone", () => {
    for (const status of ["active", "dormant", "held"] as const) {
      expect(stageFromPublicationStatus(status)).toBe("template");
    }
  });

  it("exposes no auto-instantiation or upgrade path in the registry data layer", () => {
    const taxonomy = readFileSync("src/modules/holons/taxonomy.ts", "utf8");
    const founding = readFileSync("src/modules/holons/founding.ts", "utf8");
    for (const src of [taxonomy, founding]) {
      expect(src).not.toMatch(/instantiate|promote|upgrade/i);
      // No writes: the taxonomy is inspectable static data only.
      expect(src).not.toMatch(/supabase|insert\(|update\(|upsert\(/i);
    }
  });

  it("holds evidence standing shut while evidence is a typed absence", () => {
    const evidenceBearing = HOLON_TEMPLATES.filter(
      (t) => t.maturityState === "evidence_bearing_entity",
    );
    expect(evidenceBearing).toHaveLength(0);
  });

  it("keeps the registry surface read-only in the UI", () => {
    expect(ROUTE).not.toMatch(/setTemplates|mutate|useMutation/);
    // Template state is derived from search/filter inputs, never persisted.
    expect(ROUTE).toMatch(/const templates = useMemo/);
  });
});
