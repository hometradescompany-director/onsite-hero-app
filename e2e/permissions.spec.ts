import { test, expect } from "@playwright/test";
import { signInAs, signOut, isErrorSurface } from "./fixtures/auth";

// Permission enforcement is the load-bearing guarantee of the shell: the
// Atlas lenses read live registry state, so they must be unreachable without
// a staff role — from any entry point, including deep links.
const ATLAS_ROUTES = ["/atlas/hub", "/atlas/map", "/atlas/companions"];
const STAFF_ROUTES = ["/jobs", "/customers", "/quotes", "/more", "/more/registry"];

test.describe("permission enforcement", () => {
  for (const route of [...ATLAS_ROUTES, ...STAFF_ROUTES]) {
    test(`signed out: ${route} does not render staff content`, async ({ page }) => {
      await signOut(page);
      await page.goto(route);
      await page.waitForTimeout(800);
      const url = new URL(page.url()).pathname;
      const body = await page.locator("body").innerText();
      const gated = /sign in/i.test(body) || url.startsWith("/login") || url === "/";
      expect(
        gated,
        `expected ${route} to be gated when signed out, got ${url}`,
      ).toBe(true);
      expect(await isErrorSurface(page)).toBe(false);
    });
  }

  for (const route of ATLAS_ROUTES) {
    test(`customer role is redirected away from ${route}`, async ({ page }) => {
      await signInAs(page, ["customer"]);
      await page.goto(route);
      await page.waitForTimeout(1500);
      const url = new URL(page.url()).pathname;
      expect(url.startsWith("/atlas")).toBe(false);
      expect(url).toMatch(/^\/(portal|login)/);
    });

    test(`staff role reaches ${route}`, async ({ page }) => {
      await signInAs(page, ["tradie"]);
      await page.goto(route);
      await expect(page).toHaveURL(new RegExp(route.replace("/", "\\/")), {
        timeout: 15_000,
      });
      await expect(page.getByRole("link", { name: "Hub", exact: true }).first()).toBeVisible();
      expect(await isErrorSurface(page)).toBe(false);
    });
  }

  test("the portal is not reachable as a staff surface", async ({ page }) => {
    await signOut(page);
    await page.goto("/portal");
    await page.waitForTimeout(800);
    const body = await page.locator("body").innerText();
    expect(body.toLowerCase()).not.toContain("mission control");
    expect(await isErrorSurface(page)).toBe(false);
  });
});
