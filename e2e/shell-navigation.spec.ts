import { test, expect } from "@playwright/test";
import { signInAs, isErrorSurface, gotoSettled } from "./fixtures/auth";

test.describe("authenticated shell navigation", () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, ["admin"]);
  });

  test("the shell exposes all three lenses and switches between them", async ({ page }) => {
    await gotoSettled(page, "/atlas/hub");
    for (const lens of ["Map", "Hub", "Companions"]) {
      await expect(page.getByRole("link", { name: lens, exact: true }).first()).toBeVisible();
    }

    await page.getByRole("link", { name: "Map", exact: true }).first().click();
    await expect(page).toHaveURL(/\/atlas\/map/);
    await page.getByRole("link", { name: "Companions", exact: true }).first().click();
    await expect(page).toHaveURL(/\/atlas\/companions/);
    await page.getByRole("link", { name: "Hub", exact: true }).first().click();
    await expect(page).toHaveURL(/\/atlas\/hub/);
    expect(await isErrorSurface(page)).toBe(false);
  });

  test("shell chrome persists across lens switches", async ({ page }) => {
    await gotoSettled(page, "/atlas/hub");
    const search = page.getByRole("button", { name: /search everything/i });
    await expect(search).toBeVisible();
    await page.getByRole("link", { name: "Map", exact: true }).first().click();
    await expect(page).toHaveURL(/\/atlas\/map/);
    await expect(search).toBeVisible();
  });

  test("the selected entity survives lens switching and reload", async ({ page }) => {
    await page.goto(
      "/atlas/hub?selKind=registry&selId=job&selLabel=Job%20registry",
    );
    await expect(page.getByText(/active context/i)).toBeVisible();
    await expect(page.getByText("Job registry")).toBeVisible();

    await page.getByRole("link", { name: /view on map/i }).click();
    await expect(page).toHaveURL(/\/atlas\/map\?.*selId=job/);

    await page.reload();
    await expect(page).toHaveURL(/selId=job/);
    expect(await isErrorSurface(page)).toBe(false);
  });

  test("clearing the context removes it from the URL", async ({ page }) => {
    await page.goto(
      "/atlas/hub?selKind=registry&selId=job&selLabel=Job%20registry",
    );
    await page.getByRole("link", { name: /clear active context/i }).click();
    await expect(page.getByText(/active context/i)).toHaveCount(0);
    expect(page.url()).not.toContain("selId=job");
  });

  test("the command palette opens from the shell", async ({ page }) => {
    await gotoSettled(page, "/atlas/hub");
    await page.getByRole("button", { name: /search everything/i }).click();
    await expect(page.getByPlaceholder(/search/i).first()).toBeVisible();
  });

  test("legacy URLs resolve into the new lenses", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/atlas\/hub/, { timeout: 15_000 });

    await page.goto("/more/cosmos");
    await expect(page).toHaveURL(/\/atlas\/map/, { timeout: 15_000 });
  });

  test("mobile viewport keeps the lenses reachable in the bottom bar", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoSettled(page, "/atlas/hub");
    const nav = page.locator("nav").last();
    await expect(nav.getByRole("link", { name: "Map", exact: true })).toBeVisible();
    await expect(nav.getByRole("link", { name: "More", exact: true })).toBeVisible();
  });
});
