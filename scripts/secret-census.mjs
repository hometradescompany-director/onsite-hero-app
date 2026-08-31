#!/usr/bin/env node
// Atlas secret census — NAMES ONLY.
//
// Walks src/ and scripts/ for environment references and reports variable
// names, reference counts and registry classification. It never reads or
// prints a value: the only file-value interaction is presence detection.

import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

const ROOTS = ["src", "scripts", "e2e"];
const PATTERNS = [
  /process\.env\.([A-Z0-9_]+)/g,
  /process\.env\[["'`]([A-Z0-9_]+)["'`]\]/g,
  /import\.meta\.env\.([A-Z0-9_]+)/g,
];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const s = statSync(p);
    if (s.isDirectory()) {
      if (name === "node_modules" || name === "dist") continue;
      walk(p, out);
    } else if (/\.(ts|tsx|mjs|js|jsx)$/.test(name)) out.push(p);
  }
  return out;
}

const counts = new Map();
for (const root of ROOTS) {
  if (!existsSync(root)) continue;
  for (const file of walk(root)) {
    const text = readFileSync(file, "utf8");
    for (const re of PATTERNS) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(text))) {
        const key = m[1];
        const entry = counts.get(key) ?? { references: 0, files: new Set() };
        entry.references += 1;
        entry.files.add(file);
        counts.set(key, entry);
      }
    }
  }
}

// Presence only. Values are never read into memory as values we print.
const present = new Set();
if (existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#") || !t.includes("=")) continue;
    const [k, v] = [t.slice(0, t.indexOf("=")), t.slice(t.indexOf("=") + 1)];
    if (v.trim().replace(/^["']|["']$/g, "") !== "") present.add(k.trim());
  }
}

const rows = [...counts.entries()]
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([name, e]) => ({
    name,
    references: e.references,
    files: e.files.size,
    presentInEnvFile: present.has(name),
  }));

const report = { generatedAt: new Date().toISOString(), variableCount: rows.length, variables: rows };
console.log(JSON.stringify(report, null, 2));
