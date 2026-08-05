/**
 * ACTIVE (never-skipped) authenticated-path isolation suite.
 *
 * Companion to `portal-server-function-isolation.test.ts`. That file proves the
 * auth middleware refuses anonymous / malformed / omitted credentials before a
 * handler runs. This file assumes the middleware has already admitted a staff
 * session and proves what happens next:
 *
 *   - the handler queries through the RLS-scoped request client
 *     (`context.supabase`), never the service-role client;
 *   - the actor recorded is the verified session's user id, never a
 *     caller-supplied value;
 *   - a target the caller may not touch is rejected, and the rejection is
 *     surfaced rather than swallowed.
 *
 * The middleware is replaced with a pass-through that injects a known session,
 * which is the only way to reach the handler body in-process.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { runWithStartContext } from "@tanstack/start-storage-context";

const CUSTOMER_OWNED = "aaaaaaaa-0000-4000-8000-000000000001";
const CUSTOMER_FOREIGN = "bbbbbbbb-0000-4000-8000-000000000002";
const SESSION_USER = "11111111-0000-4000-8000-000000000009";
const SPOOFED_USER = "99999999-0000-4000-8000-000000000099";

/** Service-role client: must stay untouched on the authenticated path. */
const adminRpc = vi.fn(async () => ({ data: null, error: null }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { rpc: adminRpc, storage: { from: () => ({ createSignedUrls: vi.fn() }) } },
}));

/** RLS-scoped client handed to the handler by the (mocked) middleware. */
const scopedRpc = vi.fn(async (_name: string, args: Record<string, unknown>) => {
  if (args["_customer_id"] === CUSTOMER_FOREIGN) {
    return { data: null, error: { message: "permission denied for table customers" } };
  }
  return { data: "rotated-token", error: null };
});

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
});

describe("authenticated server functions run under RLS, not service role", () => {
  it("rotateCustomerPortalToken uses the request-scoped client only", async () => {
    await run(() => rotateCustomerPortalToken({ data: { customerId: CUSTOMER_OWNED } }));
    expect(scopedRpc).toHaveBeenCalledWith("portal_customer_rotate_token", {
      _customer_id: CUSTOMER_OWNED,
    });
    expect(adminRpc, "staff rotation reached the service-role client").not.toHaveBeenCalled();
  });

  it("publishQuoteToPortal uses the request-scoped client and the session's actor id", async () => {
    const quoteId = "cccccccc-0000-4000-8000-000000000003";
    await run(() => publishQuoteToPortal({ data: { quoteId } }));
    expect(scopedRpc).toHaveBeenCalledWith("portal_publish_quote", {
      _quote_id: quoteId,
      _actor: SESSION_USER,
    });
    expect(adminRpc).not.toHaveBeenCalled();
  });

  it("ignores a caller-supplied actor / customer override", async () => {
    await run(() =>
      publishQuoteToPortal({
        data: {
          quoteId: "cccccccc-0000-4000-8000-000000000003",
          actor: SPOOFED_USER,
          userId: SPOOFED_USER,
        },
      } as never),
    );
    const [, args] = scopedRpc.mock.calls[0]!;
    expect(args["_actor"]).toBe(SESSION_USER);
    expect(JSON.stringify(args)).not.toContain(SPOOFED_USER);
  });

  it("rejects a target the signed-in caller may not touch", async () => {
    await expect(
      run(() => rotateCustomerPortalToken({ data: { customerId: CUSTOMER_FOREIGN } })),
    ).rejects.toThrow(/permission denied/i);
    expect(adminRpc, "a refused authorisation fell back to service role").not.toHaveBeenCalled();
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
