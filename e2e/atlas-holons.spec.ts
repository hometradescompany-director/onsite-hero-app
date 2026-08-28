import { test, expect } from "@playwright/test";
import { signInAs, gotoSettled, isErrorSurface } from "./fixtures/auth";

// The Holons lens replaced the published "Companions" surface. These tests
// guard the three externally visible promises of that succession: the
// canonical route renders, the historical route still resolves, and the
// historical name still finds the successor.

test.describe("Holons lens", () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, ["admin"]);
  });

  test("/atlas/holons renders the founding registry", async ({ page }) => {
    await gotoSettled(page, "/atlas/holons");
    expect(await isErrorSurface(page)).toBe(false);
    await expect(page.getByRole("heading", { name: "Holons", exact: true })).toBeVisible();
    await expect(page.getByText(/187 template identities across 12 sectors/i)).toBeVisible();
    await expect(page.getByLabel("Filter by sector")).toBeVisible();
    await expect(page.getByLabel("Filter by standing")).toBeVisible();
  });

  test("/atlas/companions redirects to /atlas/holons with 307", async ({ page }) => {
    const response = await page.goto("/atlas/companions", { waitUntil: "domcontentloaded" });
    const chain: number[] = [];
    let req = response?.request().redirectedFrom();
    while (req) {
      const r = await req.response();
      if (r) chain.push(r.status());
      req = req.redirectedFrom();
    }
    expect(chain, "expected a 307 in the redirect chain").toContain(307);
    expect(new URL(page.url()).pathname).toBe("/atlas/holons");
  });

  test("searching the historical name surfaces Holon templates", async ({ page }) => {
    await gotoSettled(page, "/atlas/holons");
    const search = page.getByLabel("Search Holon templates");
    await search.fill("plumb");
    await expect(page.getByRole("button", { name: /^Plumber —/ })).toBeVisible();

    // The command palette still answers to the historical name.
    await page.keyboard.press("Control+k");
    const palette = page.getByPlaceholder("Jump to anything… (⌘K)");
    await expect(palette).toBeVisible();
    await palette.fill("Companions");
    await expect(page.getByRole("option", { name: /Holons/ })).toBeVisible();
  });

  test("filters narrow to the first construction cohort without opening a persona", async ({
    page,
  }) => {
    await gotoSettled(page, "/atlas/holons");
    await page.getByRole("button", { name: /First construction cohort/ }).click();
    const cards = page.getByRole("button", { name: /template identity, no advisory authority/ });
    await expect(cards).toHaveCount(20);

    await cards.first().click();
    await expect(page.getByText(/Template standing\./)).toBeVisible();
    // No conversational surface may open from a template.
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByPlaceholder(/Ask/i)).toHaveCount(0);
  });
});
