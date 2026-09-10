// Product/system topology must never silently supersede the perspective model.
//
// Slice 1 of the consolidation pass changes SYSTEM topology (a curated library
// boundary, extraction-readiness classification). This suite is the lock that
// makes that change unable to touch the PERSPECTIVE topology:
// Alice <-> Atlas <-> A1-A1, and the 187 template identities.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { HOLON_TEMPLATES } from "@/modules/holons/taxonomy";

const ROOT = join(import.meta.dirname, "..", "..", "..", "..");
const read = (...p: string[]) => readFileSync(join(ROOT, ...p), "utf8");

describe("A1-A1 survives topology change", () => {
  const doctrine = read("mem", "doctrine", "a1-a1-perspective-lock.md");

  it("remains present and provisional", () => {
    expect(doctrine).toMatch(/provisional/i);
    expect(doctrine).toMatch(/UNRESOLVED/);
  });

  it("is neither merged into Atlas nor promoted to a product", () => {
    expect(doctrine).toMatch(/not a product/i);
    expect(doctrine).toMatch(/entity-interface \/ agent class/i);
  });

  it("states that repository and module topology cannot resolve it", () => {
    expect(doctrine).toMatch(/topology does\s+not supersede/i);
    expect(doctrine).toMatch(/Repository layout, module boundaries/i);
  });

  it("keeps Alice, Atlas and A1-A1 as three named positions, not one identity", () => {
    for (const name of ["Alice", "Atlas", "A1-A1"]) expect(doctrine).toContain(name);
  });
});

describe("the 187 identities remain templates", () => {
  it("carries exactly 187 template identities", () => {
    expect(HOLON_TEMPLATES).toHaveLength(187);
  });

  it("does not promote any of them to an agent or runtime by this pass", () => {
    const source = read("src", "modules", "holons", "taxonomy.ts");
    expect(source).toMatch(/TEMPLATE identities/);
    for (const t of HOLON_TEMPLATES) {
      // A template addresses a competency; it must not carry runtime authority.
      expect(Object.keys(t)).not.toContain("authority");
      expect(Object.keys(t)).not.toContain("runtime");
    }
  });
});

describe("the library boundary is a system-topology artefact only", () => {
  it("says nothing about A1-A1 and grants nothing", () => {
    const boundary = read("src", "library", "boundary.ts");
    expect(boundary).not.toMatch(/A1-?A1/i);
    expect(boundary).toMatch(/grants no runtime[\s/]+authority/i);
  });
});
