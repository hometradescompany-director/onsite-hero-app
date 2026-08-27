import { test } from "@playwright/test";
import { signInAs, gotoSettled } from "./fixtures/auth";
test("ov", async ({ page }) => {
  await signInAs(page, ["admin"]);
  await page.setViewportSize({ width: 320, height: 700 });
  await gotoSettled(page, "/atlas?view=spatial");
  const out = await page.evaluate(() => {
    const w = document.documentElement.clientWidth;
    const bad: any[] = [];
    document.querySelectorAll("body *").forEach((el) => {
      const h = el as HTMLElement;
      if (!(h instanceof HTMLElement)) return;
      const r = h.getBoundingClientRect();
      if (r.right > w + 1 || r.left < -1) {
        bad.push({ t: h.tagName, c: (h.className + "").slice(0, 70), l: Math.round(r.left), r: Math.round(r.right), txt: (h.textContent || "").trim().slice(0, 40) });
      }
    });
    return bad.slice(0, 20);
  });
  console.log(JSON.stringify(out, null, 1));
});
