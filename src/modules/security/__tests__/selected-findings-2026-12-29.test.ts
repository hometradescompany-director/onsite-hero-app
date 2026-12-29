// Regression tests for two selected findings (2026-12-29):
//  1. The founding Holon registry must not ship in browser code; staff read
//     it from the server after an explicit staff check.
//  2. A customer portal link must never cause a paid Street View request.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { describe, expect, it } from "vitest";
import { requireStaffReader, STAFF_ONLY_REFUSAL } from "@/modules/companions/registry/staff-gate";
import { readStoredHero } from "@/modules/customer-portal/lib/street-view-cache";
import { generateHeroForProperty, type GenerateHeroDeps } from "@/modules/customer-portal/lib/street-view-generate";
import { HOLON_TEMPLATE_BY_KEY } from "@/modules/holons/taxonomy";
import { DEMONSTRATION_RECIPIENT_TEMPLATES } from "@/modules/saint-nick/lib/receipts-audit";

// ---------------------------------------------------------------------------
// 1. Founding registry stays out of browser code
// ---------------------------------------------------------------------------

function resolveImport(spec: string, from: string): string | null {
  let base: string;
  if (spec.startsWith("@/")) base = join("src", spec.slice(2));
  else if (spec.startsWith(".")) base = normalize(join(dirname(from), spec));
  else return null;
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

/** Modules a file loads when it is itself loaded: static, non-type imports and re-exports. */
function loadedModules(file: string): string[] {
  if (!/\.tsx?$/.test(file)) return [];
  const source = readFileSync(file, "utf8");
  const found: string[] = [];
  const statement = /(?:^|\n)\s*(?:import|export)\s+(type\s+)?([^;]*?)\s+from\s+["']([^"']+)["']/g;
  for (const match of source.matchAll(statement)) {
    if (match[1]) continue;
    const names = (match[2] ?? "").trim();
    if (names.startsWith("{")) {
      const parts = names.replace(/[{}]/g, "").split(",").map((p) => p.trim()).filter(Boolean);
      if (parts.length > 0 && parts.every((p) => p.startsWith("type "))) continue;
    }
    const resolved = resolveImport(match[3] ?? "", file);
    if (resolved) found.push(resolved);
  }
  for (const match of source.matchAll(/(?:^|\n)\s*import\s+["']([^"']+)["']/g)) {
    const resolved = resolveImport(match[1] ?? "", file);
    if (resolved) found.push(resolved);
  }
  return found;
}

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "__tests__" ? [] : filesUnder(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

/** Chain of imports from a screen to `target`, or null when no screen loads it. */
function chainFromScreens(target: string): string[] | null {
  const parent = new Map<string, string | null>();
  const stack: Array<[string, string | null]> = [...filesUnder("src/routes"), ...filesUnder("src/components")].map(
    (f) => [f, null],
  );
  while (stack.length > 0) {
    const [file, from] = stack.pop()!;
    if (parent.has(file)) continue;
    parent.set(file, from);
    if (file === target) {
      const chain = [file];
      for (let at = from; at; at = parent.get(at) ?? null) chain.push(at);
      return chain;
    }
    if (file.endsWith(".server.ts")) continue;
    for (const next of loadedModules(file)) stack.push([next, file]);
  }
  return null;
}

describe("founding Holon registry stays on the server", () => {
  it.each([
    "src/modules/holons/taxonomy.ts",
    "src/modules/holons/founding.ts",
    "src/modules/holons/index.ts",
    "src/modules/software/genome.ts",
  ])("no screen loads %s", (target) => {
    expect(existsSync(target)).toBe(true);
    expect(chainFromScreens(target)).toBeNull();
  });

  it("the walk does find a module that screens really load", () => {
    expect(chainFromScreens("src/modules/holons/sectors.ts")).not.toBeNull();
  });

  it("the sector vocabulary file names no identity", () => {
    const sectors = readFileSync("src/modules/holons/sectors.ts", "utf8");
    expect(sectors).not.toMatch(/Plumber|Carpenter|Socrates|SECTOR_ROSTERS|HOLON_TEMPLATES/);
  });

  it.each([
    ["src/modules/holons/templates.functions.ts", "@/modules/holons/taxonomy"],
    ["src/modules/software/genome.functions.ts", "@/modules/software/genome"],
  ])("%s checks staff before loading the registry", (file, registryModule) => {
    const source = readFileSync(file, "utf8");
    expect(source).toMatch(/\.middleware\(\[requireSupabaseAuth\]\)/);
    const gate = source.indexOf("await requireStaffReader(");
    const load = source.indexOf(`await import("${registryModule}")`);
    expect(gate).toBeGreaterThan(-1);
    expect(load).toBeGreaterThan(gate);
    // The registry is never a static import of a file screens load.
    expect(source).not.toMatch(new RegExp(`from "${registryModule}"`));
  });

  it("keeps the pinned demonstration recipients equal to the registry", () => {
    const keys = Object.keys(DEMONSTRATION_RECIPIENT_TEMPLATES);
    expect(keys).toHaveLength(4);
    for (const key of keys) {
      expect(DEMONSTRATION_RECIPIENT_TEMPLATES[key]).toEqual(HOLON_TEMPLATE_BY_KEY[key]);
    }
  });
});

describe("staff check for registry readers", () => {
  const ctx = (userId: unknown, rpc: () => Promise<unknown>) => ({ userId, supabase: { rpc } });

  it("passes only an explicit, error-free true", async () => {
    await expect(requireStaffReader(ctx("u1", async () => ({ data: true, error: null })))).resolves.toBeUndefined();
  });

  it.each([
    ["not staff", "u1", async () => ({ data: false, error: null })],
    ["a check that errored", "u1", async () => ({ data: true, error: { message: "boom" } })],
    ["an unclear answer", "u1", async () => ({ data: "true", error: null })],
    ["an empty answer", "u1", async () => null],
    ["a check that threw", "u1", async () => { throw new Error("network"); }],
  ] as Array<[string, unknown, () => Promise<unknown>]>)("refuses %s", async (_label, userId, rpc) => {
    await expect(requireStaffReader(ctx(userId, rpc))).rejects.toThrow(STAFF_ONLY_REFUSAL);
  });

  it("refuses a caller with no identity without asking the database", async () => {
    let asked = 0;
    const rpc = async () => { asked += 1; return { data: true, error: null }; };
    await expect(requireStaffReader(ctx(undefined, rpc))).rejects.toThrow(STAFF_ONLY_REFUSAL);
    await expect(requireStaffReader(ctx("", rpc))).rejects.toThrow(STAFF_ONLY_REFUSAL);
    expect(asked).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// 2. Portal links never cause a paid Street View request
// ---------------------------------------------------------------------------

const PROPERTY = "11111111-2222-3333-4444-555555555555";
const IMAGE = new Uint8Array(2048).fill(7);

function deps(over: Partial<GenerateHeroDeps> = {}) {
  const calls = { read: 0, write: 0, claim: 0, lookup: 0, paid: 0 };
  const claimed = new Set<string>();
  const base: GenerateHeroDeps = {
    checkStaff: async () => ({ data: true, error: null }),
    loadProperty: async (id) => ({
      data: { id, address_line1: "12 Example Street", suburb: "Brisbane", state: "QLD", postcode: "4000" },
      error: null,
    }),
    read: async () => { calls.read += 1; return null; },
    write: async () => { calls.write += 1; return true; },
    claim: async (path) => {
      calls.claim += 1;
      if (claimed.has(path)) return false;
      claimed.add(path);
      return true;
    },
    lookup: async (_address, _size, claimPaid) => {
      calls.lookup += 1;
      if (!(await claimPaid())) return { available: false, reason: "unavailable" };
      calls.paid += 1;
      return { available: true, bytes: IMAGE, panoId: null };
    },
  };
  return { calls, deps: { ...base, ...over } };
}

describe("customer portal Street View is stored-copy only", () => {
  const portalSource = readFileSync("src/modules/customer-portal/lib/street-view.functions.ts", "utf8");
  const portalHandler = portalSource.slice(
    portalSource.indexOf("export const getPropertyStreetViewHero"),
    portalSource.indexOf("const GenerateInput"),
  );

  it("the portal reader has no route to the mapping service or a storage link", () => {
    expect(portalHandler.length).toBeGreaterThan(200);
    expect(portalHandler).toMatch(/readStoredHero\(/);
    expect(portalHandler).not.toMatch(/fetch\(|lookupStreetView|street-view-gateway|loadCachedHero|generateHeroForProperty/);
    expect(portalHandler).not.toMatch(/createSignedUrl|getPublicUrl|\.upload\(/);
    // The mapping service address appears only in the staff-only gateway file.
    expect(portalSource).not.toMatch(/connector-gateway|maps\/api/);
  });

  it("only the staff action reaches the gateway, behind sign-in", () => {
    const staff = portalSource.slice(portalSource.indexOf("export const generatePropertyStreetViewHero"));
    expect(staff).toMatch(/\.middleware\(\[requireSupabaseAuth\]\)/);
    expect(staff).toMatch(/street-view-gateway\.server/);
  });

  it("answers unavailable on a missing copy, a short file or a storage failure", async () => {
    await expect(readStoredHero("p", async () => null)).resolves.toEqual({ available: false, reason: "unavailable" });
    await expect(readStoredHero("p", async () => new Uint8Array(10))).resolves.toEqual({ available: false, reason: "unavailable" });
    await expect(readStoredHero("p", async () => { throw new Error("storage down"); })).resolves.toEqual({
      available: false,
      reason: "unavailable",
    });
  });

  it("returns the stored copy when there is one", async () => {
    const out = await readStoredHero("p", async () => IMAGE);
    expect(out.available).toBe(true);
  });
});

describe("staff Street View generation", () => {
  it.each([
    ["a caller who is not staff", async () => ({ data: false, error: null })],
    ["a staff check that errored", async () => ({ data: true, error: { message: "x" } })],
    ["a staff check that threw", async () => { throw new Error("x"); }],
    ["an empty staff answer", async () => undefined],
  ] as Array<[string, () => Promise<unknown>]>)("refuses %s before touching storage or the paid lookup", async (_l, checkStaff) => {
    const d = deps({ checkStaff });
    await expect(generateHeroForProperty(PROPERTY, "hero", d.deps)).resolves.toEqual({ status: "refused", reason: "not_staff" });
    expect(d.calls).toEqual({ read: 0, write: 0, claim: 0, lookup: 0, paid: 0 });
  });

  it.each([
    ["a property the caller cannot read", async () => ({ data: null, error: null })],
    ["a property read that errored", async () => ({ data: { id: PROPERTY }, error: { message: "x" } })],
    ["a different property's row", async () => ({ data: { id: "99999999-2222-3333-4444-555555555555", address_line1: "1 Other Road, Sydney" }, error: null })],
    ["a property read that threw", async () => { throw new Error("x"); }],
  ] as Array<[string, () => Promise<unknown>]>)("refuses %s before touching storage or the paid lookup", async (_l, loadProperty) => {
    const d = deps({ loadProperty });
    await expect(generateHeroForProperty(PROPERTY, "hero", d.deps)).resolves.toEqual({
      status: "refused",
      reason: "property_not_found",
    });
    expect(d.calls).toEqual({ read: 0, write: 0, claim: 0, lookup: 0, paid: 0 });
  });

  it("refuses a malformed property id without reading the property", async () => {
    let loaded = 0;
    const d = deps({ loadProperty: async () => { loaded += 1; return { data: null, error: null }; } });
    const out = await generateHeroForProperty("../other-tenant", "hero", d.deps);
    expect(out).toEqual({ status: "refused", reason: "property_not_found" });
    expect(loaded).toBe(0);
  });

  it("stores the photo once, then never pays again for the same address", async () => {
    const d = deps();
    await expect(generateHeroForProperty(PROPERTY, "hero", d.deps)).resolves.toEqual({ status: "stored" });
    expect(d.calls.paid).toBe(1);
    // Storage still empty (e.g. the write was lost): the claim blocks a second paid request.
    await expect(generateHeroForProperty(PROPERTY, "hero", d.deps)).resolves.toMatchObject({ status: "unavailable" });
    expect(d.calls.paid).toBe(1);
  });

  it("uses the stored copy without any lookup", async () => {
    const d = deps({ read: async () => IMAGE });
    await expect(generateHeroForProperty(PROPERTY, "hero", d.deps)).resolves.toEqual({ status: "already_stored" });
    expect(d.calls.lookup).toBe(0);
    expect(d.calls.paid).toBe(0);
  });
});
