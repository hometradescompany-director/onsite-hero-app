// Prevent new lint debt without rewriting the inherited repository baseline.
// Usage: bun scripts/lint-new-files.mjs <base-ref>
import { execFileSync } from "node:child_process";

const base = process.argv[2] ?? "origin/main";
const diff = execFileSync("git", ["diff", "--name-only", "--diff-filter=A", `${base}...HEAD`], { encoding: "utf8" });
const files = diff.split("\n").filter((name) => /^(src|scripts)\/.*\.(ts|tsx)$/.test(name));
if (files.length === 0) {
  console.log("No newly added TypeScript source files to lint.");
} else {
  console.log(`Linting ${files.length} newly added TypeScript files.`);
  execFileSync("bun", ["x", "eslint", ...files], { stdio: "inherit" });
}
