import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 1440, height: 900 } });
for (const [index, name] of ["Blackjack", "Pool", "Air hockey"].entries()) {
  test(`${name} hosts a private game by link and restores the guest seat`, async ({
    page,
    browser,
  }) => {
    const guest = await browser.newPage({
      viewport: { width: 1440, height: 900 },
    });
    try {
      await page.goto("/");
      await page.getByRole("button", { name: "Host room" }).nth(index).click();
      await page.getByLabel("Your nickname").fill("Alex");
      await expect(page.getByLabel("Visibility")).toHaveValue("private");
      await page
        .getByRole("button", { name: `Create ${name.toLowerCase()} room` })
        .click();
      await guest.goto(await page.getByLabel("Invite link").inputValue());
      await guest.getByLabel("Your nickname").fill("Rin");
      await guest.getByRole("button", { name: "Join room" }).click();
      await expect(page.locator(".seat-list")).toContainText("Rin");
      await page.getByRole("button", { name: "Start game" }).click();
      const playing =
        [".blackjack-hud", ".pool-controls", ".air-hockey-board"][index] ?? "";
      await expect(guest.locator(playing)).toBeVisible();
      await guest.reload();
      await expect(guest.locator(playing)).toBeVisible();
      if (index === 0) {
        await page.getByRole("button", { name: "Bet 25 chips" }).click();
        await guest.getByRole("button", { name: "Bet 5 chips" }).click();
        await expect(guest.locator(".blackjack-details")).toContainText(
          "25 bet",
        );
      } else if (index === 1) {
        await expect(page.locator(".room-scene")).toHaveAttribute(
          "data-view",
          "overhead",
        );
        await page.locator("canvas").waitFor();
        await page.mouse.move(995, 439);
        await page.mouse.down();
        await page.mouse.move(995, 599, { steps: 6 });
        await expect(page.locator(".shot-gauge")).toHaveText("100%");
        await page.mouse.up();
        await expect(guest.locator(".room-scene")).toHaveAttribute(
          "data-view",
          "watch",
        );
      } else {
        await expect(guest.locator(".air-hockey-board")).toContainText("Alex");
        await page.mouse.move(315, 420);
        await page.mouse.move(632, 460, { steps: 8 });
        await page.keyboard.press("v");
        await expect(page.locator(".air-hockey-camera")).toHaveAttribute(
          "aria-pressed",
          "true",
        );
      }
    } finally {
      await guest.close();
    }
  });
  test(`${name} starts solo from the floor`, async ({ page }) => {
    await page.goto("/");
    await page
      .getByRole("button", { name: `Play ${name} against CPU` })
      .click();
    await expect(page.locator(".room-details")).toContainText("Single player");
    await expect(page.locator("canvas")).toBeVisible();
    await expect(page.locator(".room-screen")).toContainText("CPU 1");
  });
}
