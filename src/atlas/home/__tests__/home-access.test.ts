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

type Result = { data: unknown; error: unknown };
const ok = (data: unknown): Result => ({ data, error: null });
/** Synthetic caller: what each caller-scoped role check answers. No real account is involved. */
function caller(staff: Result | Error, researcher: Result | Error) {
  mocks.rpc.mockImplementation((name: string, args: { _role?: string }) => {
    const answer = name === "is_staff" ? staff : name === "has_role" && args._role === "researcher" ? researcher : new Error("unexpected role check");
    return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
  });
}
const projection = { root: { id: "atlas" }, objects: [], signals: [] };
const REFUSED = "staff or verified researcher only";

describe("Atlas overview server read: staff or verified researcher", () => {
  it("requires the verified session middleware", () => {
    expect(mocks.middleware).toHaveBeenCalledWith(["verified-session-middleware"]);
  });
  it.each([null, undefined, "", 42, {}])("refuses missing or invalid identity %j before reading roles or declarations", async (userId) => {
    await expect(invoke({ context: { userId: userId as string | null, supabase: { rpc: mocks.rpc } } })).rejects.toThrow(REFUSED);
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.build).not.toHaveBeenCalled();
  });
  it("allows staff", async () => {
    caller(ok(true), ok(false));
    await expect(read()).resolves.toEqual(projection);
    expect(mocks.build).toHaveBeenCalledTimes(1);
    expect(mocks.header).toHaveBeenCalledWith("Cache-Control", "private, no-store");
  });
  it("allows a verified researcher who is not staff", async () => {
    caller(ok(false), ok(true));
    await expect(read()).resolves.toEqual(projection);
    expect(mocks.build).toHaveBeenCalledTimes(1);
    expect(mocks.header).toHaveBeenCalledWith("Cache-Control", "private, no-store");
  });
  it("checks exactly the caller's own staff and researcher standing, no other role", async () => {
    caller(ok(true), ok(true));
    await read("caller-7");
    expect(mocks.rpc.mock.calls).toEqual([
      ["is_staff", { _user_id: "caller-7" }],
      ["has_role", { _user_id: "caller-7", _role: "researcher" }],
    ]);
  });
  it.each(["customer", "unprivileged member"])("refuses a %s (neither staff nor researcher)", async () => {
    caller(ok(false), ok(false));
    await expect(read()).rejects.toThrow(REFUSED);
    expect(mocks.build).not.toHaveBeenCalled();
    expect(mocks.header).toHaveBeenCalledWith("Cache-Control", "private, no-store");
  });
  it.each([null, undefined, "true", 1, {}])("refuses malformed staff result %j even for a true researcher", async (data) => {
    caller(ok(data), ok(true));
    await expect(read()).rejects.toThrow(REFUSED);
    expect(mocks.build).not.toHaveBeenCalled();
  });
  it.each([null, undefined, "true", 1, {}])("refuses malformed researcher result %j even for true staff", async (data) => {
    caller(ok(true), ok(data));
    await expect(read()).rejects.toThrow(REFUSED);
    expect(mocks.build).not.toHaveBeenCalled();
  });
  it("refuses a staff lookup error even when researcher is true", async () => {
    caller({ data: true, error: { message: "lookup failed" } }, ok(true));
    await expect(read()).rejects.toThrow(REFUSED);
    expect(mocks.build).not.toHaveBeenCalled();
  });
  it("refuses a researcher lookup error even when staff is true", async () => {
    caller(ok(true), { data: true, error: { message: "lookup failed" } });
    await expect(read()).rejects.toThrow(REFUSED);
    expect(mocks.build).not.toHaveBeenCalled();
  });
  it("refuses a thrown staff lookup even when researcher is true", async () => {
    caller(new Error("network"), ok(true));
    await expect(read()).rejects.toThrow(REFUSED);
    expect(mocks.build).not.toHaveBeenCalled();
  });
  it("refuses a thrown researcher lookup even when staff is true", async () => {
    caller(ok(true), new Error("network"));
    await expect(read()).rejects.toThrow(REFUSED);
    expect(mocks.build).not.toHaveBeenCalled();
  });
});
