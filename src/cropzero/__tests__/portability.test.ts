/**
 * Extraction guard: CropZero must remain independently publishable.
 * If this test fails, CropZero has grown a dependency on Atlas.
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cropZero } from "../sdk";
import { canonicalJson } from "../protocol/hash";

const ROOT = join(process.cwd(), "src/cropzero");

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    return statSync(full).isDirectory() ? walk(full) : full.endsWith(".ts") || full.endsWith(".tsx") ? [full] : [];
  });
}

const FILES = walk(ROOT);
const SOURCE_FILES = FILES.filter((f) => !f.includes("__tests__"));

describe("CropZero portability", () => {
  it("contains source files", () => {
    expect(SOURCE_FILES.length).toBeGreaterThan(15);
  });

  it("never imports Atlas, app, or framework modules", () => {
    const offenders: string[] = [];
    for (const file of SOURCE_FILES) {
      const text = readFileSync(file, "utf8");
      for (const match of text.matchAll(/from\s+["']([^"']+)["']/g)) {
        const spec = match[1]!;
        if (spec.startsWith(".")) continue;
        if (spec === "node:fs" || spec === "node:path") continue;
        offenders.push(`${file.replace(ROOT, "cropzero")} -> ${spec}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("never references Atlas concepts in executable code", () => {
    // Prose comments may name Atlas to state the boundary; code may not depend on it.
    const banned = ["@/", "atlas", "supabase", "tanstack", "lovable", "holonarchy", "registry"];
    const offenders: string[] = [];
    for (const file of SOURCE_FILES) {
      const code = readFileSync(file, "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/\/\/.*$/gm, "")
        .toLowerCase();
      for (const term of banned) if (code.includes(term)) offenders.push(`${file.replace(ROOT, "cropzero")}: ${term}`);
    }
    expect(offenders).toEqual([]);
  });

  it("keeps core and protocol free of DOM and network access", () => {
    const pure = SOURCE_FILES.filter((f) => f.includes("/core/") || f.includes("/protocol/"));
    expect(pure.length).toBeGreaterThan(5);
    for (const file of pure) {
      const text = readFileSync(file, "utf8");
      for (const term of ["document.", "window.", "fetch(", "XMLHttpRequest", "localStorage", "createElement"]) {
        expect(text.includes(term)).toBe(false);
      }
    }
  });

  it("exposes a self-describing capability surface for discovery", () => {
    const caps = cropZero.capabilities();
    expect(caps.deterministicPlanning).toBe(true);
    expect(caps.requiresNetwork).toBe(false);
    expect(caps.strategies).toContain("SAFE_CROP");
    expect(caps.protocolVersion).toBe(cropZero.protocolVersion);
  });

  it("emits manifests that are pure JSON with no embedded pixels", () => {
    const caps = cropZero.capabilities();
    expect(canonicalJson(caps)).not.toContain("data:image");
    expect(JSON.parse(canonicalJson(caps))).toBeTruthy();
  });
});
