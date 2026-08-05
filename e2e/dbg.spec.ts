import { test } from "@playwright/test";
import { stubSupabase, signOut } from "./fixtures/auth";
test("login flow", async ({ page }) => {
  page.on("requestfailed", r=>console.log("REQFAIL", r.url().slice(0,120)));
  page.on("response", r=>{ if(r.url().includes("/auth/v1/")||r.url().includes("user_roles")) console.log("RESP", r.status(), r.url().slice(0,120)); });
  await stubSupabase(page, ["admin"]);
  await page.goto("/login");
  await page.getByLabel(/email/i).first().fill("staff@example.test");
  await page.getByLabel(/password/i).first().fill("correct-horse");
  await page.getByRole("button", { name: /sign in/i }).first().click();
  await page.waitForTimeout(4000);
  console.log("LOGIN", page.url(), JSON.stringify((await page.locator("body").innerText()).slice(0,300)));
});
test("gate timing", async ({ page }) => {
  await signOut(page);
  await page.goto("/jobs");
  await page.waitForTimeout(4000);
  console.log("GATE", page.url(), JSON.stringify((await page.locator("body").innerText()).slice(0,200)));
});
