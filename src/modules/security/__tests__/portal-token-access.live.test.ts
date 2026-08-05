/**
 * Live regression tests for customer portal token gating.
 *
 * Exercises the deployed Data API with the publishable (anon) key — exactly the
 * position an attacker holds when they find a portal link — and asserts:
 *
 *   - an unknown token reads nothing and writes nothing;
 *   - a malformed token is rejected before any lookup;
 *   - portal-backed tables and privileged portal functions stay closed.
 *
 * Cross-customer isolation is deliberately NOT tested here. The portal RPCs are
 * now service-role only, so the anon Data API cannot resolve any token at all —
 * a two-token isolation probe through this surface can no longer distinguish
 * "isolated" from "refused on privileges", and would pass vacuously.
 *
 * That guarantee is asserted, unconditionally and offline, in
 * `portal-server-function-isolation.test.ts` (token-scoped reads/writes,
 * A-vs-B leakage, foreign-instance writes) and
 * `portal-authenticated-isolation.test.ts` (staff path under RLS).
 * Do not reinstate an isolation block here without removing it there.
 */
import { describe, expect, it } from "vitest";
import {
  FOREIGN_ID,
  MALFORMED_TOKEN,
  PORTAL_BACKING_TABLES,
  PORTAL_FORBIDDEN_FUNCTIONS,
  PORTAL_READ_FUNCTIONS,
  PORTAL_WRITE_FUNCTIONS,
  UNKNOWN_TOKEN,
  isPortalRefusal,
} from "../portal-token-surface";



const URL_ = process.env["VITE_SUPABASE_URL"] ?? process.env["SUPABASE_URL"] ?? "";
const KEY =
  process.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ??
  process.env["SUPABASE_PUBLISHABLE_KEY"] ??
  process.env["VITE_SUPABASE_ANON_KEY"] ??
  "";

const live = Boolean(URL_ && KEY);
const suite = live ? describe : describe.skip;

const headers = { apikey: KEY, "content-type": "application/json" };

async function rpc(name: string, args: Record<string, unknown>) {
  return fetch(`${URL_}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers,
    body: JSON.stringify(args),
  });
}

async function rpcJson(name: string, args: Record<string, unknown>) {
  const res = await rpc(name, args);
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

const TOKEN_A = process.env["PORTAL_TEST_TOKEN_A"] ?? "";
const TOKEN_B = process.env["PORTAL_TEST_TOKEN_B"] ?? "";
const bothTokens = live && Boolean(TOKEN_A && TOKEN_B) && TOKEN_A !== TOKEN_B;
// Cross-customer isolation is now exercised through the server-function layer;
// the anon Data API can no longer reach the portal RPCs at all.
const isolationSuite = describe.skip;
void bothTokens;

suite("portal RPCs are closed to the anon role (live)", () => {
  // The portal RPCs are service-role only: the opaque token is still the
  // credential, but it is presented to our server-function layer, never to the
  // Data API. An attacker holding a portal link plus the publishable key must
  // therefore be refused on privileges before any token is even interpreted.
  it.each(
    [...PORTAL_READ_FUNCTIONS, ...PORTAL_WRITE_FUNCTIONS].map((f) => [f.name, f] as const),
  )(
    "anon cannot call %s even with a well-formed token",
    async (_name, call) => {
      const { status, body } = await rpcJson(call.name, call.args(UNKNOWN_TOKEN));
      expect(isPortalRefusal(status), `responded ${status}`).toBe(true);
      expect(String(body?.message ?? "")).toContain("permission denied");
    },
    20_000,
  );

  it.each(PORTAL_READ_FUNCTIONS.map((f) => [f.name, f] as const))(
    "%s is refused for a malformed token too",
    async (_name, call) => {
      const { status } = await rpcJson(call.name, call.args(MALFORMED_TOKEN));
      expect(isPortalRefusal(status), `responded ${status}`).toBe(true);
    },
    20_000,
  );

  it("does not leak data when the token is omitted entirely", async () => {
    const { status } = await rpcJson("portal_customer_get", {});
    expect(status).not.toBe(200);
  }, 20_000);
});

suite("portal-adjacent privileged surfaces stay closed (live)", () => {
  it.each(PORTAL_FORBIDDEN_FUNCTIONS.map((f) => [f.name, f] as const))(
    "anon cannot call %s",
    async (_name, call) => {
      const res = await rpc(call.name, call.args(UNKNOWN_TOKEN));
      expect(res.ok, `responded ${res.status}`).toBe(false);
      expect(isPortalRefusal(res.status)).toBe(true);
    },
    20_000,
  );

  it.each(PORTAL_BACKING_TABLES.map((t) => [t] as const))(
    "anon cannot read %s directly",
    async (table) => {
      const res = await fetch(`${URL_}/rest/v1/${table}?select=*&limit=1`, { headers });
      const rows = res.ok ? await res.json() : null;
      // Either the request is refused outright, or RLS returns an empty set —
      // never another customer's rows.
      expect(!res.ok || (Array.isArray(rows) && rows.length === 0)).toBe(true);
    },
    20_000,
  );

  it.each(PORTAL_BACKING_TABLES.map((t) => [t] as const))(
    "anon cannot write to %s directly",
    async (table) => {
      const res = await fetch(`${URL_}/rest/v1/${table}`, {
        method: "POST",
        headers,
        body: JSON.stringify({ id: FOREIGN_ID }),
      });
      expect(res.ok, `responded ${res.status}`).toBe(false);
    },
    20_000,
  );
});

