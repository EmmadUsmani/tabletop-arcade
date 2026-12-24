import { expect, test } from "@playwright/test";

test("the built server serves readiness and returns 404 for missing assets", async ({
  request,
}) => {
  const response = await request.get("/healthz");

  expect(response.ok()).toBe(true);
  expect(await response.json()).toEqual({ status: "ok" });
  expect((await request.get("/assets/missing.js")).status()).toBe(404);
});

for (const width of [390, 1440]) {
  test(`the lounge exposes every table and join route at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    for (const name of [
      "Pool",
      "Air hockey",
      "Blackjack",
      "Game settings",
      "Host friends",
      "Join a room",
    ]) {
      await expect(
        page.getByRole("button", { name, exact: true }),
      ).toBeInViewport();
    }
    await page.getByRole("button", { name: "Join a room" }).click();
    await expect(page.getByLabel("Room code")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Public rooms" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Host friends" }).click();
    await page.getByRole("button", { name: "Pool", exact: true }).click();
    await expect(page.getByLabel("Game")).toHaveValue("pool");
    await expect(page.getByLabel("Visibility")).toHaveValue("private");
  });
}
test("a blank solo nickname seats the player as Me", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Game settings" }).click();
  const nickname = page.getByLabel("Your nickname");
  await expect(nickname).toHaveValue("");
  await page.getByRole("button", { name: "Play blackjack" }).click();
  await expect(
    page.locator(".table-seat-name").filter({ hasText: "(you)" }),
  ).toHaveText("Me (you)");
  await page.getByRole("button", { name: "Exit game" }).click();
  await page.getByRole("button", { name: "Game settings" }).click();
  await expect(nickname).toHaveValue("");
});

test("the solo menu remembers a typed nickname across reloads", async ({
  page,
}) => {
  await page.goto("/");
  const solo = page.getByRole("button", { name: "Game settings" });
  const nickname = page.getByLabel("Your nickname");
  await solo.click();
  await nickname.fill("Rae");
  await page.reload();
  await solo.click();
  await expect(nickname).toHaveValue("Rae");
  await page.getByRole("button", { name: "Play blackjack" }).click();
  await expect(
    page.locator(".table-seat-name").filter({ hasText: "(you)" }),
  ).toHaveText("Rae (you)");
  await page.getByRole("button", { name: "Exit game" }).click();
  await page.getByRole("button", { name: "Game settings" }).click();
  await expect(nickname).toHaveValue("Rae");
  await page.getByRole("button", { name: "Back to lounge" }).click();
  await page.getByRole("button", { name: "Join a room" }).click();
  await expect(nickname).toHaveValue("");
  await expect(nickname).toHaveJSProperty("required", true);
});
