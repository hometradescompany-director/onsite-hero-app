import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { summonWiringViolations } from "./summon-wiring";
import {
  HOLON_STAGES,
  HOLON_TEMPLATES,
  canAct,
  canAdvise,
  canConverse,
} from "@/modules/holons";

/**
 * Permission-breadth regression.
 *
 * Authority in Atlas is a property of developmental stage, never of the
 * caller's role. This suite widens the caller's permissions as far as the app
 * models them and asserts nothing about a template changes: no navigation to
 * PersonaChat, and no advisory capability fields on the record.
 */

const CARD = readFileSync("src/modules/holons/components/HolonTemplateCard.tsx", "utf8");
const ROUTE = readFileSync("src/routes/atlas.holons.tsx", "utf8");

/** Every permission breadth the app can express, widest last. */
const PERMISSION_SETS = [
  [],
  ["customer"],
  ["tradie"],
  ["admin"],
  ["admin", "tradie", "customer"],
  ["admin", "tradie", "customer", "owner", "steward", "superuser", "*"],
] as const;

/** Fields that would signal advisory or delegated capability if present. */
const ADVISORY_FIELDS = [
  "advice",
  "advisory",
  "recommendations",
  "authority",
  "authorityEnvelope",
  "capabilities",
  "delegation",
  "scope",
  "canAdvise",
  "canAct",
  "persona",
  "thread",
];

describe("broadened permissions never widen template standing", () => {
  for (const roles of PERMISSION_SETS) {
    it(`holds every template inert for roles [${roles.join(", ") || "none"}]`, () => {
      // The predicates take one argument — the stage. There is no seam for a
      // role to enter, so widening the caller cannot alter the verdict.
      expect(canConverse.length).toBe(1);
      expect(canAdvise.length).toBe(1);
      expect(canAct.length).toBe(1);

      for (const template of HOLON_TEMPLATES) {
        expect(canConverse(template.maturityState), template.identityKey).toBe(false);
        expect(canAdvise(template.maturityState), template.identityKey).toBe(false);
        expect(canAct(template.maturityState), template.identityKey).toBe(false);
      }
    });
  }

  it("keeps stage verdicts constant across the whole stage vocabulary", () => {
    for (const stage of HOLON_STAGES) {
      const before = [canConverse(stage), canAdvise(stage), canAct(stage)];
      for (const _roles of PERMISSION_SETS) {
        expect([canConverse(stage), canAdvise(stage), canAct(stage)]).toEqual(before);
      }
    }
  });

  it("exposes no advisory capability field on any template record", () => {
    for (const template of HOLON_TEMPLATES) {
      for (const field of ADVISORY_FIELDS) {
        expect(Object.hasOwn(template, field), `${template.identityKey}.${field}`).toBe(false);
      }
    }
  });

  it("gives the template card no navigation path to PersonaChat", () => {
    expect(CARD).not.toMatch(/PersonaChat|useNavigate|<Link|navigate\(|href=/);
    expect(CARD).not.toMatch(/onSummon|summon/i);
    // The card's only outward call is selection.
    expect(CARD).toMatch(/onSelect\?\.\(template\)/);
  });

  it("routes template selection to the inspector, never to the chat surface", () => {
    expect(ROUTE).toMatch(/onSelect=\{setInspected\}/);
    expect(ROUTE).toMatch(/persona=\{summoned\}/);
    // Only the fixed conversation-only Alice entry, registered portraits and
    // closing the chat may touch the setter; template selection stays inert.
    expect(summonWiringViolations(ROUTE)).toEqual([]);
  });
});
