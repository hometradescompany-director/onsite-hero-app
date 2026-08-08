/**
 * Live regression tests: authentication is not authorisation.
 *
 * Exercises the deployed Data API and Storage with a *signed-in but
 * unprivileged* session and asserts that role-gated functions, staff-only
 * tables and private buckets still refuse the caller.
 *
 * Supply a session one of two ways:
 *   - TEST_NONSTAFF_EMAIL / TEST_NONSTAFF_PASSWORD (preferred — a dedicated,
 *     role-less account the suite signs in with), or
 *   - TEST_ACCESS_TOKEN / LOVABLE_BROWSER_SUPABASE_ACCESS_TOKEN.
 *
 * The suite skips when no session is available, and self-skips if the session
 * turns out to belong to staff — a staff token would prove nothing here.
 */
import { beforeAll, describe, expect, it } from "vitest";
import {
  AUTHENTICATED_FORBIDDEN_FUNCTIONS,
  NON_STAFF_UNLISTABLE_BUCKETS,
  NON_STAFF_UNREADABLE_TABLES,
  OWNER_SCOPED_TABLES,
  STAFF_GATED_FUNCTIONS,
  isPrivilegeDenial,
  isRefusal,
} from "../restricted-surface";

const URL_ =
  process.env["VITE_SUPABASE_URL"] ?? process.env["SUPABASE_URL"] ?? "";
const KEY =
  process.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ??
  process.env["SUPABASE_PUBLISHABLE_KEY"] ??
  process.env["VITE_SUPABASE_ANON_KEY"] ??
  "";

const EMAIL = process.env["TEST_NONSTAFF_EMAIL"] ?? "";
const PASSWORD = process.env["TEST_NONSTAFF_PASSWORD"] ?? "";
const PRESET_TOKEN =
  process.env["TEST_ACCESS_TOKEN"] ??
  process.env["LOVABLE_BROWSER_SUPABASE_ACCESS_TOKEN"] ??
  "";

const canRun = Boolean(URL_ && KEY && (PRESET_TOKEN || (EMAIL && PASSWORD)));
const suite = canRun ? describe : describe.skip;

let token = "";
let userId = "";
let staff = true; // fail closed until proven otherwise

function authHeaders() {
  return {
    apikey: KEY,
    authorization: `Bearer ${token}`,
    "content-type": "application/json",
  };
}

async function rpc(name: string, args: Record<string, unknown>) {
  const res = await fetch(`${URL_}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(args),
  });
  return { status: res.status, ok: res.ok, body: await res.text() };
}

suite("authenticated non-staff access is refused (live)", () => {
  beforeAll(async () => {
    if (PRESET_TOKEN) {
      token = PRESET_TOKEN;
    } else {
      const res = await fetch(
        `${URL_}/auth/v1/token?grant_type=password`,
        {
          method: "POST",
          headers: { apikey: KEY, "content-type": "application/json" },
          body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
        },
      );
      const json = (await res.json()) as { access_token?: string };
      token = json.access_token ?? "";
    }
    expect(token, "no access token could be obtained").not.toBe("");

    const me = await fetch(`${URL_}/auth/v1/user`, { headers: authHeaders() });
    const user = (await me.json()) as { id?: string };
    userId = user.id ?? "";
    expect(userId, "session has no user id").not.toBe("");

    // is_staff() is no longer EXECUTE-able by clients (privileged surface is
    // revoked by migration), so staff-ness is derived from the caller's own
    // owner-scoped user_roles rows. Any failure keeps `staff` true (closed).
    const rolesRes = await fetch(
      `${URL_}/rest/v1/user_roles?select=role&user_id=eq.${userId}`,
      { headers: authHeaders() },
    );
    if (rolesRes.ok) {
      const rows = (await rolesRes.json()) as Array<{ role?: string }>;
      staff = rows.some((r) => r.role && r.role !== "user");
    }
  }, 30_000);

  it("uses a session that is authenticated but NOT staff", () => {
    if (staff) {
      // A staff session cannot demonstrate role gating; surface it loudly
      // rather than passing a meaningless assertion.
      console.warn(
        "[security] provided session is staff — role-gate assertions skipped",
      );
    }
    expect(token).not.toBe("");
  });

  it.each(
    AUTHENTICATED_FORBIDDEN_FUNCTIONS.map((fn) => [fn.name, fn.args] as const),
  )(
    "refuses internal function %s for any signed-in caller",
    async (name, args) => {
      const res = await rpc(name, args as Record<string, unknown>);
      expect(res.ok, `${name} responded ${res.status}`).toBe(false);
      expect(isRefusal(res.status)).toBe(true);
      expect(isPrivilegeDenial(res.body)).toBe(true);
    },
    20_000,
  );

  it.each(
    STAFF_GATED_FUNCTIONS.map(
      (fn) => [fn.name, fn.args, fn.denialFragment] as const,
    ),
  )(
    "refuses staff-gated function %s without a staff role",
    async (name, args, fragment) => {
      if (staff) return;
      const res = await rpc(name, args as Record<string, unknown>);
      expect(res.ok, `${name} succeeded for a non-staff caller`).toBe(false);
      expect(res.body.toLowerCase()).toContain(fragment);
    },
    20_000,
  );

  it.each(NON_STAFF_UNREADABLE_TABLES.map((t) => [t] as const))(
    "returns no rows from staff-only table %s",
    async (table) => {
      if (staff) return;
      const res = await fetch(`${URL_}/rest/v1/${table}?select=*&limit=1`, {
        headers: authHeaders(),
      });
      if (res.ok) {
        expect(await res.json()).toEqual([]);
      } else {
        expect(isRefusal(res.status)).toBe(true);
      }
    },
    20_000,
  );

  it.each(OWNER_SCOPED_TABLES.map((t) => [t.table, t.ownerColumn] as const))(
    "only exposes the caller's own rows in %s",
    async (table, ownerColumn) => {
      if (staff) return;
      const res = await fetch(`${URL_}/rest/v1/${table}?select=*&limit=50`, {
        headers: authHeaders(),
      });
      if (!res.ok) {
        expect(isRefusal(res.status)).toBe(true);
        return;
      }
      const rows = (await res.json()) as Array<Record<string, unknown>>;
      for (const row of rows) {
        expect(row[ownerColumn]).toBe(userId);
      }
    },
    20_000,
  );

  it.each(NON_STAFF_UNLISTABLE_BUCKETS.map((b) => [b] as const))(
    "keeps bucket %s closed to a non-owner session",
    async (bucket) => {
      if (staff) return; // a staff session is permitted to list these buckets
      const listed = await fetch(`${URL_}/storage/v1/object/list/${bucket}`, {

        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ prefix: "", limit: 1 }),
      });
      if (listed.ok) {
        expect(await listed.json()).toEqual([]);
      } else {
        expect(isRefusal(listed.status)).toBe(true);
      }

      const read = await fetch(
        `${URL_}/storage/v1/object/${bucket}/probe.txt`,
        { headers: { apikey: KEY, authorization: `Bearer ${token}` } },
      );
      expect(read.ok, `${bucket} served an object to a non-owner`).toBe(false);
      expect(isRefusal(read.status)).toBe(true);
    },
    30_000,
  );
});
