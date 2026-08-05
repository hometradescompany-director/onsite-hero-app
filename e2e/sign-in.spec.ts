import { test, expect } from "@playwright/test";
import { signOut, stubSupabase, signInAs, isErrorSurface, gotoSettled } from "./fixtures/auth";

test.describe("sign in", () => {
  test("rejects bad credentials and stays on the login page", async ({ page }) => {
    await signOut(page);
    await gotoSettled(page, "/login");
    await page.getByLabel(/email/i).first().fill("nobody@example.test");
    await page.getByLabel(/password/i).first().fill("wrong-password");
    await page.getByRole("button", { name: /sign in/i }).first().click();
    await page.waitForTimeout(1000);
    expect(new URL(page.url()).pathname).toBe("/login");
    expect(await isErrorSurface(page)).toBe(false);
  });

  test("a staff sign-in lands inside the Atlas shell", async ({ page }) => {
    await stubSupabase(page, ["admin"]);
    await gotoSettled(page, "/login");
    await page.getByLabel(/email/i).first().fill("e2e@example.test");
    await page.getByLabel(/password/i).first().fill("correct-horse");
    await page.getByRole("button", { name: /sign in/i }).first().click();
    await expect(page).toHaveURL(/\/(atlas|dashboard)/, { timeout: 15_000 });
    expect(await isErrorSurface(page)).toBe(false);
  });

  test("an already-signed-in staff member is not held on the login page", async ({ page }) => {
    await signInAs(page, ["tradie"]);
    await gotoSettled(page, "/login");
    await expect(page).not.toHaveURL(/\/login/, { timeout: 15_000 });
  });

  test("the front door reflects the session once signed in", async ({ page }) => {
    await signInAs(page, ["admin"]);
    await gotoSettled(page, "/");
    await expect(page.getByRole("link", { name: /enter atlas/i }).first()).toBeVisible({
      timeout: 15_000,
    });
  });
});
