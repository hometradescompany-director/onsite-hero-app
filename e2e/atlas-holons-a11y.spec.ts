import { test, expect, type Locator, type Page } from "./harness";
import { signInForHolons } from "./fixtures/holons";
import { gotoSettled, isErrorSurface } from "./fixtures/auth";

// One-handed Android portrait is the primary field posture for this lens, so
// the accessibility budget is asserted at a real phone viewport rather than the
// desktop default. The performance budget is deliberately generous: it exists
// to catch a regression of an order of magnitude, not to police jitter.

const PHONE = { width: 402, height: 874 };
const MIN_TAP = 40; // CSS px; 44 target with the layout's 2px rounding tolerance

async function expectTappable(locator: Locator, label: string) {
  const box = await locator.boundingBox();
  expect(box, `${label} has no box`).not.toBeNull();
  expect(box!.height, `${label} height`).toBeGreaterThanOrEqual(MIN_TAP);
  expect(box!.width, `${label} width`).toBeGreaterThanOrEqual(MIN_TAP);
}

async function measure(page: Page, path: string) {
  const start = Date.now();
  await gotoSettled(page, path);
  const settled = Date.now() - start;
  const nodes = await page.evaluate(() => document.querySelectorAll("*").length);
  return { settled, nodes };
}

test.describe("Holons mobile accessibility", () => {
  test.use({ viewport: PHONE });

  test.beforeEach(async ({ page }) => {
    await signInForHolons(page);
    await gotoSettled(page, "/atlas/holons");
  });

  test("primary controls clear a one-handed tap target at 402px", async ({ page }) => {
    await expectTappable(page.getByLabel("Search Holon templates"), "search");
    await expectTappable(page.getByLabel("Filter by sector"), "sector filter");
    await expectTappable(page.getByLabel("Filter by standing"), "standing filter");
    await expectTappable(
      page.getByRole("button", { name: /First construction cohort/ }),
      "cohort toggle",
    );
    await expectTappable(
      page.getByRole("button", { name: /Founding registry/ }),
      "registry tab",
    );
    await expectTappable(
      page.getByRole("button", { name: "Evidence-bearing records" }),
      "hall tab",
    );
  });

  test("controls carry accessible names and reflect their state", async ({ page }) => {
    const cohort = page.getByRole("button", { name: /First construction cohort/ });
    await expect(cohort).toHaveAttribute("aria-pressed", "false");
    await cohort.click();
    await expect(cohort).toHaveAttribute("aria-pressed", "true");

    const card = page.getByRole("button", { name: /template identity, no advisory authority/ });
    await expect(card.first()).toBeVisible();
  });

  test("the registry is reachable and operable by keyboard alone", async ({ page }) => {
    const search = page.getByLabel("Search Holon templates");
    await search.focus();
    await search.type("plumb");
    await expect(page.getByRole("button", { name: /^Plumber —/ })).toBeVisible();

    // Tab reaches the filters and the first card without a positive tabindex.
    expect(await page.locator("[tabindex]:not([tabindex='0']):not([tabindex='-1'])").count()).toBe(
      0,
    );

    await page.keyboard.press("Tab"); // sector
    await page.keyboard.press("Tab"); // standing
    await page.keyboard.press("Tab"); // cohort toggle
    await page.keyboard.press("Tab"); // first card
    const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
    expect(focused).toMatch(/template identity, no advisory authority/);

    // Enter opens the inspector, and its close control is keyboard reachable.
    await page.keyboard.press("Enter");
    await expect(page.getByText(/Template standing\./)).toBeVisible();
    await page.getByRole("button", { name: "Close template details" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText(/Template standing\./)).toHaveCount(0);
  });

  test("the inspector close control is a one-handed target", async ({ page }) => {
    await page.getByRole("button", { name: /template identity, no advisory authority/ }).first().click();
    await expectTappable(page.getByRole("button", { name: "Close template details" }), "close");
  });

  test("holons and the historical alias stay inside the performance budget", async ({ page }) => {
    const holons = await measure(page, "/atlas/holons");
    expect(await isErrorSurface(page)).toBe(false);
    expect(holons.settled, "/atlas/holons settle time").toBeLessThan(15_000);
    // 187 restrained cards plus the shell. A large jump means the registry
    // started rendering something heavier than a card.
    expect(holons.nodes, "/atlas/holons DOM nodes").toBeLessThan(3_500);

    const alias = await measure(page, "/atlas/companions");
    expect(new URL(page.url()).pathname).toBe("/atlas/holons");
    expect(alias.settled, "/atlas/companions settle time").toBeLessThan(15_000);
    expect(alias.nodes, "/atlas/companions DOM nodes").toBeLessThan(3_500);
  });
});
