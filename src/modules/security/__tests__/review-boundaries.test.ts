import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  readSecret: vi.fn(),
  from: vi.fn(),
  runWatch: vi.fn(),
}));

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = {
      middleware: () => builder,
      inputValidator: () => builder,
      handler: (handler: unknown) => handler,
    };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
vi.mock("@/modules/secrets/root.server", () => ({ readSecretManager: mocks.readSecret }));
vi.mock("@/modules/software/github-watch.server", () => ({ runWatchForSchedule: mocks.runWatch }));

import { requireCloudAdmin } from "@/modules/cloud/lib/console.server";
import { runCouncilRound } from "@/modules/council/lib/council.functions";
import { runGithubWatchNow } from "@/modules/software/github-watch.functions";
import { gitLabSmokeDeps } from "@/modules/software/gitlab-smoke-store.server";
import { GITLAB_TRIGGER_SECRET } from "@/modules/software/gitlab-smoke.server";
import { improveQuoteWording } from "@/modules/trade-assistant/tools/improve-quote-wording/server.functions";

type Handler = (arg: { context: unknown; data: unknown }) => Promise<unknown>;
const invoke = (handler: unknown, rpc: ReturnType<typeof vi.fn>, data: unknown = {}) =>
  (handler as Handler)({ context: { userId: "actor", supabase: { rpc } }, data });

beforeEach(() => vi.clearAllMocks());
afterEach(() => vi.unstubAllEnvs());

describe("review authorization boundaries", () => {
  it.each([runCouncilRound, improveQuoteWording])(
    "denies staff lookup errors before paid work",
    async (handler) => {
      const rpc = vi.fn().mockResolvedValue({ data: true, error: { message: "failed" } });
      await expect(invoke(handler, rpc)).rejects.toThrow(/Forbidden/);
    },
  );

  it.each([
    [
      { data: true, error: { message: "failed" } },
      { data: false, error: null },
    ],
    [
      { data: "true", error: null },
      { data: true, error: { message: "failed" } },
    ],
  ])("rejects failed or malformed cloud roles", async (admin, owner) => {
    const rpc = vi.fn().mockResolvedValueOnce(admin).mockResolvedValueOnce(owner);
    await expect(requireCloudAdmin({ rpc, from: vi.fn() }, "actor")).rejects.toThrow(/Forbidden/);
  });

  it("accepts an independently verified owner", async () => {
    const rpc = vi
      .fn()
      .mockResolvedValueOnce({ data: null, error: {} })
      .mockResolvedValueOnce({ data: true, error: null });
    await expect(requireCloudAdmin({ rpc, from: vi.fn() }, "actor")).resolves.toBeUndefined();
  });

  it("denies a manual watch run on unverified roles", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: { created_by: "other" } });
    mocks.from.mockReturnValue({ select: () => ({ eq: () => ({ maybeSingle }) }) });
    const rpc = vi.fn().mockResolvedValue({ data: true, error: { message: "failed" } });
    await expect(invoke(runGithubWatchNow, rpc, { focusAccount: "example" })).rejects.toThrow(
      /Forbidden/,
    );
    expect(mocks.runWatch).not.toHaveBeenCalled();
  });

  it("uses only the fixed GitLab Secret Manager name", async () => {
    vi.stubEnv("ATLAS_ROOT_SECRET", "synthetic-root");
    vi.stubEnv("ATLAS_GITLAB_PIPELINE_TRIGGER_TOKEN", "synthetic-ignored");
    mocks.readSecret.mockResolvedValue(null);
    const deps = gitLabSmokeDeps({} as never, "actor");
    expect((await deps.config())?.token).toBe("");
    expect(mocks.readSecret).toHaveBeenCalledWith(GITLAB_TRIGGER_SECRET);
  });
});
