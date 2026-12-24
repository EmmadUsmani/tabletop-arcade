import { expect, test } from "@playwright/test";

test("the built server serves readiness and returns 404 for missing assets", async ({
  request,
}) => {
  const response = await request.get("/healthz");

  expect(response.ok()).toBe(true);
  expect(await response.json()).toEqual({ status: "ok" });
  expect((await request.get("/assets/missing.js")).status()).toBe(404);
});

for (const game of ["Pool", "Blackjack", "Air hockey"]) {
  test(`Quick play launches ${game} from its portrait`, async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: game, exact: true }).click();
    await expect(
      page.getByRole("heading", { name: game, exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Quick play" }).click();
    await expect(page.locator(".room-scene canvas")).toBeVisible();
    if (game === "Pool") {
      // The canvas exists before the first table frame binds the cue controls.
      await expect(page.locator(".pool-stage .preview-status")).toHaveCount(0);
      await expect(page.locator(".room-scene")).toHaveAttribute(
        "data-view",
        "overhead",
      );
      await page.keyboard.press("v");
      await expect(page.locator(".room-scene")).toHaveAttribute(
        "data-view",
        "aim",
      );
      await page.keyboard.press("v");
      await expect(page.locator(".room-scene")).toHaveAttribute(
        "data-view",
        "overhead",
      );
      await page.mouse.move(650, 320);
      await page.mouse.down();
      await page.mouse.move(650, 420, { steps: 6 });
      await expect(
        page.getByRole("slider", { name: "Power", exact: true }),
      ).toHaveValue("86");
      await page.mouse.up();
      await expect(page.locator(".room-scene")).toHaveAttribute(
        "data-view",
        "watch",
      );
    } else if (game === "Blackjack") {
      await page.getByRole("button", { name: "Bet 25 now" }).click();
      await expect(
        page.getByRole("button", { name: "Bet 25 now" }),
      ).toHaveCount(0);
    } else {
      await expect(
        page.getByRole("region", { name: "Air hockey score" }),
      ).toBeVisible();
    }
    await page.getByRole("button", { name: "Exit game" }).click();
    await expect(
      page.getByRole("button", { name: "Quick play" }),
    ).toBeVisible();
  });
}
test("a blank solo nickname seats the player as Me", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Blackjack", exact: true }).click();
  await page.getByRole("button", { name: "Solo settings" }).click();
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
  await page.getByRole("button", { name: "Blackjack", exact: true }).click();
  const solo = page.getByRole("button", { name: "Solo settings" });
  const nickname = page.getByLabel("Your nickname");
  await solo.click();
  await nickname.fill("Rae");
  await page.reload();
  await page.getByRole("button", { name: "Blackjack", exact: true }).click();
  await solo.click();
  await expect(nickname).toHaveValue("Rae");
  await page.getByRole("button", { name: "Play blackjack" }).click();
  await expect(
    page.locator(".table-seat-name").filter({ hasText: "(you)" }),
  ).toHaveText("Rae (you)");
  await page.getByRole("button", { name: "Exit game" }).click();
  await expect(nickname).toHaveValue("Rae");
  await page.getByRole("button", { name: "All games" }).click();
  await page.getByRole("button", { name: "Host room" }).click();
  await expect(nickname).toHaveValue("");
  await expect(nickname).toHaveJSProperty("required", true);
});
