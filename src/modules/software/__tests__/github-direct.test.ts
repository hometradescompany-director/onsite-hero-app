import { describe, expect, it, vi } from "vitest";
import { GitHubProbeSchema, githubExecutionGate, githubProbePath } from "../github-direct";
import { probeGitHubDirect, requireGitHubOwner, saveGitHubDirectToken, GITHUB_ATLAS_SECRET_NAME } from "../github-direct.server";

const input = { operation: "commit", ref: "main" } as const;
const syntheticToken = "github_pat_SYNTHETIC_TEST_ONLY";
const encoded = () => new TextEncoder().encode(syntheticToken);
const sha = "a".repeat(40);
const deps = () => ({ authorize: vi.fn(async () => {}), read: vi.fn(async () => encoded()), fetch: vi.fn<typeof fetch>(async () => Response.json({ sha, commit: { tree: { sha } } })) });

describe("bounded direct GitHub observations", () => {
  it("refuses authentication before secret access or provider work", async () => {
    const d = deps(); d.authorize.mockRejectedValue(new Error("Forbidden"));
    await expect(probeGitHubDirect(input, d)).rejects.toThrow("Forbidden");
    expect(d.read).not.toHaveBeenCalled(); expect(d.fetch).not.toHaveBeenCalled();
  });
  it("never falls back when the dedicated credential is absent", async () => {
    const d = { ...deps(), read: vi.fn(async () => null) };
    expect((await probeGitHubDirect(input, d)).state).toBe("not_configured"); expect(d.fetch).not.toHaveBeenCalled();
  });
  it("uses only canonical repository GETs and returns a metadata receipt", async () => {
    const d = deps(); const r = await probeGitHubDirect(input, d);
    expect(d.fetch.mock.calls[0]?.[0]).toBe("https://api.github.com/repos/hometradescompany-director/atlas/commits/main");
    expect(d.fetch.mock.calls[0]?.[1]).toMatchObject({ method: "GET", redirect: "error" });
    expect(r).toMatchObject({ state: "ok", revision: sha, treeRevision: sha, executionEnabled: false });
    expect(JSON.stringify(r)).not.toContain(syntheticToken);
  });
  it.each(["../other", "main?token=x", "https://evil.test", "main#x", "main\n"]) ("rejects unsafe ref %s", (ref) => {
    expect(GitHubProbeSchema.safeParse({ ...input, ref }).success).toBe(false);
  });
  it("rejects caller-supplied repositories and mutation operations", () => {
    expect(GitHubProbeSchema.safeParse({ ...input, repository: "other/repo" }).success).toBe(false);
    expect(GitHubProbeSchema.safeParse({ operation: "dispatch", ref: "main" }).success).toBe(false);
    expect(githubExecutionGate().allowed).toBe(false);
    expect(githubProbePath({ operation: "commit", ref: "feature/x" })).toContain("feature%2Fx");
  });
  it.each([401, 403, 404, 429, 500])("drops untrusted error bodies and does not retry HTTP %i", async (status) => {
    const d = deps(); d.fetch.mockResolvedValue(new Response(syntheticToken, { status }));
    const r = await probeGitHubDirect(input, d);
    expect(r.httpStatus).toBe(status); expect(r.state).not.toBe("ok");
    expect(JSON.stringify(r)).not.toContain(syntheticToken); expect(d.fetch).toHaveBeenCalledTimes(1);
  });
  it("preserves truncated tree evidence", async () => {
    const d = deps(); d.fetch.mockResolvedValue(Response.json({ sha, tree: [{ path: "x" }], truncated: true }));
    expect(await probeGitHubDirect({ operation: "tree", ref: sha }, d)).toMatchObject({ state: "ok", truncated: true, count: 1 });
  });
  it("rejects oversized responses", async () => {
    const d = deps(); d.fetch.mockResolvedValue(new Response("x".repeat(1_000_001)));
    expect((await probeGitHubDirect(input, d)).state).toBe("invalid_response");
  });
  it("does not turn malformed success into verified evidence", async () => {
    const d = deps(); d.fetch.mockResolvedValue(Response.json({ message: "ok" }));
    expect((await probeGitHubDirect(input, d)).state).toBe("invalid_response");
  });
});

describe("owner and organisation authority", () => {
  const client = (results: { data: unknown; error: unknown }[]) => ({ rpc: vi.fn(async () => results.shift() ?? { data: null, error: "unexpected" }) });
  const org = "11111111-1111-4111-8111-111111111111";
  it.each([false, null, "true", 1, { owner: true }])("denies non-explicit ownership %j", async (data) => {
    const c = client([{ data, error: null }]); await expect(requireGitHubOwner(c, org)).rejects.toThrow("Forbidden"); expect(c.rpc).toHaveBeenCalledTimes(data === false ? 2 : 1);
  });
  it("denies role errors even when data is true", async () => {
    await expect(requireGitHubOwner(client([{ data: true, error: "failure" }]), org)).rejects.toThrow("Forbidden");
  });
  it("requires active organisation stewardship", async () => {
    await expect(requireGitHubOwner(client([{ data: true, error: null }, { data: org, error: null }, { data: false, error: null }]), org)).rejects.toThrow("Forbidden");
  });
  it("accepts only the complete verified chain", async () => {
    await expect(requireGitHubOwner(client([{ data: true, error: null }, { data: org, error: null }, { data: true, error: null }]), org)).resolves.toBeUndefined();
  });
  it("accepts the existing explicit admin role only with organisation stewardship", async () => {
    await expect(requireGitHubOwner(client([{ data: false, error: null }, { data: true, error: null }, { data: org, error: null }, { data: true, error: null }]), org)).resolves.toBeUndefined();
  });
  it("denies admin role errors even with true data", async () => {
    await expect(requireGitHubOwner(client([{ data: false, error: null }, { data: true, error: "failure" }]), org)).rejects.toThrow("Forbidden");
  });
});

describe("Secret Manager setup", () => {
  it("previews without writes or secret-derived metadata", async () => {
    const write = vi.fn(); const r = await saveGitHubDirectToken({ token: syntheticToken, dryRun: true, confirmed: false }, { authorize: async () => {}, write });
    expect(r).toMatchObject({ saved: false, dryRun: true, target: GITHUB_ATLAS_SECRET_NAME }); expect(write).not.toHaveBeenCalled();
    expect(JSON.stringify(r)).not.toContain(syntheticToken); expect(r).not.toHaveProperty("fingerprint");
  });
  it("refuses an unconfirmed save", async () => {
    const write = vi.fn(); await expect(saveGitHubDirectToken({ token: syntheticToken, dryRun: false, confirmed: false }, { authorize: async () => {}, write })).rejects.toThrow("confirm"); expect(write).not.toHaveBeenCalled();
  });
  it("saves only the fixed secret with explicit confirmation", async () => {
    const write = vi.fn<(name: string, bytes: Uint8Array) => Promise<void>>(async () => {}); const r = await saveGitHubDirectToken({ token: syntheticToken, dryRun: false, confirmed: true }, { authorize: async () => {}, write });
    expect(write.mock.calls[0]?.[0]).toBe(GITHUB_ATLAS_SECRET_NAME); expect(r.saved).toBe(true); expect(JSON.stringify(r)).not.toContain(syntheticToken);
  });
  it("sanitizes storage exceptions and never retries", async () => {
    const write = vi.fn(async () => { throw new Error(syntheticToken); });
    let error: unknown; try { await saveGitHubDirectToken({ token: syntheticToken, dryRun: false, confirmed: true }, { authorize: async () => {}, write }); } catch (e) { error = e; }
    expect(String(error)).not.toContain(syntheticToken); expect(write).toHaveBeenCalledTimes(1);
  });
  it("keeps a committed save separate from a missing audit acknowledgement", async () => {
    const write = vi.fn(async () => {});
    const audit = vi.fn(async () => { throw new Error("audit unavailable"); });
    const result = await saveGitHubDirectToken({ token: syntheticToken, dryRun: false, confirmed: true }, { authorize: async () => {}, write, audit });
    expect(result).toMatchObject({ saved: true, auditRecorded: false });
    expect(write).toHaveBeenCalledTimes(1); expect(audit).toHaveBeenCalledTimes(1);
  });
  it.each([0, 2])("does not acknowledge an audit that inserted %i rows", async (inserted) => {
    const write = vi.fn(async () => {});
    const audit = vi.fn(async () => inserted);
    const result = await saveGitHubDirectToken({ token: syntheticToken, dryRun: false, confirmed: true }, { authorize: async () => {}, write, audit });
    expect(result).toMatchObject({ saved: true, auditRecorded: false });
    expect(write).toHaveBeenCalledTimes(1); expect(audit).toHaveBeenCalledTimes(1);
  });
  it("acknowledges an audit only when exactly one row was inserted", async () => {
    const write = vi.fn(async () => {});
    const audit = vi.fn(async () => 1);
    const result = await saveGitHubDirectToken({ token: syntheticToken, dryRun: false, confirmed: true }, { authorize: async () => {}, write, audit });
    expect(result.auditRecorded).toBe(true);
    expect(write).toHaveBeenCalledTimes(1); expect(audit).toHaveBeenCalledTimes(1);
  });
});