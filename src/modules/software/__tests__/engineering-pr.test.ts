import { describe, it, expect } from "vitest";
import {
  parseEngineeringSearch,
  recommendEngineeringWork,
  readEngineeringChecks,
  parseEngineeringRepository,
} from "../engineering-pr";
import {
  listEngineeringPRs,
  inspectEngineeringPR,
  engineeringGateway,
} from "../engineering-pr.server";
const repo = "hometradescompany-director/atlas";
const sha = "a".repeat(40);
const row = {
  repository_url: "https://api.github.com/repos/" + repo,
  number: 12,
  title: "Test PR",
  state: "open",
  updated_at: "2026-12-28T00:00:00Z",
  pull_request: {},
  draft: false,
};
const page = { total_count: 234, incomplete_results: false, items: [row] };
const viewer = { login: "hometradescompany-director", type: "User" };
describe("engineering PR observation", () => {
  it("projects only the declared owner, tracks provider counts and ignores provider URLs", () => {
    const parsed = parseEngineeringSearch(page);
    expect(parsed.total).toBe(234);
    expect(parsed.items[0]?.url).toBe("https://github.com/" + repo + "/pull/12");
    expect(() =>
      parseEngineeringSearch({
        ...page,
        items: [{ ...row, repository_url: "https://api.github.com/repos/other/atlas" }],
      }),
    ).toThrow();
    expect(() => parseEngineeringSearch({ ...page, items: [row, row] })).toThrow();
    expect(parseEngineeringRepository("hometradescompany-director/..")).toBeNull();
  });
  it("does not infer green checks from empty or partial evidence", () => {
    expect(readEngineeringChecks({ total_count: 0, check_runs: [] })).toBe("unknown");
    expect(
      readEngineeringChecks({
        total_count: 2,
        check_runs: [{ status: "completed", conclusion: "success" }],
      }),
    ).toBe("unknown");
    expect(
      readEngineeringChecks({
        total_count: 1,
        check_runs: [{ status: "completed", conclusion: "failure" }],
      }),
    ).toBe("failure");
    expect(
      recommendEngineeringWork({
        head: sha,
        state: "open",
        draft: false,
        mergeable: true,
        checks: "unknown",
      })[0],
    ).toContain("missing");
    expect(
      recommendEngineeringWork({
        head: sha,
        state: "open",
        draft: false,
        mergeable: false,
        checks: "success",
      })[0],
    ).toContain("conflicts");
  });
  it("refuses wrong connector identity before any data search", async () => {
    const calls: string[] = [];
    await expect(
      listEngineeringPRs(1, async (path) => {
        calls.push(path);
        return { login: "other", type: "User" };
      }),
    ).rejects.toThrow();
    expect(calls).toEqual(["user"]);
  });
  it("paginates owner-scoped search and provides no execution authority", async () => {
    const calls: string[] = [];
    const result = await listEngineeringPRs(3, async (path) => {
      calls.push(path);
      return path === "user" ? viewer : page;
    });
    expect(result.page).toBe(3);
    expect(result.executionEnabled).toBe(false);
    expect(calls[1]).toContain("page=3");
    expect(decodeURIComponent(calls[1] ?? "")).toContain("user:hometradescompany-director");
  });
  it("pins checks to observed PR head and refuses cross-owner targets", async () => {
    const calls: string[] = [];
    const result = await inspectEngineeringPR(repo, 12, async (path) => {
      calls.push(path);
      if (path === "user") return viewer;
      if (path.endsWith("/pulls/12"))
        return {
          number: 12,
          base: { repo: { full_name: repo } },
          head: { sha },
          state: "open",
          draft: false,
          mergeable: true,
        };
      return { total_count: 1, check_runs: [{ status: "completed", conclusion: "failure" }] };
    });
    expect(calls[2]).toContain("/commits/" + sha + "/check-runs");
    expect(result.recommendations[0]).toContain("failing");
    expect(result.executionEnabled).toBe(false);
    await expect(
      inspectEngineeringPR("other/atlas", 12, async () => {
        throw new Error("must not read");
      }),
    ).rejects.toThrow("outside");
  });
  it("only performs bounded GET through the explicit connector, with no fallback", async () => {
    const calls: string[] = [];
    const fake: typeof fetch = async (url, init) => {
      calls.push(String(url));
      expect(init?.method).toBe("GET");
      expect(init?.redirect).toBe("error");
      return new Response(JSON.stringify(viewer));
    };
    await expect(engineeringGateway(undefined, "platform", fake)("user")).rejects.toThrow();
    expect(calls).toHaveLength(0);
    await engineeringGateway("connection", "platform", fake)("user");
    expect(calls).toEqual(["https://connector-gateway.lovable.dev/github/user"]);
  });
});
