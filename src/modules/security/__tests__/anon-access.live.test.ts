/**
 * Live regression tests: exercise the deployed Data API and Storage with the
 * publishable (anon) key and assert that restricted functions, tables and
 * buckets still refuse unauthorized access.
 *
 * Skipped automatically when Supabase env vars are unavailable (e.g. offline
 * CI), so the suite never turns red for the wrong reason.
 */
import { describe, expect, it } from "vitest";
import {
  ANON_FORBIDDEN_FUNCTIONS,
  ANON_UNREADABLE_TABLES,
  PRIVATE_BUCKETS,
  isRefusal,
} from "../restricted-surface";

const URL_ =
  process.env["VITE_SUPABASE_URL"] ??
  process.env["SUPABASE_URL"] ??
  "";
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

suite("anonymous access is refused (live)", () => {
  it("still reaches the API (control)", async () => {
    // Control: proves the anon key is accepted, so refusals below are
    // authorization decisions and not connectivity or a bad key.
    const res = await fetch(`${URL_}/rest/v1/rpc/__no_such_function__`, {
      method: "POST",
      headers,
      body: "{}",
    });
    // PostgREST answers the request (routing + key accepted) and reports the
    // missing function rather than an infrastructure error.
    expect(res.status).toBeLessThan(500);
    expect(String(res.headers.get("content-type"))).toContain("json");
  }, 20_000);

  it.each(ANON_FORBIDDEN_FUNCTIONS.map((fn) => [fn.name, fn.args] as const))(
    "refuses privileged function %s",
    async (name, args) => {
      const res = await rpc(name, args as Record<string, unknown>);
      expect(res.ok, `${name} responded ${res.status}`).toBe(false);
      expect(isRefusal(res.status)).toBe(true);
    },
    20_000,
  );

  it.each(ANON_UNREADABLE_TABLES.map((t) => [t] as const))(
    "returns no rows from %s",
    async (table) => {
      const res = await fetch(`${URL_}/rest/v1/${table}?select=*&limit=1`, { headers });
      if (res.ok) {
        expect(await res.json()).toEqual([]);
      } else {
        expect(isRefusal(res.status)).toBe(true);
      }
    },
    20_000,
  );

  it.each(PRIVATE_BUCKETS.map((b) => [b] as const))(
    "keeps bucket %s private",
    async (bucket) => {
      const res = await fetch(`${URL_}/storage/v1/object/public/${bucket}/probe.txt`, {
        headers: { apikey: KEY },
      });
      expect(res.ok, `${bucket} served an object publicly`).toBe(false);
      expect(isRefusal(res.status)).toBe(true);
    },
    20_000,
  );

  it("refuses to list objects in private buckets", async () => {
    for (const bucket of PRIVATE_BUCKETS) {
      const res = await fetch(`${URL_}/storage/v1/object/list/${bucket}`, {
        method: "POST",
        headers,
        body: JSON.stringify({ prefix: "", limit: 1 }),
      });
      if (res.ok) {
        expect(await res.json()).toEqual([]);
      } else {
        expect(isRefusal(res.status)).toBe(true);
      }
    }
  }, 30_000);
});
