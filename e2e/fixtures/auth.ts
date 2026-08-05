// E2E auth harness.
//
// The suite must be able to assert permission enforcement without depending on
// a live Lovable Cloud session (CI has none, and real credentials must never
// land in the repo). So it drives the exact seams the app actually reads:
//
//   • the Supabase session in localStorage — what `getSession()` returns
//   • the `user_roles` table read — what decides staff vs customer
//
// Both are stubbed at the network/storage boundary, never by patching app
// code. The app under test is unmodified.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Page } from "@playwright/test";

export type Role = "admin" | "tradie" | "customer";

function readEnv(key: string): string {
  const fromProcess = process.env[key];
  if (fromProcess) return fromProcess;
  try {
    const raw = readFileSync(resolve(process.cwd(), ".env"), "utf8");
    const line = raw.split("\n").find((l) => l.trim().startsWith(`${key}=`));
    return line ? line.slice(line.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "") : "";
  } catch {
    return "";
  }
}

export const SUPABASE_URL = readEnv("VITE_SUPABASE_URL");

/** supabase-js persists under `sb-<project-ref>-auth-token`. */
export function storageKey(): string {
  const host = new URL(SUPABASE_URL).host;
  const ref = host.split(".")[0];
  return `sb-${ref}-auth-token`;
}

const TEST_USER_ID = "00000000-0000-4000-8000-0000000000e2";

/** A structurally valid, unsigned JWT. Never accepted by the real API — which
 *  is the point: every authorised read in these tests is explicitly stubbed. */
function fakeJwt(sub: string, expSeconds: number): string {
  const b64 = (o: unknown) =>
    Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${b64({ alg: "HS256", typ: "JWT" })}.${b64({
    sub,
    role: "authenticated",
    aud: "authenticated",
    exp: expSeconds,
  })}.e2e-not-a-real-signature`;
}

export function fakeSession(userId = TEST_USER_ID) {
  const expires_at = Math.floor(Date.now() / 1000) + 60 * 60;
  return {
    access_token: fakeJwt(userId, expires_at),
    refresh_token: "e2e-refresh-token",
    token_type: "bearer",
    expires_in: 3600,
    expires_at,
    user: {
      id: userId,
      aud: "authenticated",
      role: "authenticated",
      email: "e2e@example.test",
      app_metadata: { provider: "email" },
      user_metadata: {},
      created_at: new Date().toISOString(),
    },
  };
}

/**
 * Stub the two Supabase surfaces the shell depends on, for any origin.
 * `roles` of `null` means "no session at all".
 */
export async function stubSupabase(page: Page, roles: Role[] | null) {
  await page.route("**/auth/v1/token**", async (route) => {
    if (roles === null) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({ error: "invalid_grant", error_description: "Invalid login credentials" }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(fakeSession()),
    });
  });

  await page.route("**/auth/v1/user**", async (route) => {
    if (roles === null) {
      await route.fulfill({ status: 401, contentType: "application/json", body: "{}" });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(fakeSession().user),
    });
  });

  await page.route("**/auth/v1/logout**", (route) =>
    route.fulfill({ status: 204, body: "" }),
  );

  await page.route("**/rest/v1/user_roles**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify((roles ?? []).map((role) => ({ role }))),
    });
  });
}

/**
 * Put the app in a signed-in state for the given roles before the first
 * render, so route guards see the session on their first pass.
 */
export async function signInAs(page: Page, roles: Role[]) {
  await stubSupabase(page, roles);
  const key = storageKey();
  const session = fakeSession();
  await page.addInitScript(
    ([k, s]) => {
      try {
        window.localStorage.setItem(k as string, s as string);
      } catch {
        /* storage unavailable */
      }
    },
    [key, JSON.stringify(session)] as const,
  );
}

/** Explicitly signed out: no stored session, and every auth read fails. */
export async function signOut(page: Page) {
  await stubSupabase(page, null);
  const key = storageKey();
  await page.addInitScript((k) => {
    try {
      window.localStorage.removeItem(k as string);
    } catch {
      /* storage unavailable */
    }
  }, key);
}

/** True when the page rendered the root error boundary or 404 surface. */
export async function isErrorSurface(page: Page): Promise<boolean> {
  const body = (await page.locator("body").innerText()).toLowerCase();
  return (
    body.includes("something went wrong") ||
    body.includes("this page doesn't exist") ||
    body.includes("unexpected application error")
  );
}

/**
 * Navigate and wait until the client router has hydrated and the guard has
 * settled. Auth state resolves asynchronously (stored session -> role read),
 * so assertions taken on the first paint see a loading shell, not the truth.
 */
export async function gotoSettled(page: Page, url: string) {
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(300);
}
