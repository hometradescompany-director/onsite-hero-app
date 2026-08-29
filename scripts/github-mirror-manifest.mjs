#!/usr/bin/env node
// Regenerate the pinned mirror manifest from the current git checkout.
//
// The Atlas runtime (Cloudflare Worker) has no access to the project source
// tree, so the pinned commit/tree facts are captured here at build time and
// read as data by the redundancy checker. This script never edits project
// source; it only rewrites the generated manifest.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();

const commit = git("rev-parse", "HEAD");
const tree = git("rev-parse", "HEAD^{tree}");
const fileCount = git("ls-files").split("\n").filter(Boolean).length;

const out = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../src/modules/software/github-mirror/pinned.json",
);

writeFileSync(
  out,
  `${JSON.stringify({ commit, tree, fileCount, generatedAt: new Date().toISOString() }, null, 2)}\n`,
);

console.log(`pinned manifest written: ${commit} tree=${tree} files=${fileCount}`);
