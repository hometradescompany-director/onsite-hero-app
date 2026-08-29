// GitHub mirror — server-only gateway access.
//
// Read paths are strictly observational. The only write this module can make
// is creating the configured private repository when it is missing; it never
// deletes, renames, merges into, or force-updates an existing repository, and
// it never makes a repository public.
//
// Note on scope: the Atlas runtime has no access to the project source tree,
// so content upload of the pinned tree is performed by the mirror workflow
// (scripts/github-mirror-push.mjs). This module verifies the result.
import {
  blocker,
  evaluateRedundancy,
  extractRecordedSourceCommit,
  resolveTarget,
  type Blocker,
  type MirrorTarget,
  type RedundancyReport,
  type RemoteHead,
} from "./mirror";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/github";

/** Event name used for the durable last-successful-backup record. */
export const MIRROR_VERIFIED_EVENT = "github.mirror.verified";
export const MIRROR_REPO_CREATED_EVENT = "github.mirror.repository_created";

function authHeaders(connectionKey: string): Record<string, string> {
  return {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${process.env["LOVABLE_API_KEY"]}`,
    "X-Connection-Api-Key": connectionKey,
  };
}

interface Credentials {
  connectionKey: string;
}

export function readCredentials(): { credentials: Credentials | null; blocker: Blocker | null } {
  const connectionKey = process.env["GITHUB_API_KEY"];
  if (!connectionKey) return { credentials: null, blocker: blocker("github-connection-missing") };
  if (!process.env["LOVABLE_API_KEY"]) return { credentials: null, blocker: blocker("gateway-key-missing") };
  return { credentials: { connectionKey }, blocker: null };
}

async function gatewayFetch(
  path: string,
  connectionKey: string,
  init?: RequestInit,
): Promise<{ status: number; ok: boolean; body: any; text: string }> {
  const res = await fetch(`${GATEWAY_URL}/${path}`, {
    ...init,
    headers: { ...authHeaders(connectionKey), ...(init?.headers ?? {}) },
  });
  const text = await res.text();
  let body: any = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  return { status: res.status, ok: res.ok, body, text };
}

async function readLastSuccessfulBackupAt(db: any): Promise<string | null> {
  try {
    const { data } = await db
      .from("system_events")
      .select("occurred_at")
      .eq("name", MIRROR_VERIFIED_EVENT)
      .order("occurred_at", { ascending: false })
      .limit(1);
    return (data?.[0]?.occurred_at as string | undefined) ?? null;
  } catch {
    return null;
  }
}

export interface ObserveOptions {
  db?: any;
  target?: MirrorTarget;
}

/** Read-only redundancy observation. Creates nothing, changes nothing. */
export async function observeMirror(options: ObserveOptions = {}): Promise<RedundancyReport> {
  const observedAt = new Date().toISOString();
  const target = options.target ?? resolveTarget(process.env as Record<string, string | undefined>);
  const lastSuccessfulBackupAt = options.db ? await readLastSuccessfulBackupAt(options.db) : null;

  const { credentials, blocker: credBlocker } = readCredentials();
  if (!credentials) {
    return evaluateRedundancy({
      observedAt,
      target,
      repositoryExists: false,
      repositoryPrivate: null,
      head: null,
      lastSuccessfulBackupAt,
      blockers: [credBlocker as Blocker],
    });
  }

  const repo = await gatewayFetch(`repos/${target.owner}/${target.repo}`, credentials.connectionKey);
  if (!repo.ok) {
    const code = repo.status === 404 ? "repository-missing" : repo.status === 401 || repo.status === 403 ? "unauthorised" : "provider-error";
    return evaluateRedundancy({
      observedAt,
      target,
      repositoryExists: false,
      repositoryPrivate: null,
      head: null,
      lastSuccessfulBackupAt,
      blockers: [blocker(code)],
    });
  }

  const branch = await gatewayFetch(
    `repos/${target.owner}/${target.repo}/branches/${encodeURIComponent(target.branch)}`,
    credentials.connectionKey,
  );
  if (!branch.ok) {
    return evaluateRedundancy({
      observedAt,
      target,
      repositoryExists: true,
      repositoryPrivate: Boolean(repo.body?.private),
      head: null,
      lastSuccessfulBackupAt,
      blockers: [blocker(branch.status === 404 ? "branch-missing" : "provider-error")],
    });
  }

  const commit = branch.body?.commit ?? {};
  const head: RemoteHead = {
    commitSha: commit.sha ?? "unknown",
    treeSha: commit.commit?.tree?.sha ?? null,
    committedAt: commit.commit?.committer?.date ?? commit.commit?.author?.date ?? null,
    recordedSourceCommit: extractRecordedSourceCommit(commit.commit?.message),
  };

  return evaluateRedundancy({
    observedAt,
    target,
    repositoryExists: true,
    repositoryPrivate: Boolean(repo.body?.private),
    head,
    lastSuccessfulBackupAt,
    blockers: [],
  });
}

export interface SyncOutcome {
  report: RedundancyReport;
  /** True when this run created the private repository. */
  repositoryCreated: boolean;
  /** Plain-language outcome of the run. */
  statement: string;
  /** True when a verified backup was recorded to the Atlas event spine. */
  recorded: boolean;
}

/**
 * One-click sync: create the private repository when missing, then verify the
 * mirror against the pinned commit and record the result. Never mutates the
 * Atlas project tree and never publishes.
 */
export async function runMirrorSync(options: { db?: any; actorUserId?: string | null } = {}): Promise<SyncOutcome> {
  const target = resolveTarget(process.env as Record<string, string | undefined>);
  let repositoryCreated = false;

  let report = await observeMirror({ db: options.db, target });

  if (report.blockers.some((b) => b.code === "repository-missing")) {
    const { credentials } = readCredentials();
    if (credentials) {
      const created = await gatewayFetch("user/repos", credentials.connectionKey, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: target.repo,
          private: true,
          auto_init: false,
          description: `Atlas redundancy mirror — pinned source commit ${report.pinned.commit}`,
        }),
      });
      if (created.ok) {
        repositoryCreated = true;
        await emit(options.db, MIRROR_REPO_CREATED_EVENT, options.actorUserId, {
          owner: target.owner,
          repo: target.repo,
          private: true,
        });
        report = await observeMirror({ db: options.db, target });
      } else {
        report = {
          ...report,
          statement: `Repository creation was refused by GitHub (${created.status}): ${created.text.slice(0, 300)}`,
        };
      }
    }
  }

  let recorded = false;
  if (report.state === "verified") {
    recorded = await emit(options.db, MIRROR_VERIFIED_EVENT, options.actorUserId, {
      owner: target.owner,
      repo: target.repo,
      branch: target.branch,
      pinned_commit: report.pinned.commit,
      pinned_tree: report.pinned.tree,
      mirror_commit: report.head?.commitSha ?? null,
    });
    report = { ...report, lastSuccessfulBackupAt: report.observedAt };
  }

  return {
    report,
    repositoryCreated,
    recorded,
    statement:
      report.state === "verified"
        ? "Mirror verified against the pinned commit; no repository content was rewritten."
        : report.statement,
  };
}

async function emit(
  db: any,
  name: string,
  actorUserId: string | null | undefined,
  payload: Record<string, unknown>,
): Promise<boolean> {
  if (!db) return false;
  try {
    const { adminEmitEvents } = await import("@/modules/steward/lib/admin-emit");
    const inserted = await adminEmitEvents(
      { name, pillar: "steward", cellKind: "github_mirror", payload: payload as any },
      { actorUserId: actorUserId ?? null },
    );
    return inserted > 0;
  } catch {
    return false;
  }
}
