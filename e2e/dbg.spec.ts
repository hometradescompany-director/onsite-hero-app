import { test } from "@playwright/test";
import { signInAs, signOut, stubSupabase } from "./fixtures/auth";
test("gate timing", async ({ page }) => {
  await signOut(page);
  await page.goto("/jobs");
  for (const t of [800, 2000, 4000]) {
    await page.waitForTimeout(t === 800 ? 800 : 1500);
    console.log("T", t, page.url(), JSON.stringify((await page.locator("body").innerText()).slice(0,150)));
  }
});
test("hub links", async ({ page }) => {
  await signInAs(page, ["admin"]);
  await page.goto("/atlas/hub");
  await page.waitForTimeout(4000);
  const links = await page.evaluate(() => Array.from(document.querySelectorAll("a[href]")).map(a=>a.getAttribute("href")));
  console.log("LINKS", JSON.stringify(links));
  const btns = await page.evaluate(() => Array.from(document.querySelectorAll("button")).map(b=>b.textContent?.trim().slice(0,30)));
  console.log("BTNS", JSON.stringify(btns).slice(0,900));
});
test("customer", async ({ page }) => {
  await signInAs(page, ["customer"]);
  await page.goto("/atlas/hub");
  await page.waitForTimeout(4000);
  console.log("CUST", page.url(), JSON.stringify((await page.locator("body").innerText()).slice(0,200)));
});
test("login flow", async ({ page }) => {
  page.on("console", m=>console.log("C",m.text().slice(0,150)));
  await stubSupabase(page, ["admin"]);
  await page.goto("/login");
  await page.getByLabel(/email/i).first().fill("staff@example.test");
  await page.getByLabel(/password/i).first().fill("correct-horse");
  await page.getByRole("button", { name: /sign in/i }).first().click();
  await page.waitForTimeout(5000);
  console.log("LOGIN", page.url(), JSON.stringify((await page.locator("body").innerText()).slice(0,200)));
});
