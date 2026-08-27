import { test } from "@playwright/test";
import { signInAs, gotoSettled } from "./fixtures/auth";
test("ov", async ({ page }) => {
  await signInAs(page, ["admin"]);
  await page.setViewportSize({ width: 320, height: 700 });
  await gotoSettled(page, "/atlas?view=spatial");
  const out = await page.evaluate(() => {
    const res: any = { before: document.documentElement.scrollWidth };
    const svg = document.querySelector('[data-testid="atlas-spatial-stage"] svg') as SVGElement;
    svg.style.overflow = "hidden";
    res.svgHidden = document.documentElement.scrollWidth;
    const wrap = document.querySelector('[data-testid="atlas-spatial-stage"]') as HTMLElement;
    res.wrapOverflow = getComputedStyle(wrap).overflow;
    (wrap.style as any).contain = "paint";
    res.contained = document.documentElement.scrollWidth;
    return res;
  });
  console.log(JSON.stringify(out));
});
