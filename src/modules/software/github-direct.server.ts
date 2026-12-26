import { GitHubProbeSchema, ATLAS_GITHUB_REPOSITORY, githubProbePath, type GitHubDirectReceipt, type GitHubProbeInput } from "./github-direct";

export const GITHUB_ATLAS_SECRET_NAME = "atlas-github-api-token";

interface RoleResult { data: unknown; error: unknown }
export interface GitHubOwnerClient {
  rpc(name: "has_role", args: { _user_id: string; _role: "owner" | "admin" }): PromiseLike<RoleResult>;
  rpc(name: "active_organisation_id", args: { _user_id: string }): PromiseLike<RoleResult>;
  rpc(name: "can_steward_provider_credentials", args: { _org_id: string }): PromiseLike<RoleResult>;
}

/** Both platform ownership and active-organisation stewardship are verified by the caller's client. */
export async function requireGitHubOwner(client: GitHubOwnerClient, userId: string): Promise<void> {
  const owner = await client.rpc("has_role", { _user_id: userId, _role: "owner" });
  if (owner.error || typeof owner.data !== "boolean") throw new Error("Forbidden: verified Atlas owner or admin required.");
  if (owner.data !== true) {
    const admin = await client.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (admin.error || admin.data !== true) throw new Error("Forbidden: verified Atlas owner or admin required.");
  }
  const org = await client.rpc("active_organisation_id", { _user_id: userId });
  if (org.error || typeof org.data !== "string" || !/^[0-9a-f-]{36}$/.test(org.data)) throw new Error("Forbidden: active organisation required.");
  const steward = await client.rpc("can_steward_provider_credentials", { _org_id: org.data });
  if (steward.error || steward.data !== true) throw new Error("Forbidden: organisation stewardship required.");
}

export interface GitHubDirectDeps {
  authorize: () => Promise<void>;
  read: () => Promise<Uint8Array | null>;
  fetch: typeof fetch;
}

/** No environment token, connector key, guessed credential or automatic fallback. */
export async function probeGitHubDirect(input: GitHubProbeInput, deps: GitHubDirectDeps): Promise<GitHubDirectReceipt> {
  await deps.authorize();
  const parsed = GitHubProbeSchema.parse(input);
  const receipt: GitHubDirectReceipt = {
    repository: ATLAS_GITHUB_REPOSITORY, operation: parsed.operation, ref: parsed.ref,
    observedAt: new Date().toISOString(), state: "not_configured", httpStatus: null,
    revision: null, treeRevision: null, count: null, truncated: null, executionEnabled: false,
  };
  let bytes: Uint8Array | null;
  try { bytes = await deps.read(); } catch { return { ...receipt, state: "unavailable" }; }
  const token = bytes ? new TextDecoder().decode(bytes).trim() : "";
  if (!token) return receipt;
  try {
    const response = await deps.fetch(`https://api.github.com${githubProbePath(parsed)}`, {
      method: "GET", redirect: "error", signal: AbortSignal.timeout(15_000),
      headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}`, "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "Atlas-GitHub-Inspector" },
    });
    receipt.httpStatus = response.status;
    // Provider bodies may echo credentials or private text: never return or log them.
    if (!response.ok) return { ...receipt, state: response.status === 401 || response.status === 403 ? "permission_denied" : "provider_refused" };
    if (!response.body) return { ...receipt, state: "invalid_response" };
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let text = "";
    let length = 0;
    try {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        length += part.value.byteLength;
        if (length > 1_000_000) { await reader.cancel(); return { ...receipt, state: "invalid_response" }; }
        text += decoder.decode(part.value, { stream: true });
      }
    } finally { reader.releaseLock(); }
    text += decoder.decode();
    const body: unknown = JSON.parse(text);
    if (!body || typeof body !== "object" || Array.isArray(body)) return { ...receipt, state: "invalid_response" };
    const data = body as Record<string, unknown>;
    const sha = (v: unknown) => typeof v === "string" && /^[0-9a-f]{40}$/.test(v) ? v : null;
    if (parsed.operation === "repository") {
      if (data["full_name"] !== ATLAS_GITHUB_REPOSITORY || typeof data["id"] !== "number") return { ...receipt, state: "invalid_response" };
    } else if (parsed.operation === "commit") {
      receipt.revision = sha(data["sha"]);
      const commit = data["commit"] as { tree?: { sha?: unknown } } | undefined;
      receipt.treeRevision = sha(commit?.tree?.sha);
      if (!receipt.revision || !receipt.treeRevision) return { ...receipt, state: "invalid_response" };
    } else if (parsed.operation === "tree") {
      receipt.treeRevision = sha(data["sha"]);
      if (!receipt.treeRevision || !Array.isArray(data["tree"]) || typeof data["truncated"] !== "boolean") return { ...receipt, state: "invalid_response" };
      receipt.count = data["tree"].length;
      receipt.truncated = data["truncated"];
    } else {
      if (!Array.isArray(data["workflow_runs"]) || !Number.isSafeInteger(data["total_count"]) || Number(data["total_count"]) < 0) return { ...receipt, state: "invalid_response" };
      receipt.count = Number(data["total_count"]);
    }
    return { ...receipt, state: "ok" };
  } catch { return { ...receipt, state: "unavailable" }; }
}

export interface GitHubSaveDeps {
  authorize: () => Promise<void>;
  write: (name: string, bytes: Uint8Array) => Promise<void>;
  audit?: () => Promise<number>;
}

/** Setup preview performs no cloud writes. Commit requires an explicit human confirmation of that exact plan. */
export async function saveGitHubDirectToken(input: { token: string; dryRun: boolean; confirmed: boolean }, deps: GitHubSaveDeps) {
  await deps.authorize();
  const token = typeof input.token === "string" ? input.token.trim() : "";
  if (!/^(github_pat_[A-Za-z0-9_]+|ghp_[A-Za-z0-9]+)$/.test(token)) throw new Error("Enter a GitHub-issued personal access token.");
  if (input.dryRun) return { saved: false, dryRun: true, target: GITHUB_ATLAS_SECRET_NAME, executionEnabled: false } as const;
  if (input.confirmed !== true) throw new Error("Preview and explicitly confirm the credential save first.");
  try { await deps.write(GITHUB_ATLAS_SECRET_NAME, new TextEncoder().encode(token)); }
  catch { throw new Error("Secret Manager could not save the token. Check cloud identity and Secret Manager permissions; no fallback was used."); }
  let auditRecorded = false;
  if (deps.audit) {
    try { auditRecorded = (await deps.audit()) === 1; } catch { /* The save already committed. Never retry it for a lost audit acknowledgement. */ }
  }
  return { saved: true, dryRun: false, target: GITHUB_ATLAS_SECRET_NAME, executionEnabled: false, auditRecorded } as const;
}