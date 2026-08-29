// GitHub mirror — pure, browser-safe logic.
//
// Atlas owns the pinned source-of-truth facts (commit, tree, file count).
// GitHub is redundancy, never a truth store: this module only compares what
// GitHub reports against the pinned manifest and names blockers explicitly.
// Absence of authority is typed, never inferred as "no backup exists".
import pinned from "./pinned.json";

export interface PinnedSnapshot {
  commit: string;
  tree: string;
  fileCount: number;
  generatedAt: string;
}

export const PINNED_SNAPSHOT: PinnedSnapshot = pinned as PinnedSnapshot;

export interface MirrorTarget {
  owner: string;
  repo: string;
  branch: string;
  /** True when the target came from configuration rather than the default. */
  configured: boolean;
}

export const DEFAULT_TARGET = {
  owner: "hometradescompany-director",
  repo: "atlas",
  branch: "main",
} as const;

export function resolveTarget(env: Record<string, string | undefined>): MirrorTarget {
  const owner = env["GITHUB_MIRROR_OWNER"]?.trim();
  const repo = env["GITHUB_MIRROR_REPO"]?.trim();
  const branch = env["GITHUB_MIRROR_BRANCH"]?.trim();
  return {
    owner: owner || DEFAULT_TARGET.owner,
    repo: repo || DEFAULT_TARGET.repo,
    branch: branch || DEFAULT_TARGET.branch,
    configured: Boolean(owner && repo),
  };
}

export type BlockerCode =
  | "github-connection-missing"
  | "gateway-key-missing"
  | "unauthorised"
  | "repository-missing"
  | "branch-missing"
  | "provider-error";

export interface Blocker {
  code: BlockerCode;
  /** Plain-language statement of what is blocked and why. */
  statement: string;
}

export const BLOCKER_STATEMENTS: Record<BlockerCode, string> = {
  "github-connection-missing":
    "No GitHub connection is linked to this project, so redundancy cannot be observed. This is an absence of interface, not proof that no backup exists.",
  "gateway-key-missing":
    "The connector gateway key is unavailable in this runtime, so no GitHub request can be authenticated.",
  unauthorised:
    "GitHub refused the request with an authentication or permission error. The provider response is preserved verbatim.",
  "repository-missing":
    "The configured mirror repository is not visible to this identity. It may not exist, or this token may not be authorised for its owner.",
  "branch-missing":
    "The repository is visible but the configured branch was not found, so no backup head can be read.",
  "provider-error":
    "GitHub returned an unexpected error. No retry against the GitHub API was attempted and no repository was changed.",
};

export function blocker(code: BlockerCode): Blocker {
  return { code, statement: BLOCKER_STATEMENTS[code] };
}

export type RedundancyState =
  | "verified" // remote tree matches the pinned tree exactly
  | "diverged" // remote head exists but its tree differs from the pinned tree
  | "unknown"; // authority or repository absent — typed absence, not failure

export interface RemoteHead {
  commitSha: string;
  treeSha: string | null;
  committedAt: string | null;
  /** Source commit recorded in the mirror commit message, when present. */
  recordedSourceCommit: string | null;
}

export interface RedundancyReport {
  state: RedundancyState;
  statement: string;
  observedAt: string;
  target: MirrorTarget;
  pinned: PinnedSnapshot;
  repositoryExists: boolean;
  repositoryPrivate: boolean | null;
  head: RemoteHead | null;
  /** Last successful backup, from the Atlas event spine (not from GitHub). */
  lastSuccessfulBackupAt: string | null;
  blockers: Blocker[];
}

const SOURCE_COMMIT_RE = /source commit ([0-9a-f]{7,40})/i;

export function extractRecordedSourceCommit(message: string | null | undefined): string | null {
  if (!message) return null;
  const match = SOURCE_COMMIT_RE.exec(message);
  return match ? (match[1] as string) : null;
}

export function evaluateRedundancy(input: {
  observedAt: string;
  target: MirrorTarget;
  repositoryExists: boolean;
  repositoryPrivate: boolean | null;
  head: RemoteHead | null;
  lastSuccessfulBackupAt: string | null;
  blockers: Blocker[];
  pinnedSnapshot?: PinnedSnapshot;
}): RedundancyReport {
  const snapshot = input.pinnedSnapshot ?? PINNED_SNAPSHOT;
  const base = {
    observedAt: input.observedAt,
    target: input.target,
    pinned: snapshot,
    repositoryExists: input.repositoryExists,
    repositoryPrivate: input.repositoryPrivate,
    head: input.head,
    lastSuccessfulBackupAt: input.lastSuccessfulBackupAt,
    blockers: input.blockers,
  };

  if (input.blockers.length > 0 || !input.repositoryExists || !input.head) {
    return {
      ...base,
      state: "unknown",
      statement:
        input.blockers[0]?.statement ??
        "No mirror head could be read, so redundancy against the pinned commit is unknown.",
    };
  }

  if (input.head.treeSha && input.head.treeSha === snapshot.tree) {
    return {
      ...base,
      state: "verified",
      statement: `The mirror head carries tree ${snapshot.tree}, identical to the pinned tree of commit ${snapshot.commit} (${snapshot.fileCount} tracked files).`,
    };
  }

  return {
    ...base,
    state: "diverged",
    statement: `The mirror head tree ${input.head.treeSha ?? "unknown"} does not match the pinned tree ${snapshot.tree}. The mirror is behind or ahead of the pinned commit; nothing was changed.`,
  };
}

/** Whether a sync run should attempt repository creation. */
export function shouldCreateRepository(report: {
  repositoryExists: boolean;
  blockers: Blocker[];
}): boolean {
  if (report.repositoryExists) return false;
  return report.blockers.every((b) => b.code === "repository-missing");
}
