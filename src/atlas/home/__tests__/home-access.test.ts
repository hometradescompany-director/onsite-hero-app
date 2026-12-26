import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  build: vi.fn(() => ({ root: { id: "atlas" }, objects: [], signals: [] })),
  header: vi.fn(),
  middleware: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    middleware: (list: unknown[]) => {
      mocks.middleware(list);
      return { handler: (handler: (input: unknown) => unknown) => handler };
    },
  }),
}));
vi.mock("@tanstack/react-start/server", () => ({ setResponseHeader: mocks.header }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: "verified-session-middleware" }));
vi.mock("../model.server", () => ({ buildAtlasHome: mocks.build }));
import { getAtlasHome } from "../home.functions";

// Exercise the actual handler, including the check before importing the builder.
const invoke = getAtlasHome as unknown as (input: {
  context: { userId: string | null; supabase: { rpc: typeof mocks.rpc } };
}) => Promise<unknown>;
const read = (userId: string | null = "caller") => invoke({ context: { userId, supabase: { rpc: mocks.rpc } } });

beforeEach(() => {
  mocks.rpc.mockReset();
  mocks.build.mockClear();
  mocks.header.mockClear();
});

describe("Atlas overview staff-only server read", () => {
  it("requires the verified session middleware", () => {
    expect(mocks.middleware).toHaveBeenCalledWith(["verified-session-middleware"]);
  });
  it("refuses a missing identity before reading roles or declarations", async () => {
    await expect(read(null)).rejects.toThrow("staff only");
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.build).not.toHaveBeenCalled();
  });
  it.each(["customer", "researcher", "unprivileged member"])("refuses a %s", async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    await expect(read()).rejects.toThrow("staff only");
    expect(mocks.build).not.toHaveBeenCalled();
  });
  it.each([null, undefined, "true", 1, {}])("refuses malformed staff result %j", async (data) => {
    mocks.rpc.mockResolvedValue({ data, error: null });
    await expect(read()).rejects.toThrow("staff only");
    expect(mocks.build).not.toHaveBeenCalled();
  });
  it("refuses a role lookup error even with true data", async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: { message: "lookup failed" } });
    await expect(read()).rejects.toThrow("staff only");
    expect(mocks.build).not.toHaveBeenCalled();
  });
  it("refuses a thrown role lookup without importing the builder", async () => {
    mocks.rpc.mockRejectedValue(new Error("lookup failed"));
    await expect(read()).rejects.toThrow("lookup failed");
    expect(mocks.build).not.toHaveBeenCalled();
  });
  it("returns the declared projection only after explicit staff verification", async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    await expect(read()).resolves.toEqual({ root: { id: "atlas" }, objects: [], signals: [] });
    expect(mocks.rpc).toHaveBeenCalledWith("is_staff", { _user_id: "caller" });
    expect(mocks.build).toHaveBeenCalledTimes(1);
    expect(mocks.header).toHaveBeenCalledWith("Cache-Control", "private, no-store");
  });
});
