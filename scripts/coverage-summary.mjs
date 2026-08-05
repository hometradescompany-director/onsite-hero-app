// Prints a markdown coverage table for the CI job summary.
// Usage: node scripts/coverage-summary.mjs [coverageDir] [title]
import { readFileSync } from "node:fs";

const dir = process.argv[2] ?? "coverage";
const title = process.argv[3] ?? "Steward Research coverage";

const total = JSON.parse(
  readFileSync(new URL(`../${dir}/coverage-summary.json`, import.meta.url), "utf8"),
).total;

const rows = ["lines", "statements", "functions", "branches"]
  .map((k) => `| ${k} | ${total[k].pct}% | ${total[k].covered}/${total[k].total} |`)
  .join("\n");

console.log(`### ${title}\n\n| Metric | Covered | Ratio |\n| --- | --- | --- |\n${rows}`);
