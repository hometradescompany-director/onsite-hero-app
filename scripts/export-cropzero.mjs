#!/usr/bin/env node
/**
 * Export a clean, standalone CropZero evaluation package.
 *
 * Copies ONLY src/cropzero (source, tests, examples, package manifest, docs)
 * into a destination directory. Nothing from the host application is included.
 *
 * Usage: node scripts/export-cropzero.mjs [destination]
 * Default destination: /tmp/cropzero-export/cropzero
 *
 * Node built-ins only. No tarball is created: archiving portably would require
 * an external `tar`/`zip` binary, so this produces a clean directory instead.
 * Archive it yourself if you need one.
 */

import { cp, mkdir, rm, readdir, stat } from "node:fs/promises";
import { join, resolve } from "node:path";

const SOURCE_DIR = "src/cropzero";
export const DEFAULT_DEST = "/tmp/cropzero-export/cropzero";

/** Never copied into the evaluation package. */
const EXCLUDED = new Set(["node_modules", ".git", "dist", ".turbo"]);

export async function exportCropZero(dest = DEFAULT_DEST, root = process.cwd()) {
  const from = resolve(root, SOURCE_DIR);
  const to = resolve(dest);
  await rm(to, { recursive: true, force: true });
  await mkdir(to, { recursive: true });
  await cp(from, to, {
    recursive: true,
    filter: (src) => !src.split(/[\\/]/).some((part) => EXCLUDED.has(part)),
  });
  return { from, to, files: await listFiles(to, to) };
}

async function listFiles(dir, base) {
  const out = [];
  for (const entry of await readdir(dir)) {
    const full = join(dir, entry);
    const info = await stat(full);
    if (info.isDirectory()) out.push(...(await listFiles(full, base)));
    else out.push(full.slice(base.length + 1));
  }
  return out.sort();
}

const invokedDirectly = process.argv[1] && resolve(process.argv[1]).endsWith("export-cropzero.mjs");
if (invokedDirectly) {
  const dest = process.argv[2] ?? DEFAULT_DEST;
  const result = await exportCropZero(dest);
  console.log(`CropZero exported to ${result.to} (${result.files.length} files, directory not tarball).`);
}
