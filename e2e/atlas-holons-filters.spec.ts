import { test, expect, type Page } from "./harness";
import { signInForHolons } from "./fixtures/holons";
import { gotoSettled } from "./fixtures/auth";
import {
  FIRST_COMMERCIAL_COHORT_KEYS,
  HOLON_SECTORS,
  HOLON_TEMPLATES,
} from "../src/modules/holons";

// Filter arithmetic is asserted against the taxonomy itself, so a change to the
// seed changes the expectation in the same commit rather than silently drifting.

const CARD = /template identity, no advisory authority/;

function cards(page: Page) {
  return page.getByRole("button", { name: CARD });
}

/** No conversational surface may appear on any filtered view. */
async function expectNoPersonaChat(page: Page) {
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByPlaceholder(/Ask/i)).toHaveCount(0);
  await expect(page.getByText(/thinking…/i)).toHaveCount(0);
}

test.describe("Holons filters produce exact counts", () => {
  test.beforeEach(async ({ page }) => {
    await signInForHolons(page);
    await gotoSettled(page, "/atlas/holons");
  });

  test("unfiltered registry shows every template", async ({ page }) => {
    await expect(cards(page)).toHaveCount(HOLON_TEMPLATES.length);
    await expectNoPersonaChat(page);
  });

  test("every sector shows exactly its declared template count", async ({ page }) => {
    const select = page.getByLabel("Filter by sector");
    for (const sector of HOLON_SECTORS) {
      await select.selectOption(sector.id);
      await expect(cards(page), `sector ${sector.number}`).toHaveCount(sector.declaredCount);
    }
    await expectNoPersonaChat(page);
  });

  test("founding cohort filter shows exactly the first 20", async ({ page }) => {
    await page.getByRole("button", { name: /First construction cohort/ }).click();
    await expect(cards(page)).toHaveCount(FIRST_COMMERCIAL_COHORT_KEYS.length);
    expect(FIRST_COMMERCIAL_COHORT_KEYS.length).toBe(20);
    await expectNoPersonaChat(page);
  });

  test("standing filters match the taxonomy's standing distribution", async ({ page }) => {
    const standing = page.getByLabel("Filter by standing");
    const templateCount = HOLON_TEMPLATES.filter((t) => t.maturityState === "template").length;

    await standing.selectOption("template");
    await expect(cards(page)).toHaveCount(templateCount);

    // Nothing has been promoted, so every other standing is an empty view.
    for (const stage of ["advisory_entity", "delegated_bounded_agent"] as const) {
      await standing.selectOption(stage);
      await expect(cards(page)).toHaveCount(0);
      await expect(page.getByText(/No template matches that search/i)).toBeVisible();
    }
    await expectNoPersonaChat(page);
  });

  test("combined sector + cohort filter intersects rather than accumulating", async ({ page }) => {
    const cohortKeys = new Set<string>(FIRST_COMMERCIAL_COHORT_KEYS);
    const sector = HOLON_SECTORS[0]!;
    const expected = HOLON_TEMPLATES.filter(
      (t) => t.sector === sector.id && cohortKeys.has(t.identityKey),
    ).length;

    await page.getByLabel("Filter by sector").selectOption(sector.id);
    await page.getByRole("button", { name: /First construction cohort/ }).click();
    await expect(cards(page)).toHaveCount(expected);
    await expectNoPersonaChat(page);
  });

  test("inspecting a filtered template opens the inspector, not a persona", async ({ page }) => {
    await page.getByRole("button", { name: /First construction cohort/ }).click();
    await cards(page).first().click();
    await expect(page.getByText(/Template standing\./)).toBeVisible();
    await expectNoPersonaChat(page);
  });
});
