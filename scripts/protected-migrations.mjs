#!/usr/bin/env node
/**
 * Protected-migration rollback guard.
 *
 * Some migrations close a privilege-escalation hole. Reverting or editing them
 * reintroduces the vulnerability, so a rollback of any unrelated feature work
 * must never take them with it. This guard fails CI if a protected migration
 * is deleted or modified.
 *
 * To intentionally supersede one: add a NEW migration, then update the hash
 * here in the same commit with a note explaining why.
 */
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";

const PROTECTED = [
  {
    path: "supabase/migrations/20260828200434_ea297544-4069-40d6-86f0-a2193a56ca32.sql",
    sha256: "bb000057f1eee58b3ced7cb6ec98192cfa76618370ecfca01c4edfa7488a759b",
    why: "Restricts customer quote decisions to accept/decline on their own open quote; pins all other columns.",
  },
  {
    path: "supabase/migrations/20260828200504_b2457bf4-7189-450e-9769-64c545317002.sql",
    sha256: "601831bae89df61482f3ce5f2b5a5002c22de3e2dc82930227bc1fcdea2d84cc",
    why: "Server-sets decision timestamps and revokes direct execute; prevents client-forged acceptance provenance.",
  },
];

let failed = 0;
for (const entry of PROTECTED) {
  if (!existsSync(entry.path)) {
    console.error(`MISSING protected migration: ${entry.path}\n  why protected: ${entry.why}`);
    failed += 1;
    continue;
  }
  const actual = createHash("sha256").update(readFileSync(entry.path)).digest("hex");
  if (actual !== entry.sha256) {
    console.error(`MODIFIED protected migration: ${entry.path}\n  expected ${entry.sha256}\n  actual   ${actual}\n  why protected: ${entry.why}`);
    failed += 1;
    continue;
  }
  console.log(`ok  ${entry.path}`);
}

if (failed > 0) {
  console.error(`\n${failed} protected migration check(s) failed. Reverting these reintroduces quote-acceptance privilege escalation.`);
  process.exit(1);
}
console.log(`\n${PROTECTED.length}/${PROTECTED.length} protected migrations intact.`);
