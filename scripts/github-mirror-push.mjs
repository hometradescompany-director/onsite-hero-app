#!/usr/bin/env node
// Mirror the exact pinned project tree to a private GitHub repository.
//
// Runs where the source tree actually exists (CI or the build sandbox) — the
// Atlas runtime has no filesystem access to project sources. The script is
// additive only: it creates the private repository when missing and pushes a
// snapshot commit on the mirror branch. It never deletes, renames, merges into
// unrelated content, makes a repository public, or edits project files.
//
// Env:
//   GITHUB_MIRROR_TOKEN   required — PAT with `repo` scope
//   GITHUB_MIRROR_OWNER   required — target owner (user or org login)
//   GITHUB_MIRROR_REPO    optional — defaults to `atlas`
//   GITHUB_MIRROR_BRANCH  optional — defaults to `main`
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const token = process.env.GITHUB_MIRROR_TOKEN;
const owner = process.env.GITHUB_MIRROR_OWNER;
const repo = process.env.GITHUB_MIRROR_REPO || "atlas";
const branch = process.env.GITHUB_MIRROR_BRANCH || "main";

if (!token || !owner) {
  console.error("blocked: GITHUB_MIRROR_TOKEN and GITHUB_MIRROR_OWNER are required. Nothing was changed.");
  process.exit(78);
}

const api = async (path, init = {}) => {
  const res = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  const text = await res.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {}
  return { status: res.status, ok: res.ok, body, text };
};

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const commit = git("rev-parse", "HEAD");
const localTree = git("rev-parse", "HEAD^{tree}");
const files = git("ls-files").split("\n").filter(Boolean);

console.log(`source commit ${commit} tree=${localTree} files=${files.length}`);

// 1. Repository — create private when missing; never touch an existing one's settings.
let repoRes = await api(`/repos/${owner}/${repo}`);
if (repoRes.status === 404) {
  const me = await api("/user");
  const isSelf = me.body?.login?.toLowerCase() === owner.toLowerCase();
  const created = await api(isSelf ? "/user/repos" : `/orgs/${owner}/repos`, {
    method: "POST",
    body: JSON.stringify({
      name: repo,
      private: true,
      auto_init: false,
      description: `Atlas redundancy mirror — pinned source commit ${commit}`,
    }),
  });
  if (!created.ok) {
    console.error(`blocked: could not create ${owner}/${repo} (${created.status}): ${created.text.slice(0, 400)}`);
    process.exit(1);
  }
  console.log(`created private repository ${owner}/${repo}`);
  repoRes = await api(`/repos/${owner}/${repo}`);
} else if (!repoRes.ok) {
  console.error(`blocked: cannot read ${owner}/${repo} (${repoRes.status}): ${repoRes.text.slice(0, 400)}`);
  process.exit(1);
} else if (repoRes.body?.private === false) {
  console.error("blocked: target repository is public. Refusing to mirror into a public repository.");
  process.exit(1);
}

// 2. Existing head — skip when the mirror already carries this exact tree.
const ref = await api(`/repos/${owner}/${repo}/git/ref/heads/${branch}`);
let parent = null;
if (ref.ok) {
  parent = ref.body.object.sha;
  const head = await api(`/repos/${owner}/${repo}/git/commits/${parent}`);
  if (head.ok && head.body?.tree?.sha === localTree) {
    console.log(`up to date: ${owner}/${repo}@${branch} already carries tree ${localTree}`);
    process.exit(0);
  }
}

// 3. Blobs → tree → commit → ref.
const entries = [];
for (const path of files) {
  const content = readFileSync(path).toString("base64");
  const blob = await api(`/repos/${owner}/${repo}/git/blobs`, {
    method: "POST",
    body: JSON.stringify({ content, encoding: "base64" }),
  });
  if (!blob.ok) {
    console.error(`blocked: blob upload failed for ${path} (${blob.status})`);
    process.exit(1);
  }
  entries.push({ path, mode: "100644", type: "blob", sha: blob.body.sha });
}

const CHUNK = 400;
let treeSha = null;
for (let i = 0; i < entries.length; i += CHUNK) {
  const res = await api(`/repos/${owner}/${repo}/git/trees`, {
    method: "POST",
    body: JSON.stringify({ tree: entries.slice(i, i + CHUNK), ...(treeSha ? { base_tree: treeSha } : {}) }),
  });
  if (!res.ok) {
    console.error(`blocked: tree creation failed (${res.status}): ${res.text.slice(0, 400)}`);
    process.exit(1);
  }
  treeSha = res.body.sha;
}

const newCommit = await api(`/repos/${owner}/${repo}/git/commits`, {
  method: "POST",
  body: JSON.stringify({
    message: `Atlas snapshot — source commit ${commit}`,
    tree: treeSha,
    parents: parent ? [parent] : [],
  }),
});
if (!newCommit.ok) {
  console.error(`blocked: commit creation failed (${newCommit.status}): ${newCommit.text.slice(0, 400)}`);
  process.exit(1);
}

const updated = parent
  ? await api(`/repos/${owner}/${repo}/git/refs/heads/${branch}`, {
      method: "PATCH",
      body: JSON.stringify({ sha: newCommit.body.sha, force: false }),
    })
  : await api(`/repos/${owner}/${repo}/git/refs`, {
      method: "POST",
      body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: newCommit.body.sha }),
    });

if (!updated.ok) {
  console.error(`blocked: ref update failed (${updated.status}): ${updated.text.slice(0, 400)}`);
  process.exit(1);
}

console.log(
  `mirrored ${files.length} files to ${owner}/${repo}@${branch}: commit ${newCommit.body.sha}, tree ${treeSha} (local tree ${localTree})`,
);
