/**
 * Deterministic repository inventory for the Atlas subsystem map.
 *
 * Walks the real source tree and emits `src/atlas/generated/module-inventory.ts`:
 * every first-level architectural unit that exists on disk, plus the import
 * edges actually present in the source.
 *
 * It is a GENERATOR, not a truth store. It observes the repository; it never
 * classifies, promotes, grants authority or mutates architecture. Output is
 * deterministic (sorted, no timestamps) so a test can regenerate and compare.
 *
 *   bun scripts/architecture/generate-module-inventory.mts
 *   bun scripts/architecture/generate-module-inventory.mts --check
 */
import { readdirSync, readFileSync, statSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, normalize } from "node:path";

const OUT = "src/atlas/generated/module-inventory.ts";

/** Top-level roots that participate in the architecture map. */
const EXTRA_ROOTS = ["src/atlas", "src/contracts", "src/library", "src/witness", "src/cropzero", "src/shared"];

export interface InventoryNode {
  path: string;
  /** Number of source files observed under the node. */
  fileCount: number;
}

export interface InventoryEdge {
  from: string;
  to: string;
  /** How many distinct source files carry this import. */
  occurrences: number;
}

function walk(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "__snapshots__") continue;
      walk(p, acc);
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      acc.push(p);
    }
  }
  return acc;
}

function nodes(): InventoryNode[] {
  const list: InventoryNode[] = [];
  for (const d of readdirSync("src/modules", { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    list.push({ path: `src/modules/${d.name}`, fileCount: walk(`src/modules/${d.name}`).length });
  }
  for (const root of EXTRA_ROOTS) {
    if (!existsSync(root) || !statSync(root).isDirectory()) continue;
    list.push({ path: root, fileCount: walk(root).length });
  }
  return list.sort((a, b) => a.path.localeCompare(b.path));
}

/** Resolve an import specifier to an inventory node path, or null. */
function resolveNode(spec: string, known: Set<string>): string | null {
  if (!spec.startsWith("@/")) return null;
  const rest = spec.slice(2);
  const parts = rest.split("/");
  const candidate = parts[0] === "modules" && parts[1] ? `src/modules/${parts[1]}` : `src/${parts[0]}`;
  return known.has(candidate) ? candidate : null;
}

function edges(all: InventoryNode[]): InventoryEdge[] {
  const known = new Set(all.map((n) => n.path));
  const counter = new Map<string, number>();
  for (const node of all) {
    for (const file of walk(node.path)) {
      const src = readFileSync(file, "utf8");
      const seen = new Set<string>();
      for (const m of src.matchAll(/from\s+["'](@\/[^"']+)["']/g)) {
        const target = resolveNode(m[1]!, known);
        if (!target || target === node.path) continue;
        seen.add(target);
      }
      for (const target of seen) {
        const key = `${node.path}\u0000${target}`;
        counter.set(key, (counter.get(key) ?? 0) + 1);
      }
    }
  }
  return [...counter.entries()]
    .map(([key, occurrences]) => {
      const [from, to] = key.split("\u0000") as [string, string];
      return { from, to, occurrences };
    })
    .sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to));
}

export interface InventorySurface {
  path: string;
  /** Param-free page address chosen for descent, or null when none was observed. */
  surface: string | null;
  /** How many page route files reach this node through imports. */
  screens: number;
}

const ROUTES = "src/routes";

/** Page address for a flat route file, or null for non-pages. */
function routeUrl(file: string): string | null {
  const name = file.slice(ROUTES.length + 1);
  if (name.includes("/") || name.includes("[") || !name.endsWith(".tsx")) return null;
  if (name.startsWith("__") || name.includes(".test.")) return null;
  const segs = name.replace(/\.tsx$/, "").split(".").filter((s) => !s.startsWith("_"));
  if (segs[segs.length - 1] === "index") segs.pop();
  return `/${segs.join("/")}`;
}

function resolveFile(from: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith("@/")) base = `src/${spec.slice(2)}`;
  else if (spec.startsWith(".")) base = normalize(join(dirname(from), spec));
  else return null;
  for (const c of [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`]) {
    if (existsSync(c) && statSync(c).isFile()) return c;
  }
  return null;
}

function nodeOf(file: string, known: readonly string[]): string | null {
  return known.find((k) => file === k || file.startsWith(`${k}/`)) ?? null;
}

/**
 * Which inventory nodes each page route reaches. The walk follows imports
 * through shared glue (components, lib, hooks) and stops at the first node it
 * enters, so one module importing another never counts as a screen for both.
 */
function surfaces(all: InventoryNode[]): InventorySurface[] {
  // Longest path first so `src/modules/x` wins over a broader root.
  const known = all.map((n) => n.path).sort((a, b) => b.length - a.length);
  const routeFiles = walk(ROUTES).filter((f) => !f.startsWith(`${ROUTES}/api/`)).sort();
  const names = new Set(routeFiles.map((f) => f.slice(ROUTES.length + 1).replace(/\.tsx?$/, "")));
  const reached = new Map<string, { url: string; direct: boolean; breadth: number }[]>();
  const screens = new Map<string, number>();

  for (const file of routeFiles) {
    const url = routeUrl(file);
    if (url === null || url === "/") continue;
    const stem = file.slice(ROUTES.length + 1).replace(/\.tsx$/, "");
    // A layout frames other pages; it is not itself a destination.
    if ([...names].some((n) => n.startsWith(`${stem}.`))) continue;

    const hit = new Map<string, boolean>();
    const seen = new Set<string>();
    const stack: { f: string; depth: number }[] = [{ f: file, depth: 0 }];
    while (stack.length > 0) {
      const { f, depth } = stack.pop()!;
      if (seen.has(f)) continue;
      seen.add(f);
      const src = readFileSync(f, "utf8");
      for (const m of src.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)) {
        const target = resolveFile(f, m[1]!);
        if (!target) continue;
        const node = nodeOf(target, known);
        if (node) hit.set(node, (hit.get(node) ?? false) || depth === 0);
        else if (!target.startsWith(`${ROUTES}/`)) stack.push({ f: target, depth: depth + 1 });
      }
    }
    for (const [node, direct] of hit) {
      screens.set(node, (screens.get(node) ?? 0) + 1);
      if (url.includes("$")) continue;
      const list = reached.get(node) ?? [];
      list.push({ url, direct, breadth: hit.size });
      reached.set(node, list);
    }
  }

  return all.map((n) => {
    const leaf = n.path.split("/").pop()!;
    const rank = (c: { url: string; direct: boolean; breadth: number }) => {
      const last = c.url.split("/").pop()!;
      const named = last === leaf ? 0 : last.includes(leaf) || leaf.includes(last) ? 1 : 2;
      return [named, c.direct ? 0 : 1, c.breadth, c.url.length] as const;
    };
    const best = [...(reached.get(n.path) ?? [])].sort((a, b) => {
      const ra = rank(a);
      const rb = rank(b);
      for (let i = 0; i < ra.length; i += 1) if (ra[i] !== rb[i]) return ra[i]! - rb[i]!;
      return a.url.localeCompare(b.url);
    })[0];
    return { path: n.path, surface: best?.url ?? null, screens: screens.get(n.path) ?? 0 };
  });
}

export function buildInventorySource(): string {
  const n = nodes();
  const e = edges(n);
  const sf = surfaces(n);
  const body = [
    "// GENERATED FILE — do not edit by hand.",
    "//",
    "// Produced by `bun scripts/architecture/generate-module-inventory.mts` from the",
    "// real source tree: every first-level architectural unit that exists on disk and",
    "// every `@/`-aliased import edge between those units, plus which page routes",
    "// reach each unit through imports. Deterministic and",
    "// timestamp-free so regeneration can be compared in a test.",
    "//",
    "// Provenance: directly observed from the repository working tree at generation",
    "// time. It is an inspection projection. It classifies nothing, owns no canonical",
    "// architectural truth and grants no authority.",
    "",
    'import type { InventoryEdge, InventoryNode, InventorySurface } from "../inventory-types";',
    "",
    "export const GENERATOR = \"scripts/architecture/generate-module-inventory.mts\";",
    "",
    "export const INVENTORY_NODES: readonly InventoryNode[] = [",
    ...n.map((x) => `  { path: ${JSON.stringify(x.path)}, fileCount: ${x.fileCount} },`),
    "] as const;",
    "",
    "export const INVENTORY_EDGES: readonly InventoryEdge[] = [",
    ...e.map(
      (x) =>
        `  { from: ${JSON.stringify(x.from)}, to: ${JSON.stringify(x.to)}, occurrences: ${x.occurrences} },`,
    ),
    "] as const;",
    "",
    "export const INVENTORY_SURFACES: readonly InventorySurface[] = [",
    ...sf.map(
      (x) =>
        `  { path: ${JSON.stringify(x.path)}, surface: ${JSON.stringify(x.surface)}, screens: ${x.screens} },`,
    ),
    "] as const;",
    "",
  ].join("\n");
  return body;
}

const isCheck = process.argv.includes("--check");
const next = buildInventorySource();
if (isCheck) {
  const current = existsSync(OUT) ? readFileSync(OUT, "utf8") : "";
  if (current !== next) {
    console.error(`DRIFT: ${OUT} is stale. Run: bun scripts/architecture/generate-module-inventory.mts`);
    process.exit(1);
  }
  console.log(`OK: ${OUT} matches the repository.`);
} else {
  writeFileSync(OUT, next);
  console.log(`Wrote ${OUT}`);
}
