// Library boundary invariants. These are the loud failure the curated barrel
// exists to produce: if someone widens src/index.ts, this suite breaks.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  APPROVED_MODULES,
  INTERNAL_PATH_PATTERNS,
  LIBRARY_BOUNDARY,
  classificationOf,
  isInternalPath,
} from "@/library/boundary";

const ROOT = join(import.meta.dirname, "..", "..", "..");
const BARREL = readFileSync(join(ROOT, "src", "index.ts"), "utf8");
const SOURCES = readFileSync(join(ROOT, ".lovable", "sources.yaml"), "utf8");

/** Every `from "./x"` specifier in the barrel, normalised to a src-relative path. */
function barrelModules(): string[] {
  const out = new Set<string>();
  for (const m of BARREL.matchAll(/from\s+"\.\/([^"]+)"/g)) out.add(m[1]!);
  return [...out];
}

describe("curated barrel contains only approved modules", () => {
  it("exports nothing that is unclassified", () => {
    for (const mod of barrelModules()) {
      if (mod === "library/boundary") continue; // the boundary describes itself
      expect(classificationOf(mod), `${mod} is not in LIBRARY_BOUNDARY`).not.toBe("unclassified");
    }
  });

  it("exports only modules classified public_workspace_contract", () => {
    for (const mod of barrelModules()) {
      if (mod === "library/boundary") continue;
      expect(classificationOf(mod), mod).toBe("public_workspace_contract");
    }
  });

  it("exports every approved module, so approval and barrel cannot drift apart", () => {
    const present = new Set(barrelModules());
    for (const mod of APPROVED_MODULES) expect(present.has(mod), `${mod} approved but not exported`).toBe(true);
  });
});

describe("internal runtime modules cannot leak into the barrel", () => {
  it("matches no internal path pattern", () => {
    for (const mod of barrelModules()) {
      expect(isInternalPath(mod), `${mod} matches an internal path pattern`).toBe(false);
    }
  });

  it("keeps the named implementation machinery out by name", () => {
    const forbidden = [
      "features/auth",
      "integrations/supabase",
      "modules/permissions",
      "modules/secrets",
      "modules/diamond",
      "modules/homeflow-sync",
      "modules/gateway",
      "witness/storage",
      "modules/holonarchy/rehearsal",
      "modules/holonarchy/migration",
      "modules/steward",
      "modules/cloud",
    ];
    for (const f of forbidden) expect(BARREL).not.toContain(`"./${f}`);
  });

  it("refuses server-only and route modules", () => {
    expect(isInternalPath("lib/ai-gateway.server")).toBe(true);
    expect(isInternalPath("lib/cosmos-audit.functions")).toBe(true);
    expect(isInternalPath("routes/_app.more.diamond")).toBe(true);
  });

  it("keeps every approved module clear of the deny patterns", () => {
    for (const mod of APPROVED_MODULES) expect(isInternalPath(mod), mod).toBe(false);
    expect(INTERNAL_PATH_PATTERNS.length).toBeGreaterThan(10);
  });
});

describe("boundary classification is deliberate", () => {
  it("classifies each module exactly once", () => {
    const ids = LIBRARY_BOUNDARY.map((e) => e.module);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("records deliberate exclusions rather than silent omissions", () => {
    const kinds = new Set(LIBRARY_BOUNDARY.map((e) => e.classification));
    for (const k of ["public_workspace_contract", "internal", "candidate", "unresolved", "deprecated"]) {
      expect(kinds.has(k as never), k).toBe(true);
    }
  });

  it("gives every entry a rationale", () => {
    for (const e of LIBRARY_BOUNDARY) expect(e.rationale.length, e.module).toBeGreaterThan(20);
  });
});

describe(".lovable/sources.yaml agrees with the intended entry point", () => {
  it("points component extraction at the curated barrel", () => {
    expect(SOURCES).toContain("file: src/index.ts");
    expect(SOURCES).not.toContain("file: src/atlas/index.ts");
  });

  it("keeps the internal app barrel classified as deprecated for library purposes", () => {
    expect(classificationOf("atlas/index")).toBe("deprecated");
  });
});
