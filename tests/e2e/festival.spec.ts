import { expect, type Page, test } from "@playwright/test";

function click(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true }).click();
}
for (const game of ["Pool", "Air hockey", "Blackjack"]) {
  test(
    game + " festival invitation, shared play and refresh",
    async ({ page: host, browser }) => {
      await host.setViewportSize({ width: 1440, height: 900 });
      const guest = await browser.newPage({
        viewport: { width: 1440, height: 900 },
      });
      try {
        await host.goto("/");
        await click(host, game);
        await click(host, "Host room");
        await host.getByLabel("Your nickname").fill("Hana");
        await click(host, "Create " + game.toLowerCase() + " room");
        await guest.goto(await host.getByLabel("Invite link").inputValue());
        await guest.getByLabel("Your nickname").fill("Pip");
        await click(guest, "Join room");
        await expect(host.getByText("Pip", { exact: true })).toBeVisible();
        await click(host, "Start game");
        for (const p of [host, guest])
          await expect(
            p.getByRole("figure", { name: game + " table" }).locator("canvas"),
          ).toBeVisible();
        if (game === "Blackjack") {
          await click(host, "Bet 25 chips");
          await click(guest, "Bet 10 chips");
          await expect(host.locator(".blackjack-dealer")).toBeAttached();
          await expect(guest.locator(".blackjack-dealer")).toBeAttached();
        } else if (game === "Pool") {
          await expect(host.locator('[data-camera="overhead"]')).toBeVisible();
          await host.mouse.move(960, 415);
          await host.mouse.down();
          await host.mouse.move(850, 415, { steps: 6 });
          await host.mouse.up();
          await expect(guest.locator('[data-view="watch"]')).toBeVisible();
        } else {
          for (const p of [host, guest]) {
            await p.mouse.move(345, 502);
            await p.mouse.click(554, 450);
            await expect(p.locator(".air-hockey-score")).toHaveCount(2);
          }
        }
        await guest.reload();
        await expect(
          guest
            .getByRole("figure", { name: game + " table" })
            .locator("canvas"),
        ).toBeVisible();
        await click(guest, "Leave room");
        await expect(
          guest.getByRole("button", { name: game, exact: true }),
        ).toBeVisible();
      } finally {
        await guest.close();
      }
    },
  );
}
