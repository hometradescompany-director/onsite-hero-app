import { test, expect } from "./harness";
import { signInAs, signOut } from "./fixtures/auth";

// No real model or persistence calls: stream fixtures terminate at interception.
test.describe("Native CRUD conversational workspace", () => {
  test("requires sign-in and never exposes the composer anonymously", async ({ page }) => {
    await signOut(page);
    await page.goto("/more/native-crud", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { name: "Sign in to open the Hub", exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Message Socrates", exact: true })).toHaveCount(
      0,
    );
  });

  test("staff can stream a synthetic reply and start an isolated session", async ({ page }) => {
    await signInAs(page, ["admin"]);
    let calls = 0;
    await page.route("**/api/chat", async (route) => {
      calls += 1;
      const events = [
        { type: "start", messageId: "synthetic-assistant" },
        { type: "text-start", id: "synthetic-text" },
        {
          type: "text-delta",
          id: "synthetic-text",
          delta: "Synthetic response; no provider was called.",
        },
        { type: "text-end", id: "synthetic-text" },
        { type: "finish" },
      ];
      await route.fulfill({
        status: 200,
        contentType: "text/event-stream",
        headers: { "x-vercel-ai-ui-message-stream": "v1" },
        body:
          events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join("") + "data: [DONE]\n\n",
      });
    });
    await page.goto("/more/native-crud", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("button", { name: "New session", exact: true })).toBeEnabled();
    await page
      .getByRole("textbox", { name: "Message Socrates", exact: true })
      .fill("Synthetic contract review");
    await page.getByRole("button", { name: "Send message", exact: true }).click();
    await expect(
      page.getByText("Synthetic response; no provider was called.", { exact: true }),
    ).toBeVisible();
    expect(calls).toBe(1);
    await page
      .getByRole("combobox", { name: "Companion agent", exact: true })
      .selectOption("plato");
    await expect(page.getByRole("textbox", { name: "Message Plato", exact: true })).toBeVisible();
    const active = page.locator("section[aria-label='Conversation workspace'] > div:not([hidden])");
    await expect(
      active.getByText("Synthetic response; no provider was called.", { exact: true }),
    ).toHaveCount(0);
  });

  test("mobile controls preserve unavailable capabilities and fit inside the viewport", async ({
    page,
  }) => {
    await signInAs(page, ["admin"]);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/more/native-crud", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("button", { name: "New session", exact: true })).toBeEnabled();
    for (const name of ["Rename", "Delete", "Archive", "Branch", "Artifacts", "Tasks", "Tools"]) {
      await expect(page.getByRole("button", { name, exact: true })).not.toBeEnabled();
    }
    await expect(
      page.getByRole("combobox", { name: "Model / provider", exact: true }),
    ).not.toBeEnabled();
    const box = await page
      .getByRole("region", { name: "Conversation workspace", exact: true })
      .boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  });
});
