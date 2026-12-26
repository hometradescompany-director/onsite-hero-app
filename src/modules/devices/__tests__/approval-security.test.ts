import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), adminFrom: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const chain = { middleware: () => chain, inputValidator: () => chain, handler: (handler: unknown) => handler };
  return chain;
} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.adminFrom } }));
import { registerDevice, trustDevice, revokeDevice, updateDevice } from "../lib/devices.functions";
import { requireAdmin } from "../lib/helpers";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.rpc.mockResolvedValue({ data: false, error: null });
});

describe("device approval remains server-authorised", () => {
  it("preserves verified admin approval", async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    await expect(requireAdmin({ rpc: mocks.rpc }, "verified-admin")).resolves.toBeUndefined();
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
  it("preserves verified owner-role approval", async () => {
    mocks.rpc.mockResolvedValueOnce({ data: false, error: null }).mockResolvedValueOnce({ data: true, error: null });
    await expect(requireAdmin({ rpc: mocks.rpc }, "verified-owner-role")).resolves.toBeUndefined();
    expect(mocks.rpc).toHaveBeenLastCalledWith("has_role", { _user_id: "verified-owner-role", _role: "owner" });
  });
  it.each([
    ["register", registerDevice, { device_id: "synthetic" }],
    ["trust", trustDevice, { id: "synthetic", trust: true }],
    ["revoke", revokeDevice, { id: "synthetic" }],
    ["capabilities", updateDevice, { id: "synthetic", patch: { capabilities: ["write"] } }],
  ] as const)("refuses ordinary device-owner %s before privileged access", async (_name, handler, data) => {
    const run = handler as unknown as (input: unknown) => Promise<unknown>;
    await expect(run({ data, context: { userId: "owner-of-device-not-admin", supabase: { rpc: mocks.rpc } } })).rejects.toThrow();
    expect(mocks.adminFrom).not.toHaveBeenCalled();
  });
  it("fails closed when the role check errors", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "unavailable" } });
    const run = trustDevice as unknown as (input: unknown) => Promise<unknown>;
    await expect(run({ data: { id: "synthetic", trust: true }, context: {
      userId: "owner-of-device-not-admin", supabase: { rpc: mocks.rpc },
    } })).rejects.toThrow();
    expect(mocks.adminFrom).not.toHaveBeenCalled();
  });
  it.each(["true", 1, {}, null, undefined])("rejects malformed role response %s", async (data) => {
    mocks.rpc.mockResolvedValue({ data, error: null });
    const run = trustDevice as unknown as (input: unknown) => Promise<unknown>;
    await expect(run({ data: { id: "synthetic", trust: true }, context: {
      userId: "owner-of-device-not-admin", supabase: { rpc: mocks.rpc },
    } })).rejects.toThrow();
    expect(mocks.adminFrom).not.toHaveBeenCalled();
  });
  it("refuses even a true role result accompanied by a database error", async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: { message: "unavailable" } });
    const run = trustDevice as unknown as (input: unknown) => Promise<unknown>;
    await expect(run({ data: { id: "synthetic", trust: true }, context: {
      userId: "owner-of-device-not-admin", supabase: { rpc: mocks.rpc },
    } })).rejects.toThrow();
    expect(mocks.adminFrom).not.toHaveBeenCalled();
  });
});