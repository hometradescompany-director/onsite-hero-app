// Atlas Home — spatial map interaction suite.
//
// These tests assert real browser input behaviour (held drags, pointer
// interruption, wheel zoom, keyboard activation) against the camera state the
// map actually persists, not against the parallax layer or any derived label.
import { test, expect, type Page } from "@playwright/test";
import { signInAs, gotoSettled } from "./fixtures/auth";

const CAMERA_KEY = "atlas.spatial-camera.v1";

interface Camera {
  zoom: number;
  x: number;
  y: number;
  selectedId: string | null;
}

/** The camera the map itself wrote. Single source of truth for these tests. */
async function camera(page: Page): Promise<Camera> {
  return page.evaluate((key) => {
    const raw = window.sessionStorage.getItem(key);
    const c = raw ? JSON.parse(raw) : {};
    return { zoom: c.zoom ?? 1, x: c.x ?? 0, y: c.y ?? 0, selectedId: c.selectedId ?? null };
  }, CAMERA_KEY);
}

async function openMap(page: Page) {
  await gotoSettled(page, "/atlas?view=spatial");
  const stage = page.getByTestId("atlas-spatial-stage");
  await expect(stage).toBeVisible();
  // Start every scenario from the documented default geometry.
  await page.getByRole("button", { name: "Reset view" }).click();
  return stage;
}

/**
 * A point inside the stage that is also inside the viewport. The stage is
 * square and can be taller than the window, so its geometric centre is not
 * always a place the mouse can actually be.
 */
async function stageCentre(page: Page) {
  const box = await page.getByTestId("atlas-spatial-stage").boundingBox();
  if (!box) throw new Error("spatial stage has no box");
  const vh = page.viewportSize()?.height ?? 900;
  const maxY = Math.min(box.y + box.height - 40, vh - 40);
  const y = Math.min(box.y + box.height / 2, maxY);
  return { x: box.x + box.width / 2, y, box };
}


test.describe("Atlas Home spatial map", () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, ["admin"]);
  });

  test("held drag pans while held and stops on release", async ({ page }) => {
    await openMap(page);
    const c = await stageCentre(page);

    await page.mouse.move(c.x, c.y);
    await page.mouse.down();
    await page.mouse.move(c.x + 60, c.y + 30, { steps: 6 });
    const during = await camera(page);
    expect(during.x).not.toBe(0);

    await page.mouse.move(c.x + 120, c.y + 60, { steps: 6 });
    const later = await camera(page);
    expect(Math.abs(later.x)).toBeGreaterThan(Math.abs(during.x));

    await page.mouse.up();
    const atRelease = await camera(page);
    await page.mouse.move(c.x + 260, c.y + 200, { steps: 6 });
    const afterRelease = await camera(page);
    expect(afterRelease).toEqual(atRelease);
  });

  test("pointerleave during a drag ends the drag", async ({ page }) => {
    await openMap(page);
    const c = await stageCentre(page);
    const box = c.box;
    const startX = c.x;
    const startY = c.y;


    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 40, startY + 40, { steps: 4 });
    // Leave the stage entirely while still pressed.
    await page.mouse.move(box.x - 40, startY, { steps: 6 });
    const left = await camera(page);
    await page.mouse.up();

    await page.mouse.move(startX, startY, { steps: 4 });
    await page.mouse.move(startX + 200, startY + 200, { steps: 6 });
    expect(await camera(page)).toEqual(left);
  });

  test("a real pointercancel terminates the drag", async ({ page }) => {
    // Record pointercancel from the page itself, so the test proves the browser
    // really emitted one rather than assuming CDP produced it.
    await page.addInitScript(() => {
      (window as unknown as { __cancels: number }).__cancels = 0;
      window.addEventListener(
        "pointercancel",
        () => {
          (window as unknown as { __cancels: number }).__cancels += 1;
        },
        true,
      );
    });
    await openMap(page);
    const c = await stageCentre(page);
    const before = await camera(page);

    // Genuine browser-originated touch input via CDP — not a synthetic
    // dispatchEvent. touchCancel makes Chromium emit a real pointercancel.
    const cdp = await page.context().newCDPSession(page);
    const point = (x: number, y: number) => [{ x, y, id: 1, radiusX: 4, radiusY: 4, force: 1 }];

    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: point(c.x, c.y),
    });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: point(c.x + 70, c.y + 50),
    });
    const during = await camera(page);
    expect(during.x).not.toBe(before.x);

    await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
    const cancelled = await camera(page);
    expect(
      await page.evaluate(() => (window as unknown as { __cancels: number }).__cancels),
    ).toBeGreaterThan(0);

    // Motion after the cancel must not pan: the drag is over. A fresh touch
    // sequence that only moves proves the old drag state was released, because
    // the pan it produces is measured from this new press, not the old one.
    await page.mouse.move(c.x + 300, c.y + 260, { steps: 5 });
    expect(await camera(page)).toEqual(cancelled);

    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: point(c.x, c.y),
    });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    expect(await camera(page)).toMatchObject({ x: cancelled.x, y: cancelled.y });
  });


  test("wheel zoom changes zoom and respects the clamps", async ({ page }) => {
    await openMap(page);
    const c = await stageCentre(page);
    await page.mouse.move(c.x, c.y);

    await page.mouse.wheel(0, -300);
    const zoomedIn = await camera(page);
    expect(zoomedIn.zoom).toBeGreaterThan(1);

    for (let i = 0; i < 14; i += 1) await page.mouse.wheel(0, -600);
    expect((await camera(page)).zoom).toBeCloseTo(5, 5);

    for (let i = 0; i < 30; i += 1) await page.mouse.wheel(0, 600);
    expect((await camera(page)).zoom).toBeCloseTo(0.5, 5);
  });

  test("zoom buttons change zoom symmetrically and reset restores default", async ({ page }) => {
    await openMap(page);
    expect(await camera(page)).toMatchObject({ zoom: 1, x: 0, y: 0 });

    await page.getByRole("button", { name: "Zoom in" }).click();
    const zin = await camera(page);
    expect(zin.zoom).toBeCloseTo(1.3, 5);

    await page.getByRole("button", { name: "Zoom out" }).click();
    const zout = await camera(page);
    expect(zout.zoom).toBeCloseTo(1, 5);
    expect(zout.x).toBeCloseTo(0, 5);
    expect(zout.y).toBeCloseTo(0, 5);

    // Reset returns geometry only; the layer set must be untouched.
    const layersBefore = await page.evaluate(
      (k) => JSON.stringify(JSON.parse(window.sessionStorage.getItem(k) ?? "{}").layers ?? null),
      CAMERA_KEY,
    );
    await page.getByRole("button", { name: "Zoom in" }).click();
    await page.getByRole("button", { name: "Reset view" }).click();
    expect(await camera(page)).toMatchObject({ zoom: 1, x: 0, y: 0 });
    const layersAfter = await page.evaluate(
      (k) => JSON.stringify(JSON.parse(window.sessionStorage.getItem(k) ?? "{}").layers ?? null),
      CAMERA_KEY,
    );
    expect(layersAfter).toBe(layersBefore);
  });

  test("double-clicking a body focuses it and leaves no stale drag", async ({ page }) => {
    await openMap(page);
    const body = page.locator("[data-atlas-body]").first();
    await body.dblclick();

    const focused = await camera(page);
    expect(focused.zoom).toBeGreaterThan(1);

    const c = await stageCentre(page);
    await page.mouse.move(c.x + 200, c.y + 160, { steps: 6 });
    expect(await camera(page)).toEqual(focused);
  });

  test("Space activates the focused body exactly as Enter does", async ({ page }) => {
    const stage = await openMap(page);

    // Focus the map itself, not a camera button inside it: map shortcuts
    // belong to the map and must not fire from a nested control.
    const map = stage.getByRole("listbox");
    await map.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("atlas-spatial-drawer")).toBeVisible();
    const viaEnter = (await camera(page)).selectedId;
    expect(viaEnter).not.toBeNull();

    await map.focus();
    await page.keyboard.press("Escape"); // closes the drawer
    await expect(page.getByTestId("atlas-spatial-drawer")).toHaveCount(0);

    await map.focus();
    await page.keyboard.press(" ");
    await expect(page.getByTestId("atlas-spatial-drawer")).toBeVisible();
    expect((await camera(page)).selectedId).toBe(viaEnter);
  });

  test("tapping a body selects it and never leaves the map panning", async ({ page }) => {
    await openMap(page);
    const body = page.locator("[data-atlas-body]").first();
    await body.click();
    await expect(page.getByTestId("atlas-spatial-drawer")).toBeVisible();

    const after = await camera(page);
    const c = await stageCentre(page);
    await page.mouse.move(c.x + 180, c.y + 120, { steps: 6 });
    expect(await camera(page)).toEqual(after);
  });

  test("overlays keep re-observing while the page stays mounted", async ({ page }) => {
    await gotoSettled(page, "/atlas?view=spatial");
    const pulse = page.getByTestId("atlas-observation-pulse");
    await expect(pulse).toBeVisible();
    await expect(pulse).toContainText(/re-observed/i);

    await page.getByTestId("atlas-observe-now").click();
    await expect(pulse).toContainText(/just now/i);
  });

  test("a runtime observation repaints overlays without a reload", async ({ page }) => {
    await gotoSettled(page, "/atlas?view=spatial");
    const stage = page.getByTestId("atlas-spatial-stage");
    await expect(stage).toBeVisible();

    const target = page.locator("[data-atlas-body]").first();
    const id = (await target.getAttribute("data-atlas-body"))!;
    const toneBefore = await target.getAttribute("data-tone");
    const revBefore = await page
      .getByTestId("atlas-observation-pulse")
      .getAttribute("data-revision");

    // Record a genuine runtime observation through the app's own bus.
    await page.evaluate((objectId) => {
      (
        window as unknown as {
          __atlasObservation: { record: (o: unknown) => void };
        }
      ).__atlasObservation.record({
        id: "e2e:probe",
        objectId,
        standing: "known-not-registered",
        source: "e2e heartbeat probe",
        signal: {
          label: "heartbeat degraded",
          detail: "probe failed twice",
          tone: "attention",
          basis: "runtime health probe",
        },
      });
    }, id);

    // The mounted map must repaint: tone, the containment edge and the pulse.
    await expect(target).toHaveAttribute("data-tone", "attention");
    expect(toneBefore).not.toBe("attention");
    await expect(page.locator(`[data-atlas-edge][data-strained="true"]`)).not.toHaveCount(0);
    await expect(page.getByTestId("atlas-observation-pulse")).not.toHaveAttribute(
      "data-revision",
      revBefore!,
    );
    await expect(page.getByTestId("atlas-observation-pulse")).toContainText(/last change/i);

    // Withdrawing the observation restores the prior overlay, live.
    await page.evaluate(() =>
      (
        window as unknown as { __atlasObservation: { clear: (id: string) => void } }
      ).__atlasObservation.clear("e2e:probe"),
    );
    await expect(target).toHaveAttribute("data-tone", toneBefore ?? "none");
  });

  test("a live observation never disturbs the camera you set", async ({ page }) => {
    await openMap(page);
    const c = await stageCentre(page);
    await page.mouse.move(c.x, c.y);
    await page.mouse.down();
    await page.mouse.move(c.x + 90, c.y + 60, { steps: 6 });
    await page.mouse.up();
    const panned = await camera(page);

    const id = (await page.locator("[data-atlas-body]").first().getAttribute("data-atlas-body"))!;
    await page.evaluate((objectId) => {
      (
        window as unknown as { __atlasObservation: { record: (o: unknown) => void } }
      ).__atlasObservation.record({
        id: "e2e:camera",
        objectId,
        source: "e2e probe",
        signal: {
          label: "observed",
          detail: "live",
          tone: "attention",
          basis: "runtime health probe",
        },
      });
    }, id);

    await expect(page.locator(`[data-atlas-body="${id}"]`)).toHaveAttribute(
      "data-tone",
      "attention",
    );
    // Re-projection must not snap the view back to the restored camera.
    expect(await camera(page)).toMatchObject({ x: panned.x, y: panned.y, zoom: panned.zoom });
  });

  test("the inspector explains why an unreachable feature has no route", async ({ page }) => {
    await openMap(page);
    // Bodies announce reachability in their label, so the test picks a genuinely
    // unreachable one rather than clicking blindly through the map.
    const unreachable = page.locator('[data-atlas-body][aria-label*="no reachable surface"]');
    const count = await unreachable.count();
    expect(count, "the map declares no unreachable body to inspect").toBeGreaterThan(0);

    await unreachable.first().click({ force: true });
    const drawer = page.getByTestId("atlas-spatial-drawer");
    await expect(drawer).toBeVisible();

    const empty = page.getByTestId("atlas-no-surface");
    await expect(empty).toBeVisible();
    await expect(empty).toContainText(/No navigable surface declared/i);
    await expect(empty).toContainText(/will not invent a route to it/i);
    await expect(empty).toContainText(/declared by/i);
    // Never a dead link beside the explanation.
    await expect(drawer.getByRole("link")).toHaveCount(0);
  });

});


test.describe("Atlas chrome on iPhone-sized viewports", () => {
  const SIZES = [
    { name: "iPhone SE", width: 320, height: 568 },
    { name: "iPhone SE 3", width: 375, height: 667 },
    { name: "iPhone 14", width: 390, height: 844 },
    { name: "iPhone 14 Pro Max", width: 430, height: 932 },
  ];

  for (const size of SIZES) {
    test(`header and map controls fit at ${size.name} (${size.width}px)`, async ({ page }) => {
      await signInAs(page, ["admin"]);
      await page.setViewportSize({ width: size.width, height: size.height });
      await gotoSettled(page, "/atlas?view=spatial");
      await expect(page.getByTestId("atlas-spatial-stage")).toBeVisible();

      // Nothing may push the document wider than the viewport.
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth).toBeLessThanOrEqual(size.width);

      // Every header control must be fully inside the viewport.
      for (const label of ["Search Atlas", "Notifications", "Quick create"]) {
        const box = await page.getByRole("button", { name: label }).boundingBox();
        expect(box, `${label} has no box`).not.toBeNull();
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(size.width + 0.5);
      }

      // All five map camera controls must be reachable, not clipped.
      const controls = ["Zoom in", "Zoom out", "Reset view", "Layers and filters", "Keyboard shortcuts"];
      for (const label of controls) {
        const box = await page.getByRole("button", { name: label }).boundingBox();
        expect(box, `${label} has no box`).not.toBeNull();
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(size.width + 0.5);
        expect(box!.width).toBeGreaterThanOrEqual(28);
      }

      // The layers panel must not overflow the stage it floats above.
      await page.getByRole("button", { name: "Layers and filters" }).click();
      const panel = page.getByTestId("atlas-map-layers");
      await expect(panel).toBeVisible();
      const stageBox = (await page.getByTestId("atlas-spatial-stage").boundingBox())!;
      const panelBox = (await panel.boundingBox())!;
      expect(panelBox.x + panelBox.width).toBeLessThanOrEqual(stageBox.x + stageBox.width + 0.5);
    });
  }
});
