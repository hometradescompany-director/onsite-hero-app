/**
 * ACTIVE (never-skipped) authenticated-path isolation suite.
 *
 * Companion to `portal-server-function-isolation.test.ts`. That file proves the
 * auth middleware refuses anonymous / malformed / omitted credentials before a
 * handler runs. This file assumes the middleware has already admitted a
 * session and proves what happens next, under the CURRENT boundary.
 *
 * Migration 20260807160800 revoked EXECUTE on `portal_customer_rotate_token`
 * and `portal_publish_quote` from PUBLIC/anon/authenticated and granted it to
 * `service_role` only. So the intended invariant is no longer "the privileged
 * RPC runs on the request-scoped client" — it is:
 *
 *   1. authentication and ROLE VERIFICATION happen first, on the
 *      request-scoped client (`context.supabase`, RLS as the caller);
 *   2. the privileged RPC is reached ONLY through the trusted server layer
 *      (service role), and ONLY after that verification passes;
 *   3. `_actor` always derives from the verified session, never from input;
 *   4. a caller-supplied actor / customer / userId override is impossible;
 *   5. a failed role check or invalid input reaches no privileged RPC at all.
 *
 * The middleware is replaced with a pass-through that injects a known session,
 * which is the only way to reach the handler body in-process.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { runWithStartContext } from "@tanstack/start-storage-context";

const CUSTOMER_OWNED = "aaaaaaaa-0000-4000-8000-000000000001";
const CUSTOMER_FOREIGN = "bbbbbbbb-0000-4000-8000-000000000002";
const QUOTE_ID = "cccccccc-0000-4000-8000-000000000003";
const SESSION_USER = "11111111-0000-4000-8000-000000000009";
const SPOOFED_USER = "99999999-0000-4000-8000-000000000099";

/** Service-role client: the only path allowed to reach the portal RPCs. */
const adminRpc = vi.fn(async (_name: string, args: Record<string, unknown>) => {
  if (args["_customer_id"] === CUSTOMER_FOREIGN) {
    return { data: null, error: { message: "permission denied for table customers" } };
  }
  return { data: "rotated-token", error: null };
});
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { rpc: adminRpc, storage: { from: () => ({ createSignedUrls: vi.fn() }) } },
}));

/** RLS-scoped client handed to the handler by the (mocked) middleware. */
let staffAnswer: { data: unknown; error: unknown } = { data: true, error: null };
const scopedRpc = vi.fn(async (_name: string, _args: Record<string, unknown>) => staffAnswer);

vi.mock("@/integrations/supabase/auth-middleware", () => ({
  requireSupabaseAuth: {
    options: {
      type: "function",
      client: async ({ next }: { next: (ctx: unknown) => Promise<unknown> }) =>
        next({
          sendContext: {
            supabase: { rpc: (name: string, args: Record<string, unknown>) => scopedRpc(name, args) },
            userId: SESSION_USER,
            claims: { sub: SESSION_USER },
          },
        }),
    },
  },
}));

import { rotateCustomerPortalToken } from "@/modules/customer-portal/lib/portal.functions";
import { publishQuoteToPortal } from "@/modules/customer-portal/lib/quote-portal.functions";

const run = <T,>(fn: () => Promise<T>) =>
  runWithStartContext({ startOptions: {}, contextAfterGlobalMiddlewares: {} } as never, fn);

beforeEach(() => {
  adminRpc.mockClear();
  scopedRpc.mockClear();
  staffAnswer = { data: true, error: null };
});

describe("authenticated server functions verify role under RLS before privileged work", () => {
  it("rotateCustomerPortalToken verifies staff on the request-scoped client, then uses the trusted layer", async () => {
    await run(() => rotateCustomerPortalToken({ data: { customerId: CUSTOMER_OWNED } }));

    // Role verification runs first, on the caller's own client, with the
    // session's user id — never a value taken from input.
    expect(scopedRpc).toHaveBeenCalledWith("is_staff", { _user_id: SESSION_USER });
    expect(adminRpc).toHaveBeenCalledWith("portal_customer_rotate_token", {
      _customer_id: CUSTOMER_OWNED,
      _actor: SESSION_USER,
    });
    expect(scopedRpc.mock.invocationCallOrder[0]!).toBeLessThan(adminRpc.mock.invocationCallOrder[0]!);
  });

  it("publishQuoteToPortal records the session's actor, never a caller value", async () => {
    await run(() => publishQuoteToPortal({ data: { quoteId: QUOTE_ID } }));
    expect(scopedRpc).toHaveBeenCalledWith("is_staff", { _user_id: SESSION_USER });
    expect(adminRpc).toHaveBeenCalledWith("portal_publish_quote", {
      _quote_id: QUOTE_ID,
      _actor: SESSION_USER,
    });
  });

  it("ignores a caller-supplied actor / userId override", async () => {
    await run(() =>
      publishQuoteToPortal({
        data: { quoteId: QUOTE_ID, actor: SPOOFED_USER, userId: SPOOFED_USER },
      } as never),
    );
    const [, roleArgs] = scopedRpc.mock.calls[0]!;
    expect(roleArgs["_user_id"]).toBe(SESSION_USER);
    const [, rpcArgs] = adminRpc.mock.calls[0]!;
    expect(rpcArgs["_actor"]).toBe(SESSION_USER);
    expect(JSON.stringify(rpcArgs)).not.toContain(SPOOFED_USER);
  });

  it.each([
    ["a non-staff caller", { data: false, error: null }],
    ["an unverifiable role", { data: null, error: { message: "role lookup failed" } }],
    ["a true result with an error", { data: true, error: { message: "role lookup failed" } }],
    ["a malformed role", { data: "true", error: null }],
  ])("refuses %s before reaching the privileged RPC", async (_label, answer) => {
    staffAnswer = answer as { data: unknown; error: unknown };
    await expect(
      run(() => rotateCustomerPortalToken({ data: { customerId: CUSTOMER_OWNED } })),
    ).rejects.toBeTruthy();
    expect(scopedRpc).toHaveBeenCalledWith("is_staff", { _user_id: SESSION_USER });
    expect(adminRpc, "a failed role check still reached the service-role client").not.toHaveBeenCalled();
  });

  it("surfaces a database refusal instead of swallowing it", async () => {
    await expect(
      run(() => rotateCustomerPortalToken({ data: { customerId: CUSTOMER_FOREIGN } })),
    ).rejects.toThrow(/permission denied/i);
  });

  it.each([
    ["non-uuid customer id", { customerId: "not-a-uuid" }],
    ["empty customer id", { customerId: "" }],
    ["omitted customer id", {}],
  ])("refuses %s before any query", async (_label, data) => {
    const outcome = await run(() =>
      (
        rotateCustomerPortalToken as unknown as {
          __executeServer: (o: unknown) => Promise<{ result?: unknown; error?: unknown }>;
        }
      ).__executeServer({ data, context: {} }),
    );
    expect(outcome.error).toBeTruthy();
    expect(scopedRpc).not.toHaveBeenCalled();
    expect(adminRpc).not.toHaveBeenCalled();
  });
});
