import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 1440, height: 900 } });
for (const game of ["Blackjack", "Pool", "Air hockey"]) {
  test(`A flight of ${game} with a friend by link`, async ({
    page,
    browser,
  }) => {
    const friend = await browser.newPage();
    try {
      await page.goto("/");
      await page.getByRole("button", { name: game, exact: true }).click();
      await page.getByRole("button", { name: "Play with friends" }).click();
      await page.getByLabel("Your nickname").fill("Robin");
      await page
        .getByRole("button", { name: `Create ${game.toLowerCase()} room` })
        .click();
      const url = await page.getByLabel("Invite link").inputValue();
      await friend.goto(url);
      await friend.getByLabel("Your nickname").fill("Lark");
      await friend
        .getByRole("button", { name: "Join room", exact: true })
        .click();
      await expect(page.locator(".seat-list")).toContainText("Lark");
      await page.getByRole("button", { name: "Start game" }).click();
      for (const view of [page, friend]) {
        await expect(view.locator(".waiting-panel")).toHaveCount(0);
        await expect(view.locator("canvas").first()).toBeVisible();
      }
      if (game === "Blackjack") {
        for (const view of [page, friend])
          await view.getByRole("button", { name: "Bet 25 chips now" }).click();
        await expect(friend.locator(".table-hand-label").first()).toBeVisible();
      } else if (game === "Pool") {
        await page.getByRole("button", { name: "Shoot", exact: true }).click();
        await expect(friend.locator(".room-scene")).toHaveAttribute(
          "data-view",
          "watch",
        );
      } else {
        await page.mouse.move(340, 400);
        await friend.mouse.move(230, 320);
        for (const view of [page, friend])
          await expect(view.locator(".air-hockey-rink")).toHaveAttribute(
            "data-active",
            "true",
          );
      }
    } finally {
      await friend.close();
    }
  });
  test(`Instant ${game} flight`, async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: game, exact: true }).click();
    await page.locator(".launch").click();
    await expect(page.locator(".room-details")).toContainText("Single player");
    await expect(page.locator(".room-scene canvas")).toBeVisible();
    await page.getByRole("button", { name: "Exit game" }).click();
    await expect(page.locator(".launch")).toBeVisible();
  });
}
