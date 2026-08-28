import { test, expect, type Locator } from "@playwright/test";
import { signInAs, gotoSettled, isErrorSurface } from "./fixtures/auth";

// The Saint Nick receipts lens is an inspection surface, not a conversational
// one. These tests guard that promise at both postures, plus the source
// registration state that must never read as "unknown".

const PHONE = { width: 402, height: 874 };
const MIN_TAP = 40;

async function expectTappable(locator: Locator, label: string) {
  const box = await locator.boundingBox();
  expect(box, `${label} should be visible`).not.toBeNull();
  expect(box!.height, `${label} height`).toBeGreaterThanOrEqual(MIN_TAP);
}

async function openReceipts(page: import("@playwright/test").Page) {
  await gotoSettled(page, "/atlas/holons");
  expect(await isErrorSurface(page)).toBe(false);
  await page.getByRole("button", { name: "Saint Nick receipts" }).click();
  await expect(page.getByTestId("wisdom-receipts")).toBeVisible();
}

test.describe("Saint Nick wisdom receipts lens", () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, ["admin"]);
  });

  test("renders at desktop with the authority statement", async ({ page }) => {
    await openReceipts(page);
    await expect(page.getByTestId("authority-statement")).toContainText(
      /Delivery is not activation/i,
    );
    await expect(page.getByText(/Wet-area callback pattern/)).toBeVisible();
  });

  test("renders at phone viewport with tappable controls", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await openReceipts(page);
    const plumber = page.getByRole("button", { name: /^Plumber · / });
    await expectTappable(plumber, "plumber receipt button");
    await expectTappable(page.getByRole("button", { name: "Saint Nick receipts" }), "receipts tab");
    expect(await page.evaluate(() => document.querySelectorAll('[tabindex]:not([tabindex="0"]):not([tabindex="-1"])').length)).toBe(0);
  });

  test("inspecting the plumber receipt shows provenance, standing and withholding", async ({
    page,
  }) => {
    await openReceipts(page);
    await page.getByRole("button", { name: /^Plumber · Accepted$/ }).click();
    const detail = page.getByTestId("receipt-detail-plumber");
    await expect(detail).toBeVisible();
    await expect(detail).toContainText("Standing: template");
    await expect(detail).toContainText("wet-area-callback-window");
    await expect(detail).toContainText(/observation · obs-wet-1/);
    await expect(detail).toContainText(/standing: inference/);
    await expect(detail.getByTestId("contradiction")).toContainText(/no clustering/);
    await expect(detail).toContainText(/lacks_capability/);
    // No conversational or advisory surface may open from an inspection.
    await expect(page.getByPlaceholder(/Ask/i)).toHaveCount(0);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("rejected and deferred reasons are visible", async ({ page }) => {
    await openReceipts(page);
    await page.getByRole("button", { name: /^Bookkeeper · Rejected with reason$/ }).click();
    await expect(page.getByTestId("receipt-detail-bookkeeper")).toContainText(
      /need a human reviewer/i,
    );
    await page
      .getByRole("button", { name: /Guttering Specialist · Deferred$/i })
      .click();
    await expect(
      page.getByTestId("receipt-detail-roof-plumber-guttering-specialist"),
    ).toContainText(/deferred opening/i);
  });

  test("the recovered fixture books are shown as not mounted", async ({ page }) => {
    await openReceipts(page);
    const source = page.getByTestId("source-registration");
    await expect(source).toContainText("recovered_external_not_mounted");
    await expect(source).toContainText("payload not mounted");
    await expect(source).toContainText("TBP-90D-2026-05-01");
    // The prior in-repo absence stays in the history, but it is no longer the state.
    await expect(source).toContainText("2026-08-28 · not_located");
    await expect(source).toContainText("2026-08-29 · recovered_external_not_mounted");
  });

  test("receipt buttons are keyboard operable", async ({ page }) => {
    await openReceipts(page);
    const plumber = page.getByRole("button", { name: /^Plumber · Accepted$/ });
    await plumber.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("receipt-detail-plumber")).toBeVisible();
    await expect(plumber).toHaveAttribute("aria-pressed", "true");
  });
});
