import { expect, test } from "@playwright/test";

test("the built server serves readiness and returns 404 for missing assets", async ({
  request,
}) => {
  const response = await request.get("/healthz");

  expect(response.ok()).toBe(true);
  expect(await response.json()).toEqual({ status: "ok" });
  expect((await request.get("/assets/missing.js")).status()).toBe(404);
});

for (const [id, game] of [
  ["blackjack", "Blackjack"],
  ["pool", "Pool"],
  ["air_hockey", "Air hockey"],
] as const) {
  test(`${game} opens directly with a CPU`, async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Tabletop Arcade" }),
    ).toBeVisible();
    await page.getByRole("button", { name: game, exact: true }).click();
    await expect(page.getByRole("button", { name: "Exit game" })).toBeVisible();
    await expect(page.locator(".room-scene canvas")).toBeVisible();
    await expect(page.locator(".room-screen")).toContainText("CPU 1");
    if (id === "blackjack") {
      await page.getByRole("button", { name: "Bet 25 chips" }).click();
      await expect(page.locator(".blackjack-scoreboard")).toContainText("75");
    }
    if (id === "pool") {
      await page.keyboard.press("v");
      await expect(page.locator(".room-scene")).toHaveAttribute(
        "data-view",
        "overhead",
      );
      await page
        .locator(".room-scene canvas")
        .click({ position: { x: 740, y: 310 } });
      await page.keyboard.down("Space");
      await page.waitForTimeout(440);
      await page.keyboard.up("Space");
      await expect(page.locator(".room-scene")).toHaveAttribute(
        "data-view",
        "watch",
      );
    }
  });
  test(`${game} plays by private link`, async ({ page, browser }) => {
    const guest = await browser.newPage();
    try {
      await page.goto("/");
      await page.getByRole("button", { name: "Play with friends" }).click();
      await page.getByLabel("Game").selectOption(id);
      await page.getByLabel("Your nickname").fill("Mika");
      await page
        .getByRole("button", { name: `Create ${game.toLowerCase()} room` })
        .click();
      await guest.goto(await page.getByLabel("Invite link").inputValue());
      await guest.getByLabel("Your nickname").fill("Koi");
      await guest.getByRole("button", { name: "Join room" }).click();
      await expect(page.locator(".seat-list")).toContainText("Koi");
      await page.getByRole("button", { name: "Start game" }).click();
      for (const player of [page, guest]) {
        await expect(player.locator(".waiting-panel")).toHaveCount(0);
        await expect(player.locator(".scoreboard")).toBeVisible();
      }
      if (id === "blackjack") {
        for (const player of [page, guest])
          await player.getByRole("button", { name: "Bet 25 chips" }).click();
        await expect(guest.locator(".table-hand-label").first()).toBeVisible();
      } else if (id === "pool") {
        await page.getByRole("button", { name: "Shoot", exact: true }).click();
        await expect(guest.locator(".room-scene")).toHaveAttribute(
          "data-view",
          "watch",
        );
      } else {
        await guest.mouse.move(700, 500);
        await expect(guest.locator(".air-hockey-rink")).toHaveAttribute(
          "data-active",
          "true",
        );
      }
    } finally {
      await guest.close();
    }
  });
}
