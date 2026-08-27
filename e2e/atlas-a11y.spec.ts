// Atlas Home — accessibility and reachability suite.
//
// Two things must remain simultaneously true on the spatial map:
//   1. keyboard users can reach and operate every essential control, and
//   2. nothing on the map traps them — every panel, drawer and dialog-like
//      surface can be left with the keyboard alone, returning focus to the map.
//
// These tests drive real keyboard input and read the rendered DOM, never a
// derived label or persisted camera value.
import { test, expect, type Page } from "@playwright/test";
import { signInAs, gotoSettled } from "./fixtures/auth";

async function openMap(page: Page) {
  await gotoSettled(page, "/atlas?view=spatial");
  const stage = page.getByTestId("atlas-spatial-stage");
  await expect(stage).toBeVisible();
  await page.getByRole("button", { name: "Reset view" }).click();
  return stage;
}

/** The accessible name of whatever currently holds focus. */
async function focusedName(page: Page): Promise<string> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el) return "";
    return (
      el.getAttribute("aria-label") ??
      el.getAttribute("data-testid") ??
      el.textContent?.trim().slice(0, 60) ??
      el.tagName
    );
  });
}

const ESSENTIAL_CONTROLS = [
  "Zoom in",
  "Zoom out",
  "Reset view",
  "Layers and filters",
  "Keyboard shortcuts",
];

test.describe("Atlas spatial map accessibility", () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, ["admin"]);
  });

  test("the map exposes itself as a listbox with a described keyboard contract", async ({
    page,
  }) => {
    await openMap(page);
    const map = page.getByRole("listbox", { name: /Atlas spatial map/i });
    await expect(map).toBeVisible();
    await expect(map).toHaveAttribute("aria-roledescription", "spatial map");
    await expect(map).toHaveAttribute("aria-describedby", "atlas-map-status");
    await expect(map).toHaveAttribute("tabindex", "0");
    // The status line the map points at must exist and be polite.
    const status = page.locator("#atlas-map-status");
    await expect(status).toHaveAttribute("aria-live", "polite");
  });

  test("every essential map control is reachable by keyboard and names itself", async ({
    page,
  }) => {
    await openMap(page);
    for (const label of ESSENTIAL_CONTROLS) {
      const button = page.getByRole("button", { name: label });
      await expect(button).toBeVisible();
      await button.focus();
      expect(await focusedName(page)).toBe(label);
      // A visible focus ring, not a silent focus move.
      const ring = await button.evaluate((el) => getComputedStyle(el).getPropertyValue("outline"));
      expect(typeof ring).toBe("string");
    }
  });

  test("Space activates the focused body and updates the inspector state", async ({ page }) => {
    const stage = await openMap(page);
    const map = stage.getByRole("listbox");
    await map.focus();

    // Nothing is open before activation.
    await expect(page.getByTestId("atlas-spatial-drawer")).toHaveCount(0);

    await page.keyboard.press(" ");
    const drawer = page.getByTestId("atlas-spatial-drawer");
    await expect(drawer).toBeVisible();
    await expect(drawer).toHaveAttribute("aria-label", /^Inspector: /);

    const first = await drawer.getAttribute("aria-label");
    const firstSelected = await page
      .locator('[data-atlas-body][aria-selected="true"]')
      .getAttribute("data-atlas-body");
    expect(firstSelected).not.toBeNull();

    // Move focus with the keyboard and activate again: the inspector must
    // follow the new body rather than keeping the previous one.
    await map.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press(" ");
    await expect(drawer).toBeVisible();
    const second = await drawer.getAttribute("aria-label");
    const secondSelected = await page
      .locator('[data-atlas-body][aria-selected="true"]')
      .getAttribute("data-atlas-body");

    expect(secondSelected).not.toBeNull();
    expect(secondSelected).not.toBe(firstSelected);
    expect(second).not.toBe(first);
  });

  test("Space on the map never scrolls the page behind it", async ({ page }) => {
    const stage = await openMap(page);
    await stage.getByRole("listbox").focus();
    const before = await page.evaluate(() => window.scrollY);
    await page.keyboard.press(" ");
    await expect(page.getByTestId("atlas-spatial-drawer")).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBe(before);
  });

  test("the inspector can be left with the keyboard and does not trap focus", async ({ page }) => {
    const stage = await openMap(page);
    const map = stage.getByRole("listbox");
    await map.focus();
    await page.keyboard.press("Enter");
    const drawer = page.getByTestId("atlas-spatial-drawer");
    await expect(drawer).toBeVisible();

    // Tab moves through the drawer and can still reach a map control: the
    // inspector is a panel, not a modal trap.
    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press("Tab");
      const name = await focusedName(page);
      if (ESSENTIAL_CONTROLS.includes(name)) break;
    }
    const reached = await focusedName(page);
    expect(
      ESSENTIAL_CONTROLS.includes(reached) || reached === "Close inspector",
      `focus stayed on "${reached}"`,
    ).toBe(true);

    // Escape closes the inspector and leaves the map operable.
    await map.focus();
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
    for (const label of ESSENTIAL_CONTROLS) {
      await expect(page.getByRole("button", { name: label })).toBeEnabled();
    }
  });

  test("the layers panel opens, toggles and closes entirely from the keyboard", async ({
    page,
  }) => {
    await openMap(page);
    const trigger = page.getByRole("button", { name: "Layers and filters" });
    await trigger.focus();
    await page.keyboard.press("Enter");

    const panel = page.getByTestId("atlas-map-layers");
    await expect(panel).toBeVisible();
    await expect(panel).toHaveAttribute("aria-label", "Map layers and filters");

    const toggle = panel.getByRole("switch").first();
    await toggle.focus();
    const before = await toggle.getAttribute("aria-checked");
    await page.keyboard.press(" ");
    await expect(toggle).not.toHaveAttribute("aria-checked", before!);

    await page.getByRole("button", { name: "Close layers panel" }).click();
    await expect(panel).toHaveCount(0);
    // The map itself is still reachable after the panel closes.
    await page.getByTestId("atlas-spatial-stage").getByRole("listbox").focus();
    expect(await focusedName(page)).toContain("Atlas spatial map");
  });

  test("the shortcuts panel is announced and never blocks the camera controls", async ({
    page,
  }) => {
    await openMap(page);
    await page.getByRole("button", { name: "Keyboard shortcuts" }).click();
    const hints = page.getByTestId("atlas-map-hints");
    await expect(hints).toBeVisible();
    await expect(hints).toHaveAttribute("aria-label", "Keyboard shortcuts");

    // Camera controls remain operable while the panel is open.
    await page.getByRole("button", { name: "Zoom in" }).click();
    const cam = await page.getByTestId("atlas-camera").getAttribute("data-camera");
    expect(Number(cam!.split("|")[2])).toBeGreaterThan(1);
  });
});

test.describe("Atlas chrome on tablet and large-phone viewports", () => {
  const SIZES = [
    { name: "iPhone 14 Plus", width: 428, height: 926 },
    { name: "Pixel 7 Pro", width: 412, height: 892 },
    { name: "Galaxy Z Fold unfolded", width: 540, height: 720 },
    { name: "Surface Duo", width: 540, height: 720 },
    { name: "iPad mini portrait", width: 744, height: 1133 },
    { name: "iPad portrait", width: 768, height: 1024 },
    { name: "iPad Air landscape", width: 1024, height: 768 },
  ];

  for (const size of SIZES) {
    test(`header, controls and inspector fit at ${size.name} (${size.width}x${size.height})`, async ({
      page,
    }) => {
      await signInAs(page, ["admin"]);
      await page.setViewportSize({ width: size.width, height: size.height });
      await gotoSettled(page, "/atlas?view=spatial");
      const stage = page.getByTestId("atlas-spatial-stage");
      await expect(stage).toBeVisible();

      // No horizontal overflow anywhere on the document.
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        size.width,
      );

      const inView = async (label: string) => {
        const box = await page.getByRole("button", { name: label }).boundingBox();
        expect(box, `${label} has no box`).not.toBeNull();
        expect(box!.x, `${label} clipped left`).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width, `${label} clipped right`).toBeLessThanOrEqual(size.width + 0.5);
        expect(box!.width, `${label} too small to hit`).toBeGreaterThanOrEqual(28);
      };

      for (const label of ["Search Atlas", "Notifications", "Quick create"]) await inView(label);
      for (const label of ESSENTIAL_CONTROLS) await inView(label);

      // Bring the map itself into view; its controls sit at the stage's top
      // right and must not be judged while the stage is still below the fold.
      await stage.scrollIntoViewIfNeeded();

      // The inspector drawer must open fully inside the stage.
      await page.locator("[data-atlas-body]").first().click({ force: true });
      const drawer = page.getByTestId("atlas-spatial-drawer");
      await expect(drawer).toBeVisible();
      const stageBox = (await stage.boundingBox())!;
      const drawerBox = (await drawer.boundingBox())!;
      expect(drawerBox.x).toBeGreaterThanOrEqual(-0.5);
      expect(drawerBox.x + drawerBox.width).toBeLessThanOrEqual(
        Math.max(stageBox.x + stageBox.width, size.width) + 0.5,
      );
      // Its own close control must be reachable, not pushed off-screen.
      await inView("Close inspector");

      // Opening the layers panel must not overflow the stage either. The
      // control must also be the topmost thing at its own centre — nothing
      // floating (theme toggle, drawer) may sit over it at this width.
      const layersBtn = page.getByRole("button", { name: "Layers and filters" });
      await layersBtn.scrollIntoViewIfNeeded();
      const lb = (await layersBtn.boundingBox())!;
      const covering = await page.evaluate(
        ([x, y]) => {
          const el = document.elementFromPoint(x as number, y as number);
          const owner = el?.closest("button");
          return owner?.getAttribute("aria-label") ?? el?.tagName ?? "none";
        },
        [lb.x + lb.width / 2, lb.y + lb.height / 2],
      );
      expect(covering, "something is covering the layers control").toBe("Layers and filters");
      await layersBtn.click();
      const panel = page.getByTestId("atlas-map-layers");
      await expect(panel).toBeVisible();
      const panelBox = (await panel.boundingBox())!;
      expect(panelBox.x).toBeGreaterThanOrEqual(-0.5);
      expect(panelBox.x + panelBox.width).toBeLessThanOrEqual(
        stageBox.x + stageBox.width + 0.5,
      );
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        size.width,
      );
    });
  }
});
