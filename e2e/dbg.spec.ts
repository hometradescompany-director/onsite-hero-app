import { test } from "@playwright/test";
import { signInAs, gotoSettled } from "./fixtures/auth";
for (const r of ["/more/properties","/more/module-builder","/more/intelligence","/more/cost-review"]) {
  test(`dbg ${r}`, async ({ page }) => {
    page.on("pageerror", e=>console.log("PE", r, e.message.split("\n")[0].slice(0,200)));
    page.on("console", m=>{ if(m.type()==="error") console.log("CE", r, m.text().split("\n")[0].slice(0,250)); });
    await signInAs(page, ["admin"]);
    await gotoSettled(page, r);
    console.log("BODY", r, JSON.stringify((await page.locator("body").innerText()).slice(0,120)));
  });
}
