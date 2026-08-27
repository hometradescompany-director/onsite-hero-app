// Atlas Home — camera-restore regression proof.
//
// The hazard: camera hydration must happen exactly once per mount. If the
// restore effect is ever made to depend on the projected model (knownIds,
// space, bodies), then any live observation re-projection would re-read
// sessionStorage and rewind the view the user is currently holding.
//
// This test reproduces the true failure condition — persisted storage lagging
// behind current in-memory UI state — by poisoning the persisted camera with
// conflicting values and then forcing a real model re-projection through the
// application's own observation channel. Every assertion reads the RENDERED
// DOM, never the poisoned storage.
//
// It fails loudly if anyone removes the one-time restore guard.
import { test, expect, type Page } from "@playwright/test";
import { signInAs, gotoSettled } from "./fixtures/auth";

const CAMERA_KEY = "atlas.spatial-camera.v1";

interface RenderedView {
  camera: string; // "x|y|zoom" straight off the camera group
  transform: string; // the SVG transform actually applied
  selectedId: string | null;
  drawerOpen: boolean;
  layers: Array<[string, string]>; // [layer label, aria-checked]
}

/**
 * The view as the DOM actually renders it. Deliberately independent of
 * sessionStorage, which this test poisons.
 */
async function renderedView(page: Page): Promise<RenderedView> {
  const cam = page.getByTestId("atlas-camera");
  const selected = page.locator('[data-atlas-body][aria-selected="true"]');
  const panel = page.getByTestId("atlas-map-layers");
  return {
    camera: (await cam.getAttribute("data-camera"))!,
    transform: (await cam.getAttribute("transform"))!,
    selectedId: (await selected.count())
      ? await selected.first().getAttribute("data-atlas-body")
      : null,
    drawerOpen: (await page.getByTestId("atlas-spatial-drawer").count()) > 0,
    layers: await panel.locator('[role="switch"]').evaluateAll((els) =>
      els.map((el) => [el.textContent?.trim() ?? "", el.getAttribute("aria-checked") ?? ""] as [
        string,
        string,
      ]),
    ),
  };
}

/** Count every read of the persisted camera key from this point forward. */
async function watchCameraReads(page: Page, key: string) {
  await page.evaluate((k) => {
    const w = window as unknown as { __camReads: number };
    w.__camReads = 0;
    const proto = Object.getPrototypeOf(window.sessionStorage);
    const original = proto.getItem;
    proto.getItem = function patched(this: Storage, name: string) {
      if (name === k) w.__camReads += 1;
      return original.call(this, name);
    };
  }, key);
}

async function cameraReads(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { __camReads: number }).__camReads);
}

async function recordObservation(page: Page, objectId: string, id: string) {
  await page.evaluate(
    ({ objectId, id }) => {
      (
        window as unknown as { __atlasObservation: { record: (o: unknown) => void } }
      ).__atlasObservation.record({
        id,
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
    },
    { objectId, id },
  );
}

test.describe("Atlas camera restore is a one-time mount hydration", () => {
  test.beforeEach(async ({ page }) => {
    page.on("console", (m) => { if (/hmr|update|reload/i.test(m.text())) console.log("PAGECONSOLE", m.text()); });
    await signInAs(page, ["admin"]);
  });

  test("a live re-projection never rewinds the view to stale persisted camera", async ({
    page,
  }) => {
    await gotoSettled(page, "/atlas?view=spatial");
    const stage = page.getByTestId("atlas-spatial-stage");
    await expect(stage).toBeVisible();
    await page.getByRole("button", { name: "Reset view" }).click();
    // Restore has run once by now; the camera group is rendering defaults.
    await expect(page.getByTestId("atlas-camera")).toHaveAttribute("data-camera", /.+/);

    // ---- 2. Build clearly non-default CURRENT in-memory state via real input.
    const box = (await stage.boundingBox())!;
    const vh = page.viewportSize()?.height ?? 900;
    const cx = box.x + box.width / 2;
    const cy = Math.min(box.y + box.height / 2, vh - 60);

    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 130, cy + 90, { steps: 8 });
    await page.mouse.up();

    await page.getByRole("button", { name: "Zoom in" }).click();
    await page.getByRole("button", { name: "Zoom in" }).click();

    // Flip one layer away from its default (before selection, so the inspector
    // drawer never sits over the control being clicked).
    await page.getByRole("button", { name: "Layers and filters" }).click();
    const layerPanel = page.getByTestId("atlas-map-layers");
    await expect(layerPanel).toBeVisible();
    const firstToggle = layerPanel.locator('[role="switch"]').first();
    const defaultChecked = await firstToggle.getAttribute("aria-checked");
    await firstToggle.click();
    await expect(firstToggle).not.toHaveAttribute("aria-checked", defaultChecked!);

    // Select a real body: selection + inspector drawer become active.
    const body = page.locator("[data-atlas-body]").first();
    const selectedId = (await body.getAttribute("data-atlas-body"))!;
    await body.click({ force: true });
    await expect(page.getByTestId("atlas-spatial-drawer")).toBeVisible();


    // ---- 3. Capture the truthful rendered state.
    const before = await renderedView(page);
    expect(before.camera).not.toBe("0|0|1");
    expect(before.selectedId).toBe(selectedId);
    expect(before.drawerOpen).toBe(true);

    const target = page.locator(`[data-atlas-body="${selectedId}"]`);
    const toneBefore = await target.getAttribute("data-tone");

    // ---- 4. Poison persistence: stale, conflicting, opposite-in-every-field.
    await page.evaluate(
      ({ key, layers }) => {
        window.sessionStorage.setItem(
          key,
          JSON.stringify({
            zoom: 4.25,
            x: -777,
            y: 613,
            selectedId: null,
            layers,
          }),
        );
      },
      {
        key: CAMERA_KEY,
        layers: {
          declaredEdgesOnly: true,
          standingLuminosity: false,
          attentionOnly: true,
          provenance: false,
        },
      },
    );
    await watchCameraReads(page, CAMERA_KEY);
    await page.evaluate(() => ((window as unknown as {__marker:number}).__marker = 42));

    // ---- 5. Force a real model re-projection (knownIds/space recreated).
    await recordObservation(page, selectedId, "e2e:restore-race");

    // ---- 6a. The refresh genuinely happened.
    await expect(target).toHaveAttribute("data-tone", "attention");
    expect(toneBefore).not.toBe("attention");
    await expect(page.getByTestId("atlas-observation-pulse")).toContainText(/last change/i);

    // ---- 6b..6e. The rendered view is byte-identical to the pre-refresh view,
    // not the poisoned storage, and nothing read the poisoned key.
    console.log('MARKER', await page.evaluate(() => (window as unknown as {__marker?:number}).__marker ?? 'GONE'));
    const after = await renderedView(page);
    console.log('DBG reads', await cameraReads(page), 'before', JSON.stringify(before), 'after', JSON.stringify(after));
    expect(after.camera).toBe(before.camera);
    expect(after.transform).toBe(before.transform);
    expect(after.camera).not.toContain("-777");
    expect(after.selectedId).toBe(before.selectedId);
    expect(after.drawerOpen).toBe(true);
    expect(after.layers).toEqual(before.layers);
    expect(await cameraReads(page)).toBe(0);

    // ---- 7. Withdrawing the observation keeps the same continuity.
    await page.evaluate(() =>
      (
        window as unknown as { __atlasObservation: { clear: (id: string) => void } }
      ).__atlasObservation.clear("e2e:restore-race"),
    );
    await expect(target).toHaveAttribute("data-tone", toneBefore ?? "none");

    const cleared = await renderedView(page);
    expect(cleared.camera).toBe(before.camera);
    expect(cleared.transform).toBe(before.transform);
    expect(cleared.selectedId).toBe(before.selectedId);
    expect(cleared.drawerOpen).toBe(true);
    expect(cleared.layers).toEqual(before.layers);
    expect(await cameraReads(page)).toBe(0);
  });
});
