import { test } from "@playwright/test";
import { signInAs, gotoSettled } from "./fixtures/auth";
test("ov", async ({ page }) => {
  await signInAs(page, ["admin"]);
  await page.setViewportSize({ width: 320, height: 700 });
  await gotoSettled(page, "/atlas?view=spatial");
  const out = await page.evaluate(() => {
    const res: any = { before: document.documentElement.scrollWidth };
    const box = document.querySelector('[role="listbox"]') as HTMLElement;
    res.boxOverflow = getComputedStyle(box).overflow;
    res.boxRect = box.getBoundingClientRect().toJSON();
    box.style.display = "none";
    res.withoutMap = document.documentElement.scrollWidth;
    box.style.display = "";
    // walk: widest scrollWidth offenders among block elements
    const wide: any[] = [];
    document.querySelectorAll("body *").forEach((el) => {
      const h = el as HTMLElement;
      if (h.scrollWidth > document.documentElement.clientWidth + 1 && getComputedStyle(h).overflow === "visible")
        wide.push({ t: h.tagName, c: (h.className + "").slice(0, 60), sw: h.scrollWidth });
    });
    res.wide = wide.slice(0, 12);
    return res;
  });
  console.log(JSON.stringify(out, null, 1));
});
