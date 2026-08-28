#!/usr/bin/env node
// Pre-merge check: a docs-only Eyes provenance edit must stay docs-only.
//
// If src/modules/eyes/DOCTRINE.md is edited in the same change as runtime, UI or
// schema files, the change is flagged. Intentional pairings are declared by
// putting the marker below in the PR title/body or a commit message.
//
// Usage: node scripts/eyes-doctrine-coupling.mjs <baseRef> [headRef]

import { execSync } from "node:child_process";

const MARKER = "doctrine+runtime:";
const DOCTRINE = "src/modules/eyes/DOCTRINE.md";

/** Paths that are documentation/provenance surface, never runtime behaviour. */
const DOCS_ALLOWED = [
  /^mem\//,
  /^docs\//,
  /^\.lovable\//,
  /\.md$/,
  /^src\/modules\/eyes\/provenance\//,
  /^src\/modules\/eyes\/__tests__\//,
  /^scripts\/eyes-doctrine-coupling\.mjs$/,
  /^\.github\/workflows\/eyes-doctrine-gate\.yml$/,
];

/** Surfaces that mean behaviour may have moved under cover of a docs edit. */
const RUNTIME_SURFACES = [
  { label: "runtime/UI", test: (p) => /^src\/.*\.(ts|tsx|js|jsx|css)$/.test(p) },
  { label: "schema", test: (p) => /^supabase\//.test(p) },
  { label: "build/config", test: (p) => /^(package\.json|vite\.config\.ts|wrangler\.jsonc)$/.test(p) },
];

const base = process.argv[2];
const head = process.argv[3] ?? "HEAD";
if (!base) {
  console.error("usage: node scripts/eyes-doctrine-coupling.mjs <baseRef> [headRef]");
  process.exit(2);
}

const changed = execSync(`git diff --name-only ${base}...${head}`, { encoding: "utf8" })
  .split("\n")
  .map((l) => l.trim())
  .filter(Boolean);

if (!changed.includes(DOCTRINE)) {
  console.log(`ok — ${DOCTRINE} untouched.`);
  process.exit(0);
}

const context = [
  process.env.PR_TITLE ?? "",
  process.env.PR_BODY ?? "",
  safe(() => execSync(`git log --format=%B ${base}...${head}`, { encoding: "utf8" })),
].join("\n");

const declared = context.toLowerCase().includes(MARKER);

const offenders = [];
for (const path of changed) {
  if (path === DOCTRINE) continue;
  if (DOCS_ALLOWED.some((r) => r.test(path))) continue;
  const surface = RUNTIME_SURFACES.find((s) => s.test(path));
  if (surface) offenders.push(`${surface.label}: ${path}`);
}

if (offenders.length === 0) {
  console.log(`ok — ${DOCTRINE} edited as a documentation-only change.`);
  process.exit(0);
}

const report = offenders.map((o) => `  - ${o}`).join("\n");
if (declared) {
  console.log(
    `flagged (declared) — ${DOCTRINE} changed alongside:\n${report}\n\n` +
      `Declared via "${MARKER}" — reviewer must confirm the doctrine text still matches behaviour.`,
  );
  process.exit(0);
}

console.error(
  `BLOCKED — ${DOCTRINE} changed alongside runtime/UI/schema edits:\n${report}\n\n` +
    `Provenance edits are documentation-only by discipline. Either split the change,\n` +
    `or declare the pairing by adding "${MARKER} <reason>" to the PR title/body or a commit message.`,
);
process.exit(1);

function safe(fn) {
  try {
    return fn();
  } catch {
    return "";
  }
}
