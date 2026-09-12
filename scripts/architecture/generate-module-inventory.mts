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
import { join } from "node:path";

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

export function buildInventorySource(): string {
  const n = nodes();
  const e = edges(n);
  const body = [
    "// GENERATED FILE — do not edit by hand.",
    "//",
    "// Produced by `bun scripts/architecture/generate-module-inventory.mts` from the",
    "// real source tree: every first-level architectural unit that exists on disk and",
    "// every `@/`-aliased import edge between those units. Deterministic and",
    "// timestamp-free so regeneration can be compared in a test.",
    "//",
    "// Provenance: directly observed from the repository working tree at generation",
    "// time. It is an inspection projection. It classifies nothing, owns no canonical",
    "// architectural truth and grants no authority.",
    "",
    'import type { InventoryEdge, InventoryNode } from "../inventory-types";',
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
