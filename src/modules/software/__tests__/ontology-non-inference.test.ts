// Guard tests: no code path may infer ownership or identity derivation from
// provenance or stewardship relations.
//
// These are structural, not illustrative. They read the actual registry, the
// actual transmission engine, and the actual source text so that a future edit
// which quietly reclassifies a relation or opens a transmission channel through
// provenance fails here rather than in production doctrine.

import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  ONTOLOGY_RELATIONS,
  ONTOLOGY_ROLES,
  ONTOLOGY_WITHHELD,
} from "../identity-ontology";
import { RELATIONS } from "../registry";
import { CHANNELS, findTransmissionRoutes } from "../transmission";
import { AUDITED_RELATION_KINDS, auditTimeline } from "../ontology-audit";
import type { RelationKind } from "../types";

const PROVENANCE_KINDS: RelationKind[] = ["founded-by", "parent-provenance"];
const RESPONSIBILITY_KINDS: RelationKind[] = ["stewarded-by"];
const NON_TRANSMITTING_ONTOLOGY: RelationKind[] = [
  ...PROVENANCE_KINDS,
  ...RESPONSIBILITY_KINDS,
  "legal-owner-of-asset",
];

describe("ontology · no ownership inference", () => {
  it("declares no owner-of-identity relation kind anywhere in the register", () => {
    const kinds = new Set(RELATIONS.map((r) => r.kind as string));
    expect([...kinds].some((k) => k.includes("owner-of-identity"))).toBe(false);
  });

  it("never asserts a relation that ONTOLOGY_WITHHELD refuses", () => {
    for (const w of ONTOLOGY_WITHHELD) {
      const asserted = RELATIONS.filter((r) => r.from === w.from && r.to === w.to);
      // Any withheld pair may only ever appear in the *opposite* direction and
      // with a declared, separated kind — never as the refused relationship.
      for (const r of asserted) {
        expect(NON_TRANSMITTING_ONTOLOGY.includes(r.kind) || r.kind === "depends-on").toBe(true);
        expect(r.kind as string).not.toContain("owner-of-identity");
      }
      expect(w.refusedBecause.length).toBeGreaterThan(20);
    }
  });

  it("keeps every withheld pair absent from the four audited relation kinds", () => {
    const audited = auditTimeline();
    for (const w of ONTOLOGY_WITHHELD) {
      const hit = audited.find((e) => e.from === w.from && e.to === w.to);
      expect(hit).toBeUndefined();
    }
  });

  it("holds identity apart from every other role", () => {
    const identity = ONTOLOGY_ROLES.find((r) => r.role === "identity")!;
    expect(identity.relationKind).toBeNull();
    for (const role of ONTOLOGY_ROLES) {
      if (role.role === "identity") continue;
      expect(role.isNot.length).toBeGreaterThan(10);
    }
  });
});

describe("ontology · non-transmitting relations", () => {
  it("opens no transmission channel through provenance, stewardship or asset ownership", () => {
    const channels = CHANNELS;
    for (const c of channels) {
      const backing = RELATIONS.find(
        (r) => r.from === c.fromId && r.to === c.toId && NON_TRANSMITTING_ONTOLOGY.includes(r.kind),
      );
      // A channel may coincide with an ontology pair only if another,
      // transmitting relation independently justifies it.
      if (backing) {
        const alternative = RELATIONS.some(
          (r) =>
            r.from === c.fromId &&
            r.to === c.toId &&
            !NON_TRANSMITTING_ONTOLOGY.includes(r.kind),
        );
        expect(alternative).toBe(true);
      }
    }
  });

  it("derives no influence route along a declared ontology relation", () => {
    for (const r of ONTOLOGY_RELATIONS) {
      const routes = findTransmissionRoutes(r.to, r.from);
      expect(routes.some((route) => route.hops.length === 1)).toBe(false);
    }
  });

  it("covers exactly the four separated kinds in the audit timeline", () => {
    expect([...AUDITED_RELATION_KINDS].sort()).toEqual(
      ["founded-by", "legal-owner-of-asset", "parent-provenance", "stewarded-by"].sort(),
    );
  });
});

// ── Source-level guard ────────────────────────────────────────────────────
//
// Structural tests cannot see a *future* mapping added to a lookup table that
// is not exercised by current data. This scan reads the module source and
// fails if any provenance/stewardship kind is given a transmission channel or
// treated as ownership.

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (name === "__tests__") continue;
      out.push(...sourceFiles(full));
    } else if (name.endsWith(".ts") || name.endsWith(".tsx")) {
      out.push(full);
    }
  }
  return out;
}

describe("ontology · source-level inference guard", () => {
  const files = sourceFiles(join(process.cwd(), "src/modules/software"));

  it("lists all four ontology kinds as NON_TRANSMITTING in transmission.ts", () => {
    const src = readFileSync(join(process.cwd(), "src/modules/software/transmission.ts"), "utf8");
    const block = src.slice(src.indexOf("NON_TRANSMITTING"), src.indexOf("function channelsFromRelations"));
    for (const kind of NON_TRANSMITTING_ONTOLOGY) {
      expect(block).toContain(`"${kind}"`);
    }
  });

  it("gives no ontology kind an entry in the RELATION_CHANNEL map", () => {
    const src = readFileSync(join(process.cwd(), "src/modules/software/transmission.ts"), "utf8");
    const start = src.indexOf("const RELATION_CHANNEL");
    const map = src.slice(start, src.indexOf("};", start));
    for (const kind of NON_TRANSMITTING_ONTOLOGY) {
      expect(map).not.toContain(kind);
    }
  });

  it("never equates a provenance or stewardship kind with ownership of an identity", () => {
    const forbidden = [
      /ownerOfIdentity/,
      /owner-of-identity["'`]\s*[,:]/,
      /kind\s*===\s*["'](founded-by|parent-provenance|stewarded-by)["']\s*\)?\s*&&\s*owner/i,
    ];
    for (const file of files) {
      if (file.endsWith("identity-ontology.ts") || file.endsWith("legacy-contradictions.ts")) continue;
      const src = readFileSync(file, "utf8");
      for (const pattern of forbidden) {
        expect(pattern.test(src), `${file} must not derive ownership from provenance`).toBe(false);
      }
    }
  });
});
