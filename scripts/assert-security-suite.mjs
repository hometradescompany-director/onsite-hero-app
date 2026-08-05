#!/usr/bin/env node
/**
 * CI gate for the security regression suites.
 *
 * Vitest already fails the job when an assertion fails. This script closes the
 * quieter failure mode: a suite that self-skips (missing env, missing session,
 * missing portal tokens) still exits 0, so a regression could slide through as
 * "green" while nothing was actually checked.
 *
 * It parses the JUnit report and enforces:
 *   - zero failures / errors;
 *   - at least MIN_SECURITY_TESTS tests actually executed (not skipped).
 *
 * Usage: node scripts/assert-security-suite.mjs [junit-path]
 */
import { readFileSync, existsSync } from "node:fs";

const path = process.argv[2] ?? "test-results/junit.xml";
const minExecuted = Number(process.env["MIN_SECURITY_TESTS"] ?? "40");

if (!existsSync(path)) {
  console.error(`::error::JUnit report not found at ${path} — the security suite did not run.`);
  process.exit(1);
}

const xml = readFileSync(path, "utf8");

function sumAttr(attr) {
  let total = 0;
  for (const m of xml.matchAll(new RegExp(`<testsuite\\b[^>]*\\b${attr}="(\\d+)"`, "g"))) {
    total += Number(m[1]);
  }
  return total;
}

const tests = sumAttr("tests");
const failures = sumAttr("failures");
const errors = sumAttr("errors");
const skipped = sumAttr("skipped");
const executed = tests - skipped;

const lines = [
  "## Security regression gate",
  "",
  `| metric | value |`,
  `| --- | --- |`,
  `| executed | ${executed} |`,
  `| skipped | ${skipped} |`,
  `| failures | ${failures} |`,
  `| errors | ${errors} |`,
  `| required minimum executed | ${minExecuted} |`,
];
console.log(lines.join("\n"));

let ok = true;
if (failures > 0 || errors > 0) {
  console.error(`::error::Security regression suite failed (${failures} failures, ${errors} errors).`);
  ok = false;
}
if (executed < minExecuted) {
  console.error(
    `::error::Only ${executed} security tests executed (${skipped} skipped); at least ${minExecuted} must run. ` +
      `Check that the Supabase and portal-token CI secrets are configured.`,
  );
  ok = false;
}

process.exit(ok ? 0 : 1);
