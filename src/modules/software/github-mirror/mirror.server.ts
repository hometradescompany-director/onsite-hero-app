// GitHub redundancy — server-only gateway access.
//
// Strictly observational. This module issues GET requests only: it never
// creates, deletes, renames, merges into, force-updates, or publishes a
// repository. Repository creation is a separate authority that does not exist
// in this corrective pass; a 404 is reported as a typed blocker.
import {
  CUSTODY_SNAPSHOT,
  MIRROR_OBSERVED_EVENT,
  apiAttempt,
  blocker,
  buildObservationPayload,
  evaluateRedundancy,
  extractRecordedSourceCommit,
  resolveTarget,
  type ApiAttempt,
  type Blocker,
  type MirrorTarget,
  type RedundancyReport,
  type RemoteHead,
} from "./mirror";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/github";

/** Event name used for the durable last-successful-verification record. */
export const MIRROR_VERIFIED_EVENT = "github.mirror.verified";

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

/** GET-only gateway read. No other method is reachable from this module. */
async function gatewayGet(
  path: string,
  connectionKey: string,
): Promise<{ status: number; ok: boolean; body: any; text: string }> {
  const res = await fetch(`${GATEWAY_URL}/${path}`, { method: "GET", headers: authHeaders(connectionKey) });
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
  target?: MirrorTarget | null;
}

/** Read-only redundancy observation. Creates nothing, changes nothing. */
export async function observeMirror(options: ObserveOptions = {}): Promise<RedundancyReport> {
  const observedAt = new Date().toISOString();
  const target =
    options.target !== undefined
      ? options.target
      : resolveTarget(process.env as Record<string, string | undefined>);
  const lastSuccessfulBackupAt = options.db ? await readLastSuccessfulBackupAt(options.db) : null;
  const apiAttempts: ApiAttempt[] = [];

  const unknown = (blockers: Blocker[], extra?: Partial<Parameters<typeof evaluateRedundancy>[0]>) =>
    evaluateRedundancy({
      observedAt,
      target,
      repositoryExists: false,
      repositoryPrivate: null,
      head: null,
      lastSuccessfulBackupAt,
      blockers,
      apiAttempts,
      ...extra,
    });

  if (!target) return unknown([blocker("target-unconfigured")]);

  const { credentials, blocker: credBlocker } = readCredentials();
  if (!credentials) return unknown([credBlocker as Blocker]);

  const repo = await gatewayGet(`repos/${target.owner}/${target.repo}`, credentials.connectionKey);
  apiAttempts.push(apiAttempt("repository", repo.status, repo.ok));
  if (!repo.ok) {
    const code =
      repo.status === 404
        ? "repository-missing"
        : repo.status === 401 || repo.status === 403
          ? "unauthorised"
          : "provider-error";
    return unknown([blocker(code)]);
  }

  const branch = await gatewayGet(
    `repos/${target.owner}/${target.repo}/branches/${encodeURIComponent(target.branch)}`,
    credentials.connectionKey,
  );
  apiAttempts.push(apiAttempt("branch", branch.status, branch.ok));
  if (!branch.ok) {
    return evaluateRedundancy({
      observedAt,
      target,
      repositoryExists: true,
      repositoryPrivate: Boolean(repo.body?.private),
      head: null,
      lastSuccessfulBackupAt,
      blockers: [blocker(branch.status === 404 ? "branch-missing" : "provider-error")],
      apiAttempts,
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
    apiAttempts,
  });
}

export interface VerificationOutcome {
  report: RedundancyReport;
  /** Plain-language outcome of the run. */
  statement: string;
  /** True when a verified observation was recorded to the Atlas event spine. */
  recorded: boolean;
  /** True when the observational record was appended, whatever the outcome. */
  observationRecorded: boolean;
  /** Always false: this pass has no repository-creation authority. */
  readonly repositoryCreated: false;
}

/**
 * Verification pass: read GitHub, compare against the immutable custody
 * snapshot, and record an observational result in Atlas. It performs no GitHub
 * mutation of any kind and never creates a repository.
 */
export async function verifyRedundancy(
  options: { db?: any; actorUserId?: string | null } = {},
): Promise<VerificationOutcome> {
  const report = await observeMirror({ db: options.db });

  // Every attempt is observed — blocked and diverged outcomes are as auditable
  // as successful ones. The payload builder refuses credential material.
  const observationRecorded = await emit(
    options.db,
    MIRROR_OBSERVED_EVENT,
    options.actorUserId,
    buildObservationPayload(report) as unknown as Record<string, unknown>,
  );

  let recorded = false;
  let finalReport = report;
  if (report.state === "verified" && report.target) {
    recorded = await emit(options.db, MIRROR_VERIFIED_EVENT, options.actorUserId, {
      owner: report.target.owner,
      repo: report.target.repo,
      branch: report.target.branch,
      custody_commit: CUSTODY_SNAPSHOT.commit,
      custody_tree: CUSTODY_SNAPSHOT.tree,
      mirror_commit: report.head?.commitSha ?? null,
    });
    // A failed write may not advance the durable record. The timestamp moves
    // only when the event was actually persisted.
    if (recorded) finalReport = { ...report, lastSuccessfulBackupAt: report.observedAt };
  }

  return {
    report: finalReport,
    recorded,
    observationRecorded,
    repositoryCreated: false,
    statement:
      finalReport.state === "verified"
        ? "Redundancy verified against the immutable custody commit. No GitHub state was created or modified."
        : finalReport.statement,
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
