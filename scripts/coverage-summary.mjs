// Prints a markdown coverage table for the CI job summary.
import { readFileSync } from "node:fs";

const total = JSON.parse(
  readFileSync(new URL("../coverage/coverage-summary.json", import.meta.url), "utf8"),
).total;

const rows = ["lines", "statements", "functions", "branches"]
  .map((k) => `| ${k} | ${total[k].pct}% | ${total[k].covered}/${total[k].total} |`)
  .join("\n");

console.log(`### Steward Research coverage\n\n| Metric | Covered | Ratio |\n| --- | --- | --- |\n${rows}`);
