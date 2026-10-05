import { test, expect } from "@playwright/test";
import { signOut, isErrorSurface } from "./fixtures/auth";

// The public front door must stand on its own: readable, indexable and
// navigable without a session. A signed-out visitor must never be bounced.
test.describe("public entry", () => {
  test.beforeEach(async ({ page }) => {
    await signOut(page);
  });

  test("renders the Atlas hero without a session and stays on /", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      /navigable collection of maps/i,
    );
    await page.waitForTimeout(1200); // any auth-driven redirect would fire by now
    expect(new URL(page.url()).pathname).toBe("/");
    expect(await isErrorSurface(page)).toBe(false);
  });

  test("exposes SEO metadata for the front door", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Atlas/i);
    const description = await page
      .locator('meta[name="description"]')
      .getAttribute("content");
    expect(description ?? "").not.toHaveLength(0);
    expect(
      await page.locator('meta[property="og:title"]').getAttribute("content"),
    ).toBeTruthy();
    await expect(page.locator("h1")).toHaveCount(1);
  });

  test("describes the three lenses", async ({ page }) => {
    await page.goto("/");
    for (const lens of ["Map", "Hub", "Companions"]) {
      await expect(page.getByRole("heading", { level: 2, name: lens })).toBeVisible();
    }
  });

  test("primary call to action sends a signed-out visitor to sign in", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /sign in to atlas/i }).first().click();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByLabel(/email/i).first()).toBeVisible();
  });

  // The provenance notice is a public, dated IP/architecture record. It must
  // render for a signed-out visitor with the exact reserved phrases present.
  test.describe("provenance notice", () => {
    test("renders the public provenance notice without a session", async ({ page }) => {
      await page.goto("/provenance");
      await expect(page).toHaveTitle(/Atlas/i);
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("h1")).toContainText(
        /Public Intellectual Property Reservation/i,
      );
      const body = await page.locator("body").innerText();
      expect(body).toContain("Holonata / Codex");
      expect(body).toContain("Hub Relations Syntax");
      expect(body).toContain("Contribute the learning. Retain the livelihood.");
      await page.waitForTimeout(1200);
      expect(await isErrorSurface(page)).toBe(false);
    });

    test("the front door footer links to the notice", async ({ page }) => {
      await page.goto("/");
      await page.getByRole("link", { name: "Architectural provenance" }).click();
      await expect(page).toHaveURL(/\/provenance/);
      expect(await isErrorSurface(page)).toBe(false);
    });
  });
});
