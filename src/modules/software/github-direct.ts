import { z } from "zod";

/** Only the declared Atlas repository is reachable through the platform credential. */
export const ATLAS_GITHUB_REPOSITORY = "hometradescompany-director/atlas";
export const GitHubProbeSchema = z.object({
  operation: z.enum(["repository", "commit", "tree", "workflows"]),
  ref: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._/-]{0,199}$/).refine((v) => !v.includes("..") && !v.includes("//")),
}).strict();
export type GitHubProbeInput = z.infer<typeof GitHubProbeSchema>;

export interface GitHubDirectReceipt {
  repository: string;
  operation: GitHubProbeInput["operation"];
  ref: string;
  observedAt: string;
  state: "ok" | "not_configured" | "permission_denied" | "unavailable" | "provider_refused" | "invalid_response";
  httpStatus: number | null;
  revision: string | null;
  treeRevision: string | null;
  count: number | null;
  truncated: boolean | null;
  executionEnabled: false;
}

/** Approval cannot enable execution: the Iris v1 contract has no executor. */
export function githubExecutionGate() {
  return { allowed: false, reason: "GitHub writes require a separately authorized executor, verified dry-run and Iris approval." } as const;
}

export function githubProbePath(input: GitHubProbeInput): string {
  const base = `/repos/${ATLAS_GITHUB_REPOSITORY}`;
  const ref = encodeURIComponent(input.ref);
  switch (input.operation) {
    case "repository": return base;
    case "commit": return `${base}/commits/${ref}`;
    case "tree": return `${base}/git/trees/${ref}?recursive=1`;
    case "workflows": return `${base}/actions/runs?per_page=10&branch=${ref}`;
  }
}