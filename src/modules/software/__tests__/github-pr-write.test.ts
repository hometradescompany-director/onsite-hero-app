import { describe, expect, it } from "vitest";
import { previewPullRequest, openPullRequest, type PullRequestDeps } from "../github-pr-write.server";
import { PR_APPROVAL_SCOPE } from "../github-pr-write";
import { canExecute, type ApprovalRecord } from "@/contracts/iris-approval/v1";

const BASE = "a".repeat(40), REQ = "11111111-1111-4111-8111-111111111111", OWNER = "22222222-2222-4222-8222-222222222222";
const input = { branch: "atlas/docs-note", title: "Add note", body: "Synthetic", files: [{ path: "docs/note.md", content: "hi" }] };
type Call = { method: string; url: string };

function fakeGitHub(opts: { base?: string; branchExists?: boolean; fileExists?: boolean; failAt?: string } = {}) {
  const calls: Call[] = [];
  const f = (async (url: string, init: RequestInit) => {
    const method = init.method ?? "GET"; calls.push({ method, url });
    const j = (s: number, b: unknown = {}) => new Response(JSON.stringify(b), { status: s });
    if (method === "GET" && url.endsWith("/git/ref/heads/main")) return j(200, { object: { sha: opts.base ?? BASE } });
    if (method === "GET" && url.includes("/git/ref/heads/")) return j(opts.branchExists ? 200 : 404);
    if (method === "GET" && url.includes("/contents/")) return j(opts.fileExists ? 200 : 404);
    if (method === "POST" && url.endsWith("/git/refs")) return j(opts.failAt === "branch" ? 422 : 201);
    if (method === "PUT") return j(opts.failAt === "file" ? 500 : 201);
    if (method === "POST" && url.endsWith("/pulls")) return j(201, { number: 7, html_url: "https://github.com/x/pull/7" });
    return j(500);
  }) as unknown as typeof fetch;
  return { calls, f };
}
const writes = (c: Call[]) => c.filter((x) => x.method !== "GET");

async function approvedFor(digest: string, over: Partial<ApprovalRecord> = {}): Promise<ApprovalRecord> {
  return { id: "33333333-3333-4333-8333-333333333333", title: "PR", scope: PR_APPROVAL_SCOPE, evidenceRef: `plan:${digest}`,
    requestedBy: REQ, requestedAt: "2026-12-14T00:00:00.000Z", expiresAt: "2026-12-16T00:00:00.000Z",
    status: "approved", decidedBy: OWNER, decidedAt: "2026-12-14T01:00:00.000Z", reason: "ok", ...over };
}
function deps(f: typeof fetch, approval: ApprovalRecord | null, audits: unknown[] = []): PullRequestDeps {
  let used = false;
  return { consumeApproval: async (d) => { if (used) return { ok: false, reason: "already_used" }; if (`plan:${d}` !== approval?.evidenceRef) return { ok: false, reason: "fingerprint_mismatch" }; used = true; return { ok: true }; }, authorize: async () => {}, readToken: async () => new TextEncoder().encode("ghp_test"), fetch: f,
    loadApproval: async () => approval, audit: async (e) => { audits.push(e); }, now: () => new Date("2026-12-15T00:00:00.000Z") };
}
async function digest() { const g = fakeGitHub(); const p = await previewPullRequest(input, deps(g.f, null)); if (p.state !== "preview") throw new Error(); return p.plan.digest; }

describe("GitHub pull request v1", () => {
  it("preview makes zero writes and shows the exact plan", async () => {
    const g = fakeGitHub(); const r = await previewPullRequest(input, deps(g.f, null));
    expect(r.state).toBe("preview"); expect(writes(g.calls)).toHaveLength(0);
    if (r.state === "preview") { expect(r.plan.base).toBe("main"); expect(r.plan.baseRevision).toBe(BASE); expect(r.plan.digest).toMatch(/^[0-9a-f]{64}$/); }
  });
  it("preview refuses an existing branch or existing file", async () => {
    expect((await previewPullRequest(input, deps(fakeGitHub({ branchExists: true }).f, null))).state).toBe("refused");
    expect((await previewPullRequest(input, deps(fakeGitHub({ fileExists: true }).f, null))).state).toBe("refused");
  });
  it("rejects main, unprefixed branches and protected paths", async () => {
    for (const bad of [{ ...input, branch: "main" }, { ...input, branch: "feature/x" }, { ...input, files: [{ path: ".github/workflows/x.yml", content: "" }] }, { ...input, files: [{ path: "../x", content: "" }] }])
      await expect(previewPullRequest(bad, deps(fakeGitHub().f, null))).rejects.toThrow();
  });
  it("opens a draft PR after matching approval, writing only branch, files and PR", async () => {
    const g = fakeGitHub(), audits: unknown[] = [];
    const r = await openPullRequest(input, REQ, deps(g.f, await approvedFor(await digest()), audits));
    expect(r).toMatchObject({ state: "opened", number: 7, writes: 3, auditRecorded: true });
    expect(writes(g.calls).map((c) => c.method + " " + c.url.split("/atlas")[1])).toEqual(["POST /git/refs", "PUT /contents/docs/note.md", "POST /pulls"]);
    expect(audits).toHaveLength(1);
  });
  for (const [name, over] of [["no approval", null], ["pending", { status: "pending" }], ["self-approved", { decidedBy: REQ }], ["expired", { expiresAt: "2026-12-14T12:00:00.000Z" }], ["other scope", { scope: "x" }], ["other requester", { requestedBy: OWNER }]] as const) {
    it(`refuses with zero writes: ${name}`, async () => {
      const g = fakeGitHub(); const d = await digest();
      const r = await openPullRequest(input, REQ, deps(g.f, over === null ? null : await approvedFor(d, over as Partial<ApprovalRecord>)));
      expect(r.state).toBe("refused"); expect(writes(g.calls)).toHaveLength(0);
    });
  }
  it("refuses when content differs from what was approved", async () => {
    const g = fakeGitHub(); const r = await openPullRequest({ ...input, title: "Changed" }, REQ, deps(g.f, await approvedFor(await digest())));
    expect(r.state).toBe("refused"); expect(writes(g.calls)).toHaveLength(0);
  });
  it("refuses when main moved after preview", async () => {
    const g = fakeGitHub({ base: "b".repeat(40) }); const r = await openPullRequest(input, REQ, deps(g.f, await approvedFor(await digest())));
    expect(r.state).toBe("refused"); expect(writes(g.calls)).toHaveLength(0);
  });
  it("an approval works only once", async () => {
    const g = fakeGitHub(); const d = deps(g.f, await approvedFor(await digest()));
    expect((await openPullRequest(input, REQ, d)).state).toBe("opened");
    const again = await openPullRequest(input, REQ, d);
    expect(again).toMatchObject({ state: "refused", writes: 0 }); expect(writes(g.calls)).toHaveLength(3);
  });
  it("refuses with zero writes when stored approval cannot be used", async () => {
    const g = fakeGitHub(); const d = { ...deps(g.f, await approvedFor(await digest())), consumeApproval: async () => { throw new Error("db"); } };
    expect(await openPullRequest(input, REQ, d)).toMatchObject({ state: "refused", writes: 0 }); expect(writes(g.calls)).toHaveLength(0);
  });
  it("stops at the first failure without retrying and records it", async () => {
    const g = fakeGitHub({ failAt: "file" }), audits: unknown[] = [];
    const r = await openPullRequest(input, REQ, deps(g.f, await approvedFor(await digest()), audits));
    expect(r).toMatchObject({ state: "failed", step: "write_file", httpStatus: 500, writes: 2 });
    expect(writes(g.calls)).toHaveLength(2); expect(audits).toHaveLength(1);
  });
  it("never writes to main and the general approval queue still cannot execute", async () => {
    const g = fakeGitHub(); await openPullRequest(input, REQ, deps(g.f, await approvedFor(await digest())));
    expect(writes(g.calls).some((c) => c.url.includes("heads/main"))).toBe(false);
    expect(canExecute(await approvedFor("x")).allowed).toBe(false);
  });
});
