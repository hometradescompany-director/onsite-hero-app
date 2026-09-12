// Correction 1 — the subsystem map must be repository-derived, not hand-maintained.
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, existsSync } from "node:fs";

import {
  DERIVATION_PROVENANCE,
  MAP_NO_CLAIMS,
  SUBSYSTEM_MAP,
  UNRESOLVED,
  classCrossings,
  danglingClassifications,
  unresolvedClassifications,
  unresolvedEdges,
  unresolvedSpineLayers,
} from "../subsystem-map";
import { INVENTORY_EDGES, INVENTORY_NODES } from "../generated/module-inventory";
import { CLASS_ORDER } from "../subsystems";
import { HOLON_TEMPLATES } from "@/modules/holons/taxonomy";

const moduleDirs = readdirSync("src/modules", { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => `src/modules/${d.name}`);

describe("repository-derived inventory", () => {
  it("contains every real src/modules/* entry exactly once", () => {
    const mapped = SUBSYSTEM_MAP.map((s) => s.path);
    for (const dir of moduleDirs) {
      expect(mapped.filter((p) => p === dir)).toHaveLength(1);
    }
  });

  it("fails the inventory when a module is missing from the generated file", () => {
    // The generated inventory is the only source of nodes; a module absent from
    // it is absent from the map. This asserts the coupling explicitly.
    const generated = new Set(INVENTORY_NODES.map((n) => n.path));
    const missing = moduleDirs.filter((d) => !generated.has(d));
    expect(missing).toEqual([]);
    // And the map cannot invent a node the inventory does not carry.
    for (const s of SUBSYSTEM_MAP) expect(generated.has(s.path)).toBe(true);
  });

  it("is regenerable and currently in sync with the working tree", () => {
    // The generated file is deterministic: no timestamps, sorted output.
    const src = readFileSync("src/atlas/generated/module-inventory.ts", "utf8");
    expect(src).toContain("GENERATED FILE");
    expect(src).not.toMatch(/\d{4}-\d{2}-\d{2}T/);
    const paths = INVENTORY_NODES.map((n) => n.path);
    expect([...paths].sort()).toEqual(paths);
    for (const p of paths) expect(existsSync(p)).toBe(true);
  });

  it("never silently defaults an unresolved classification", () => {
    for (const s of SUBSYSTEM_MAP) {
      const ok = s.klass === UNRESOLVED || CLASS_ORDER.includes(s.klass);
      expect(ok).toBe(true);
    }
    // Unresolved entries are reported as findings, not folded into a class.
    for (const s of unresolvedClassifications()) expect(s.klass).toBe(UNRESOLVED);
    // Spine layer follows the same rule.
    for (const s of unresolvedSpineLayers()) expect(s.spineLayer).toBe(UNRESOLVED);
  });

  it("resolves every dependency edge to a real module", () => {
    expect(unresolvedEdges()).toEqual([]);
    const known = new Set(INVENTORY_NODES.map((n) => n.path));
    for (const e of INVENTORY_EDGES) {
      expect(known.has(e.from)).toBe(true);
      expect(known.has(e.to)).toBe(true);
      expect(existsSync(e.to)).toBe(true);
    }
  });

  it("carries no dangling classification and names its derivation provenance", () => {
    expect(danglingClassifications()).toEqual([]);
    expect(DERIVATION_PROVENANCE.generator).toBe("scripts/architecture/generate-module-inventory.mts");
    expect(existsSync(DERIVATION_PROVENANCE.generator)).toBe(true);
    expect(DERIVATION_PROVENANCE.standing).toContain("directly observed");
  });

  it("reports class crossings without authorising them", () => {
    for (const c of classCrossings()) {
      expect(c.fromClass).not.toBe(c.toClass);
      expect(c.occurrences).toBeGreaterThan(0);
    }
    expect(MAP_NO_CLAIMS.join(" ")).toContain("not a truth store");
  });
});

describe("the projection owns no canonical truth", () => {
  it("declares itself derived and authority-free", () => {
    const src = readFileSync("src/atlas/subsystem-map.ts", "utf8");
    expect(src).toMatch(/grants no authority/i);
    expect(src).toMatch(/inspection projection/i);
    expect(src).not.toMatch(/supabase|INSERT |UPDATE /i);
  });

  it("keeps the inspection route read-only", () => {
    const route = readFileSync("src/routes/_app.more.architecture.subsystems.tsx", "utf8");
    expect(route).toMatch(/read-only/i);
    // No mutation surfaces of any kind.
    expect(route).not.toMatch(/useMutation|createServerFn|useServerFn|<form|onSubmit|supabase/i);
  });
});

describe("perspective and identity locks survive the derived map", () => {
  it("keeps A1-A1 present and provisional", () => {
    const doctrine = readFileSync("mem/doctrine/a1-a1-perspective-lock.md", "utf8");
    expect(doctrine).toMatch(/provisional/i);
    expect(doctrine).toMatch(/UNRESOLVED/);
    const mapSrc = readFileSync("src/atlas/subsystem-map.ts", "utf8");
    expect(mapSrc).not.toMatch(/A1-?A1/i);
  });

  it("keeps the 187 professional identities as templates, not agents", () => {
    expect(HOLON_TEMPLATES).toHaveLength(187);
    for (const t of HOLON_TEMPLATES) {
      expect(Object.keys(t)).not.toContain("authority");
      expect(Object.keys(t)).not.toContain("runtime");
    }
  });
});
