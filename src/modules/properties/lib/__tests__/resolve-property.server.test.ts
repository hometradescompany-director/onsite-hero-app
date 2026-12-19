import { beforeEach, describe, expect, it, vi } from "vitest";
import { resolvePropertyForCaller } from "../resolve-property.server";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: mocks }));

const caller = {
  rpc: vi.fn((name: string) => Promise.resolve(
    name === "is_staff" ? { data: true, error: null } : { data: "org-a", error: null },
  )),
} as never;

function propertyQueries(
  lookup: { data: unknown; error: unknown },
  assignment: { data: unknown; error: unknown } = { data: { organisation_id: "org-a" }, error: null },
) {
  const selectLookup = { eq: () => ({ maybeSingle: async () => lookup }) };
  const update = vi.fn(() => ({
    eq: () => ({ is: () => ({ select: () => ({ maybeSingle: async () => assignment }) }) }),
  }));
  mocks.from.mockReturnValue({ select: () => selectLookup, update });
  return update;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.rpc.mockResolvedValue({ data: [{ property_id: "p1", created: false }], error: null });
});

const resolve = () => resolvePropertyForCaller(caller, "u1", { address_line1: "1 Test St" });

describe("property ownership verification", () => {
  it.each([
    { data: null, error: null },
    { data: { organisation_id: "org-a" }, error: { message: "lookup failed" } },
    { data: {}, error: null },
    { data: { organisation_id: null }, error: null },
    { data: { organisation_id: "org-b" }, error: null },
  ])("rejects missing, failed, unscoped or foreign lookup %#", async (lookup) => {
    const update = propertyQueries(lookup);
    await expect(resolve()).rejects.toThrow();
    expect(update).not.toHaveBeenCalled();
  });

  it("returns an existing property owned by the active organisation", async () => {
    propertyQueries({ data: { organisation_id: "org-a" }, error: null });
    await expect(resolve()).resolves.toEqual({ propertyId: "p1", created: false });
  });

  it.each([
    { data: null, error: null },
    { data: { organisation_id: "org-b" }, error: null },
    { data: { organisation_id: "org-a" }, error: { message: "update failed" } },
  ])("rejects a failed or raced assignment %#", async (assignment) => {
    mocks.rpc.mockResolvedValue({ data: [{ property_id: "p1", created: true }], error: null });
    const update = propertyQueries({ data: { organisation_id: null }, error: null }, assignment);
    await expect(resolve()).rejects.toThrow(/ownership/i);
    expect(update).toHaveBeenCalledOnce();
  });

  it("returns a newly created property only after confirming assignment", async () => {
    mocks.rpc.mockResolvedValue({ data: [{ property_id: "p1", created: true }], error: null });
    propertyQueries({ data: { organisation_id: null }, error: null });
    await expect(resolve()).resolves.toEqual({ propertyId: "p1", created: true });
  });
});
