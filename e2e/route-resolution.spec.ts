import { test, expect } from "@playwright/test";
import { signInAs, isErrorSurface, gotoSettled } from "./fixtures/auth";

// "Meaningful route resolution" means: every card, node and action a staff
// user can see must lead somewhere real. Not a 404, not the error boundary,
// not a blank shell. The surfaces are crawled rather than hand-listed so new
// cards are covered the moment they are added.
const SURFACES = ["/atlas/hub", "/atlas/map", "/atlas/companions", "/more"];

/** In-app hrefs on the current page, excluding shell chrome duplicates. */
async function inAppLinks(page: import("@playwright/test").Page) {
  return page.evaluate(() => {
    const seen = new Set<string>();
    for (const a of Array.from(document.querySelectorAll("a[href]"))) {
      const href = a.getAttribute("href") ?? "";
      if (!href.startsWith("/")) continue;
      if (href.startsWith("//")) continue;
      if (/\.(png|jpg|jpeg|svg|xml|txt|ico|pdf)$/i.test(href)) continue;
      seen.add(href);
    }
    return Array.from(seen);
  });
}

async function assertResolves(page: import("@playwright/test").Page, href: string) {
  const response = await page.goto(href, { waitUntil: "domcontentloaded" });
  const status = response?.status() ?? 0;
  expect(status, `${href} returned HTTP ${status}`).toBeLessThan(400);

  // Give the client router and auth guard time to settle.
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(400);

  expect(await isErrorSurface(page), `${href} rendered an error surface`).toBe(false);

  const text = (await page.locator("body").innerText()).trim();
  expect(text.length, `${href} rendered an empty page`).toBeGreaterThan(20);
}

test.describe("route resolution", () => {
  test.setTimeout(120_000);
  test.beforeEach(async ({ page }) => {
    await signInAs(page, ["admin"]);
  });

  for (const surface of SURFACES) {
    test(`every link on ${surface} resolves to a real page`, async ({ page }) => {
      await gotoSettled(page, surface);
      await expect
        .poll(async () => (await inAppLinks(page)).length, {
          timeout: 15_000,
          message: `${surface} exposed no navigable links`,
        })
        .toBeGreaterThan(0);
      const links = await inAppLinks(page);

      const failures: string[] = [];
      for (const href of links) {
        try {
          await assertResolves(page, href);
        } catch (error) {
          failures.push(`${href} — ${(error as Error).message.split("\n")[0]}`);
        }
      }
      expect(failures, `broken destinations from ${surface}:\n${failures.join("\n")}`).toEqual([]);
    });
  }

  test("quick actions on the Hub each open a working surface", async ({ page }) => {
    await gotoSettled(page, "/atlas/hub");
    // Quick actions are the create/intake affordances on the Hub.
    const actions = page.locator(
      'a[href$="/new"], a[href*="document-intake"]',
    );
    await expect
      .poll(() => actions.count(), { timeout: 15_000 })
      .toBeGreaterThan(0);
    const count = await actions.count();

    for (let i = 0; i < count; i += 1) {
      const href = await actions.nth(i).getAttribute("href");
      if (!href) continue;
      await assertResolves(page, href);
      await gotoSettled(page, "/atlas/hub");
    }
  });

  test("Map nodes descend to a real Atlas object", async ({ page }) => {
    await gotoSettled(page, "/atlas/map");
    await page.waitForTimeout(1200);
    const nodes = page.locator("svg [role='button'], svg g[tabindex], svg circle[data-node-id]");
    if ((await nodes.count()) === 0) test.skip(true, "Map projection rendered no interactive nodes");
    await nodes.first().click({ force: true });
    await page.waitForTimeout(600);
    expect(await isErrorSurface(page)).toBe(false);
  });

  test("an unknown URL renders the 404 surface, not a crash", async ({ page }) => {
    await page.goto("/this-route-does-not-exist-e2e");
    const body = (await page.locator("body").innerText()).toLowerCase();
    expect(body).toContain("doesn't exist");
    expect(body).not.toContain("something went wrong");
  });
});
