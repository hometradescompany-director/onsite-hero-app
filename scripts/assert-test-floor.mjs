#!/usr/bin/env node
// Assert a JUnit report contains at least N tests and zero failures/errors.
//
// Why a floor: the cheapest way to make an equivalence-class failure "pass" is
// to delete the class. A plain green run cannot tell the difference between
// "all classes hold" and "the failing class was removed". Lowering the floor is
// allowed, but it has to be an explicit edit visible in review.
//
// Usage: node scripts/assert-test-floor.mjs <junit.xml> <minTests> [label]

import { readFileSync, existsSync } from "node:fs";

const [, , file, minRaw, label = "test floor"] = process.argv;

if (!file || !minRaw) {
  console.error("usage: assert-test-floor.mjs <junit.xml> <minTests> [label]");
  process.exit(2);
}

const min = Number(minRaw);
if (!Number.isFinite(min) || min < 0) {
  console.error(`invalid minimum: ${minRaw}`);
  process.exit(2);
}

if (!existsSync(file)) {
  console.error(`${label}: JUnit report not found at ${file} — did the suite run?`);
  process.exit(1);
}

const xml = readFileSync(file, "utf8");

/** Sum an attribute across every <testsuite> element. */
function sumAttr(name) {
  let total = 0;
  const re = new RegExp(`<testsuite\\b[^>]*\\b${name}="(\\d+)"`, "g");
  let m;
  while ((m = re.exec(xml)) !== null) total += Number(m[1]);
  return total;
}

/** Per-file counts, for a legible summary. */
function suiteBreakdown() {
  const out = [];
  const re = /<testsuite\b[^>]*\bname="([^"]+)"[^>]*\btests="(\d+)"/g;
  let m;
  while ((m = re.exec(xml)) !== null) out.push({ name: m[1], tests: Number(m[2]) });
  return out;
}

const tests = sumAttr("tests");
const failures = sumAttr("failures");
const errors = sumAttr("errors");
const skipped = sumAttr("skipped");
const executed = tests - skipped;
const breakdown = suiteBreakdown();

const lines = [
  `### ${label}`,
  "",
  "| Suite | Tests |",
  "| --- | ---: |",
  ...breakdown.map((s) => `| \`${s.name}\` | ${s.tests} |`),
  `| **Total** | **${tests}** |`,
  "",
  `Floor: ${min} · executed: ${executed} · skipped: ${skipped} · failures: ${failures} · errors: ${errors}`,
  "",
];

const problems = [];
if (failures > 0 || errors > 0) {
  problems.push(`${failures} failure(s) and ${errors} error(s) recorded`);
}
if (executed < min) {
  problems.push(
    `only ${executed} test(s) executed, below the pinned floor of ${min} — ` +
      `an equivalence class was removed or skipped. If the removal is intentional, ` +
      `lower the floor in the same change so it is visible in review.`,
  );
}

lines.push(problems.length === 0 ? `Result: **pass**` : `Result: **fail** — ${problems.join("; ")}`);

const summary = lines.join("\n");
console.log(summary);

if (process.env.GITHUB_STEP_SUMMARY) {
  const { appendFileSync } = await import("node:fs");
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
}

if (problems.length > 0) {
  console.error(`\n${label} FAILED: ${problems.join("; ")}`);
  process.exit(1);
}
