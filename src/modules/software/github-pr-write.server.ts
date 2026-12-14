import { ATLAS_GITHUB_REPOSITORY } from "./github-direct";
import { PullRequestPlanInputSchema, buildPullRequestPlan, pullRequestGate, type PullRequestPlan } from "./github-pr-write";
import type { ApprovalRecord } from "@/contracts/iris-approval/v1";

export interface PullRequestDeps {
  authorize: () => Promise<void>;
  readToken: () => Promise<Uint8Array | null>;
  fetch: typeof fetch;
  /** Server-side lookup of the Iris record; never client input. */
  loadApproval: () => Promise<ApprovalRecord | null>;
  /** Atomic, durable one-time use of the stored approval for this exact digest (consume_github_pr_approval). */
  consumeApproval: (digest: string) => Promise<{ ok: true } | { ok: false; reason: string }>;
  audit: (event: Record<string, unknown>) => Promise<void>;
  now: () => Date;
}

export type PullRequestReceipt =
  | { state: "preview"; plan: PullRequestPlan; writes: 0 }
  | { state: "refused"; reason: string; writes: 0 }
  | { state: "opened"; number: number; url: string; branch: string; writes: number; auditRecorded: boolean }
  | { state: "failed"; step: string; httpStatus: number | null; writes: number; auditRecorded: boolean };

const encodePath = (p: string) => p.split("/").map(encodeURIComponent).join("/");
const API = `https://api.github.com/repos/${ATLAS_GITHUB_REPOSITORY}`;

async function token(deps: PullRequestDeps) {
  const b = await deps.readToken();
  const t = b ? new TextDecoder().decode(b).trim() : "";
  if (!t) throw new Error("GitHub credential not configured.");
  return t;
}

function call(deps: PullRequestDeps, t: string, method: "GET" | "POST" | "PUT", path: string, body?: unknown) {
  return deps.fetch(`${API}${path}`, {
    method, redirect: "error", signal: AbortSignal.timeout(15_000),
    headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${t}`, "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "Atlas-GitHub-PR", ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

async function readBase(deps: PullRequestDeps, t: string): Promise<string> {
  const r = await call(deps, t, "GET", "/git/ref/heads/main");
  if (!r.ok) throw new Error("Base branch unavailable.");
  const sha = ((await r.json()) as { object?: { sha?: unknown } })?.object?.sha;
  if (typeof sha !== "string" || !/^[0-9a-f]{40}$/.test(sha)) throw new Error("Base branch unavailable.");
  return sha;
}

/** Zero-write preview: reads only, returns the exact plan and digest to approve. */
export async function previewPullRequest(input: unknown, deps: PullRequestDeps): Promise<PullRequestReceipt> {
  await deps.authorize();
  const parsed = PullRequestPlanInputSchema.parse(input);
  const t = await token(deps);
  const r = await call(deps, t, "GET", `/git/ref/heads/${encodePath(parsed.branch)}`);
  if (r.status !== 404) return { state: "refused", reason: "Branch already exists or could not be checked; v1 only creates new branches.", writes: 0 };
  const plan = await buildPullRequestPlan(input, await readBase(deps, t));
  for (const f of plan.files) {
    const c = await call(deps, t, "GET", `/contents/${encodePath(f.path)}?ref=${plan.baseRevision}`);
    if (c.status !== 404) return { state: "refused", reason: `v1 only adds new files; ${f.path} exists or could not be checked.`, writes: 0 };
  }
  return { state: "preview", plan, writes: 0 };
}

/**
 * Executes only the approved plan. Rebuilds the plan from the current base so any
 * drift changes the digest and is refused. Never retries a write.
 */
export async function openPullRequest(input: unknown, requesterId: string, deps: PullRequestDeps): Promise<PullRequestReceipt> {
  await deps.authorize();
  const t = await token(deps);
  const plan = await buildPullRequestPlan(input, await readBase(deps, t));
  const gate = pullRequestGate(plan, await deps.loadApproval(), requesterId, deps.now());
  if (!gate.allowed) return { state: "refused", reason: gate.reason, writes: 0 };
  // Consumed before the first write and never restored: a failed write needs a fresh review.
  let used: { ok: true } | { ok: false; reason: string };
  try { used = await deps.consumeApproval(plan.digest); } catch { used = { ok: false, reason: "approval_unavailable" }; }
  if (!used.ok) return { state: "refused", reason: `Approval could not be used: ${used.reason}.`, writes: 0 };
  let writes = 0;
  const finish = async (r: PullRequestReceipt & { auditRecorded: boolean }) => {
    try { await deps.audit({ name: "github.pull_request." + r.state, digest: plan.digest, branch: plan.branch, writes, ...(r.state === "failed" ? { step: r.step, httpStatus: r.httpStatus } : { number: (r as { number: number }).number }) }); r.auditRecorded = true; }
    catch { /* The write already committed; never retry it for a lost audit acknowledgement. */ }
    return r;
  };
  const step = async (name: string, method: "POST" | "PUT", path: string, body: unknown) => {
    writes++; // counted as attempted before sending, so an unknown outcome is never reported as zero writes
    const r = await call(deps, t, method, path, body);
    if (!r.ok) throw Object.assign(new Error(name), { step: name, status: r.status });
    return r;
  };
  try {
    await step("create_branch", "POST", "/git/refs", { ref: `refs/heads/${plan.branch}`, sha: plan.baseRevision });
    for (const f of plan.files) {
      await step("write_file", "PUT", `/contents/${encodePath(f.path)}`, {
        message: `${plan.title} (${f.path})`, branch: plan.branch,
        content: Buffer.from(f.content, "utf8").toString("base64"),
      });
    }
    const pr = await step("open_pull_request", "POST", "/pulls", { title: plan.title, body: `${plan.body}\n\nAtlas plan digest: ${plan.digest}`, head: plan.branch, base: plan.base, draft: true });
    const d = (await pr.json()) as { number?: unknown; html_url?: unknown };
    if (typeof d.number !== "number" || typeof d.html_url !== "string") return finish({ state: "failed", step: "read_pull_request", httpStatus: pr.status, writes, auditRecorded: false });
    return finish({ state: "opened", number: d.number, url: d.html_url, branch: plan.branch, writes, auditRecorded: false });
  } catch (e) {
    const x = e as { step?: string; status?: number };
    return finish({ state: "failed", step: x.step ?? "unavailable", httpStatus: x.status ?? null, writes, auditRecorded: false });
  }
}
