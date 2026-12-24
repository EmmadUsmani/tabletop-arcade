import { expect, test } from "@playwright/test";

for (const game of ["Blackjack", "Pool", "Air hockey"]) {
  test(`Quick play enters ${game} without setup and returns to the gallery`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.getByRole("button", { name: `Quick play ${game}` }).click();
    await expect(page.locator("canvas")).toBeVisible();
    await expect(page.getByText(/Single player ·/)).toBeVisible();
    if (game === "Blackjack") {
      await page.getByRole("button", { name: "Bet 25 chips now" }).click();
      await expect(
        page.locator(".table-seat-label").filter({ hasText: "(you)" }),
      ).toContainText("25 bet");
    }
    if (game === "Pool") {
      await expect(page.locator(".room-scene")).toHaveAttribute(
        "data-camera",
        "overhead",
      );
      await page.mouse.move(950, 460);
      await page.mouse.down();
      await page.mouse.move(840, 460, { steps: 6 });
      await page.mouse.up();
      await expect(page.locator(".room-scene")).toHaveAttribute(
        "data-view",
        "watch",
      );
    }
    await page.getByRole("button", { name: "Exit game" }).click();
    await expect(page.getByRole("article")).toHaveCount(3);
  });
}
