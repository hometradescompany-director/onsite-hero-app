import { z } from "zod";
import { ATLAS_GITHUB_REPOSITORY } from "./github-direct";
import type { ApprovalRecord } from "@/contracts/iris-approval/v1";

/**
 * GitHub write v1: open one pull request from one new branch in the Atlas
 * repository. Pure planning and gating; no I/O. Never pushes to the base
 * branch, merges, deletes, force-pushes or touches settings.
 */
export const PR_BRANCH_PREFIX = "atlas/";
export const PR_BASE_BRANCH = "main";
const path = z.string().min(1).max(200)
  .regex(/^[A-Za-z0-9._-][A-Za-z0-9._/-]*$/)
  .refine((p) => !p.split("/").some((s) => s === "" || s === "." || s === "..") && !p.startsWith(".git/") && !p.startsWith(".github/"));

export const PullRequestPlanInputSchema = z.object({
  branch: z.string().regex(/^atlas\/[a-z0-9][a-z0-9._-]{0,60}$/),
  title: z.string().trim().min(1).max(120),
  body: z.string().max(4000),
  files: z.array(z.object({ path, content: z.string().max(200_000) }).strict()).min(1).max(20)
    .refine((f) => new Set(f.map((x) => x.path)).size === f.length, "Duplicate file paths."),
}).strict();
export type PullRequestPlanInput = z.infer<typeof PullRequestPlanInputSchema>;

export interface PullRequestPlan extends PullRequestPlanInput {
  repository: typeof ATLAS_GITHUB_REPOSITORY;
  base: typeof PR_BASE_BRANCH;
  baseRevision: string;
  digest: string;
}

async function sha256(text: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** The digest binds repository, base revision, branch, title, body and every file byte. */
export async function buildPullRequestPlan(input: unknown, baseRevision: string): Promise<PullRequestPlan> {
  const parsed = PullRequestPlanInputSchema.parse(input);
  if (!/^[0-9a-f]{40}$/.test(baseRevision)) throw new Error("Base revision must be an observed commit.");
  const files = [...parsed.files].sort((a, b) => a.path.localeCompare(b.path));
  const canonical = JSON.stringify({ repository: ATLAS_GITHUB_REPOSITORY, base: PR_BASE_BRANCH, baseRevision, branch: parsed.branch, title: parsed.title, body: parsed.body, files });
  return { ...parsed, files, repository: ATLAS_GITHUB_REPOSITORY, base: PR_BASE_BRANCH, baseRevision, digest: await sha256(canonical) };
}

export const PR_APPROVAL_SCOPE = "github.pull_request.open";

/** Only an approved, unexpired, non-self Iris record bound to this exact plan digest permits the write. */
export function pullRequestGate(plan: PullRequestPlan, approval: ApprovalRecord | null, requesterId: string, now: Date):
  { allowed: true } | { allowed: false; reason: string } {
  if (!approval) return { allowed: false, reason: "Approval required." };
  if (approval.status !== "approved") return { allowed: false, reason: `Approval is ${approval.status}.` };
  if (approval.scope !== PR_APPROVAL_SCOPE) return { allowed: false, reason: "Approval is for a different action." };
  if (approval.evidenceRef !== `plan:${plan.digest}`) return { allowed: false, reason: "Approval does not match this exact preview." };
  if (approval.requestedBy !== requesterId) return { allowed: false, reason: "Approval belongs to another request." };
  if (!approval.decidedBy || approval.decidedBy === requesterId) return { allowed: false, reason: "Requesters cannot approve their own write." };
  if (now.getTime() >= Date.parse(approval.expiresAt)) return { allowed: false, reason: "Approval has expired." };
  return { allowed: true };
}
