import { expect, test } from "@playwright/test";

test("the built server serves readiness and returns 404 for missing assets", async ({
  request,
}) => {
  const response = await request.get("/healthz");

  expect(response.ok()).toBe(true);
  expect(await response.json()).toEqual({ status: "ok" });
  expect((await request.get("/assets/missing.js")).status()).toBe(404);
});

test("the terrace starts all three games directly and returns to the hall", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /TABLETOP/ })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Connected");
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByRole("button", { name: "Pool", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Your break")).toBeVisible();
  await page.keyboard.down("Space");
  await page.waitForTimeout(600);
  await page.keyboard.up("Space");
  await expect(page.locator(".room-scene")).toHaveAttribute(
    "data-view",
    "watch",
  );
  await page.getByRole("button", { name: "Exit game" }).click();
  await page.getByRole("button", { name: "Blackjack", exact: true }).click();
  await page.getByRole("button", { name: "Bet 25 now" }).click();
  await expect(
    page.locator(".table-seat-label").filter({ hasText: "Me" }),
  ).toContainText("25 bet");
  await page.getByRole("button", { name: "Exit game" }).click();
  await page.getByRole("button", { name: "Air hockey", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Air hockey score" }),
  ).toBeVisible();
});

test("a blank solo nickname seats the player as Me", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Single player" }).click();
  const nickname = page.getByLabel("Your nickname");
  await expect(nickname).toHaveValue("");
  await page.getByRole("button", { name: "Play blackjack" }).click();
  await expect(
    page.locator(".table-seat-name").filter({ hasText: "(you)" }),
  ).toHaveText("Me (you)");
  await page.getByRole("button", { name: "Exit game" }).click();
  await expect(nickname).toHaveValue("");
});

test("the solo menu remembers a typed nickname across reloads", async ({
  page,
}) => {
  await page.goto("/");
  const solo = page.getByRole("button", { name: "Single player" });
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
  await expect(nickname).toHaveValue("Rae");
  await page.getByRole("button", { name: "Play modes" }).click();
  await page.getByRole("button", { name: "Multiplayer" }).click();
  await expect(nickname).toHaveValue("");
  await expect(nickname).toHaveJSProperty("required", true);
});
