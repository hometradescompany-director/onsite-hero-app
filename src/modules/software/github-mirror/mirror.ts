// GitHub redundancy — pure, browser-safe logic.
//
// Atlas owns the custody facts (commit, tree, file count). GitHub is a copy,
// never a truth store: this module only compares what GitHub reports against
// the immutable custody snapshot and names blockers explicitly. Absence of
// authority is typed, never inferred as "no backup exists".
//
// There is no default target. A write-capable operation without an explicit
// owner and repository is a blocker, not a fallback to somebody's account.
import { CUSTODY_SNAPSHOT, type CustodySnapshot } from "./custody";

export { CUSTODY_SNAPSHOT };
export type { CustodySnapshot };

export interface MirrorTarget {
  owner: string;
  repo: string;
  branch: string;
}

export type BlockerCode =
  | "target-unconfigured"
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
  "target-unconfigured":
    "No mirror owner and repository are configured. Atlas will not guess a destination, so no GitHub request is made and no repository is created.",
  "github-connection-missing":
    "No GitHub connection is linked to this project, so redundancy cannot be observed. This is an absence of interface, not proof that no backup exists.",
  "gateway-key-missing":
    "The connector gateway key is unavailable in this runtime, so no GitHub request can be authenticated.",
  unauthorised:
    "GitHub refused the request with an authentication or permission error. The provider response is preserved verbatim.",
  "repository-missing":
    "The configured mirror repository is not visible to this identity. Verification is read-only and will not create it.",
  "branch-missing":
    "The repository is visible but the configured branch was not found, so no backup head can be read.",
  "provider-error":
    "GitHub returned an unexpected error. No retry against the GitHub API was attempted and no repository was changed.",
};

export function blocker(code: BlockerCode): Blocker {
  return { code, statement: BLOCKER_STATEMENTS[code] };
}

/**
 * Resolve an explicitly configured target. Returns null when owner or repo is
 * absent — there is deliberately no default owner or repository.
 */
export function resolveTarget(env: Record<string, string | undefined>): MirrorTarget | null {
  const owner = env["GITHUB_MIRROR_OWNER"]?.trim();
  const repo = env["GITHUB_MIRROR_REPO"]?.trim();
  const branch = env["GITHUB_MIRROR_BRANCH"]?.trim();
  if (!owner || !repo) return null;
  return { owner, repo, branch: branch || "main" };
}

/** A write-capable operation may only proceed with a fully explicit target. */
export function canAttemptWrite(target: MirrorTarget | null): boolean {
  return Boolean(target && target.owner && target.repo && target.branch);
}

export type RedundancyState =
  | "verified" // remote tree matches the custody tree exactly
  | "diverged" // remote head exists but its tree differs from the custody tree
  | "unknown"; // authority, target or repository absent — typed absence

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
  /** Null when nothing is configured. */
  target: MirrorTarget | null;
  custody: CustodySnapshot;
  repositoryExists: boolean;
  repositoryPrivate: boolean | null;
  head: RemoteHead | null;
  /** Last successful verification, from the Atlas event spine (not GitHub). */
  lastSuccessfulBackupAt: string | null;
  blockers: Blocker[];
  /** Read-only GitHub operations attempted during this observation. */
  apiAttempts: ApiAttempt[];
  /**
   * True/false only when a remote tree was actually observed; null when the
   * comparison could not be made at all (typed absence, not a mismatch).
   */
  treeMatch: boolean | null;
  /** This subsystem never creates or updates GitHub state. */
  readonly readOnly: true;
}

/**
 * Provenance of one read-only GitHub call. Deliberately metadata only: a
 * method, a logical category and a status. No URL query, no headers, no body.
 */
export interface ApiAttempt {
  method: "GET";
  category: "repository" | "branch";
  status: number | null;
  ok: boolean;
}

export function apiAttempt(
  category: ApiAttempt["category"],
  status: number | null,
  ok: boolean,
): ApiAttempt {
  return { method: "GET", category, status, ok };
}

const SOURCE_COMMIT_RE = /source commit ([0-9a-f]{7,40})/i;

export function extractRecordedSourceCommit(message: string | null | undefined): string | null {
  if (!message) return null;
  const match = SOURCE_COMMIT_RE.exec(message);
  return match ? (match[1] as string) : null;
}

export function evaluateRedundancy(input: {
  observedAt: string;
  target: MirrorTarget | null;
  repositoryExists: boolean;
  repositoryPrivate: boolean | null;
  head: RemoteHead | null;
  lastSuccessfulBackupAt: string | null;
  blockers: Blocker[];
  custodySnapshot?: CustodySnapshot;
  apiAttempts?: ApiAttempt[];
}): RedundancyReport {
  const custody = input.custodySnapshot ?? CUSTODY_SNAPSHOT;
  const base = {
    observedAt: input.observedAt,
    target: input.target,
    custody,
    repositoryExists: input.repositoryExists,
    repositoryPrivate: input.repositoryPrivate,
    head: input.head,
    lastSuccessfulBackupAt: input.lastSuccessfulBackupAt,
    blockers: input.blockers,
    apiAttempts: input.apiAttempts ?? [],
    readOnly: true as const,
  };

  if (input.blockers.length > 0 || !input.target || !input.repositoryExists || !input.head) {
    return {
      ...base,
      treeMatch: null,
      state: "unknown",
      statement:
        input.blockers[0]?.statement ??
        "No mirror head could be read, so redundancy against the custody commit is unknown.",
    };
  }

  if (input.head.treeSha && input.head.treeSha === custody.tree) {
    return {
      ...base,
      treeMatch: true,
      state: "verified",
      statement: `The mirror head carries tree ${custody.tree}, identical to the custody tree of commit ${custody.commit} (${custody.fileCount} tracked files).`,
    };
  }

  if (!input.head.treeSha) {
    // An unread tree is an unknown tree. Calling it divergence would report a
    // mismatch that was never observed.
    return {
      ...base,
      treeMatch: null,
      state: "unknown",
      statement: `The mirror head ${input.head.commitSha} exposed no tree sha, so redundancy against custody tree ${custody.tree} could not be compared. Unknown is not divergence.`,
    };
  }

  return {
    ...base,
    treeMatch: false,
    state: "diverged",
    statement: `The mirror head tree ${input.head.treeSha} does not match the custody tree ${custody.tree}. Nothing was changed.`,
  };
}

/** Event name for every observation, whatever its outcome. */
export const MIRROR_OBSERVED_EVENT = "github.mirror.observed";

/**
 * Keys that must never appear in an observational payload. The guard is applied
 * to the built payload itself, so it cannot be bypassed by a future caller
 * adding a field.
 */
const FORBIDDEN_PAYLOAD_KEYS = [
  "token", "secret", "authorization", "auth", "apikey", "api_key",
  "key", "credential", "password", "bearer", "cookie", "header", "headers",
];

export function containsSecretMaterial(value: unknown, path: string[] = []): string | null {
  if (Array.isArray(value)) {
    for (const [i, item] of value.entries()) {
      const hit = containsSecretMaterial(item, [...path, String(i)]);
      if (hit) return hit;
    }
    return null;
  }
  if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      const lower = k.toLowerCase();
      if (FORBIDDEN_PAYLOAD_KEYS.some((f) => lower.includes(f))) return [...path, k].join(".");
      const hit = containsSecretMaterial(v, [...path, k]);
      if (hit) return hit;
    }
  }
  return null;
}

/**
 * The observational record for one verification attempt — successful, diverged
 * or blocked alike. Only safe metadata: no provider bodies, no headers, no
 * credentials. Atlas remains the source of truth for these records; they live
 * on the existing event spine, not in a parallel log store.
 */
export interface MirrorObservationPayload {
  observed_at: string;
  outcome: RedundancyState;
  blocker_codes: BlockerCode[];
  statement: string;
  target_owner: string | null;
  target_repo: string | null;
  target_branch: string | null;
  custody_commit: string;
  custody_tree: string;
  custody_file_count: number;
  observed_commit: string | null;
  observed_tree: string | null;
  tree_match: boolean | null;
  repository_visible: boolean;
  repository_private: boolean | null;
  api_attempts: ApiAttempt[];
  read_only: true;
}

export function buildObservationPayload(report: RedundancyReport): MirrorObservationPayload {
  const payload: MirrorObservationPayload = {
    observed_at: report.observedAt,
    outcome: report.state,
    blocker_codes: report.blockers.map((b) => b.code),
    statement: report.statement,
    target_owner: report.target?.owner ?? null,
    target_repo: report.target?.repo ?? null,
    target_branch: report.target?.branch ?? null,
    custody_commit: report.custody.commit,
    custody_tree: report.custody.tree,
    custody_file_count: report.custody.fileCount,
    observed_commit: report.head?.commitSha ?? null,
    observed_tree: report.head?.treeSha ?? null,
    tree_match: report.treeMatch,
    repository_visible: report.repositoryExists,
    repository_private: report.repositoryPrivate,
    api_attempts: report.apiAttempts,
    read_only: true,
  };
  const leak = containsSecretMaterial(payload);
  if (leak) throw new Error(`refusing to record observation: forbidden field "${leak}"`);
  return payload;
}
