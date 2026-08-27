import { test } from "@playwright/test";
import { signInAs, gotoSettled } from "/dev-server/e2e/fixtures/auth";
test("ov", async ({ page }) => {
  await signInAs(page, ["admin"]);
  await page.setViewportSize({ width: 320, height: 700 });
  await gotoSettled(page, "/atlas?view=spatial");
  const out = await page.evaluate(() => {
    const w = document.documentElement.clientWidth;
    const bad: any[] = [];
    document.querySelectorAll("*").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.right > w + 1 && r.width > 0)
        bad.push({ t: el.tagName, c: (el.className + "").slice(0, 80), right: Math.round(r.right), w: Math.round(r.width), txt: (el.textContent || "").slice(0, 30) });
    });
    return { sw: document.documentElement.scrollWidth, bad: bad.slice(0, 20) };
  });
  console.log(JSON.stringify(out, null, 1));
});
