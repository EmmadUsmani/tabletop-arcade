import { expect, test } from "@playwright/test";

test("a quick ticket starts five hands and the chip rack sets the stake", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Play vs CPU/ }).click();
  await expect(page.getByText("Hand 1 of 5")).toBeVisible();
  await page.getByRole("button", { name: "Set bet to 25" }).click();
  await expect(page.getByLabel("Bet (chips)")).toHaveValue("25");
  await page.getByRole("button", { name: "Place bet", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Blackjack scoreboard" }),
  ).toContainText("75");
});

test("an overhead click updates aim and can start playback without switching back", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText("Connected");
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByRole("button", { name: "Pool", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: /Play vs CPU/ }).click();
  await page.getByRole("button", { name: /Overhead view/ }).click();
  const table = page.getByRole("figure", { name: "Pool table" });
  await expect(table).toHaveAttribute("data-camera", "overhead");
  await table.locator("canvas").click({ position: { x: 825, y: 295 } });
  await expect(page.getByRole("slider", { name: /Aim/ })).not.toHaveValue("0");
  await page.getByRole("button", { name: "Shoot", exact: true }).click();
  await expect(table).toHaveAttribute("data-view", "watch");
});

for (const game of ["Pool", "Air hockey"]) {
  test(`${game} starts for both passengers on a private link`, async ({
    page,
    browser,
  }) => {
    const guest = await browser.newPage();
    try {
      await page.goto("/");
      await page.getByRole("button", { name: game, exact: true }).click();
      await page.getByRole("button", { name: "Multiplayer" }).click();
      await page.getByLabel("Your nickname").fill("Milo");
      await page.getByLabel("Room name").fill("Golden coast");
      await page.getByLabel("Visibility").selectOption("private");
      await page.getByRole("button", { name: /Create .* room/ }).click();
      await guest.goto(await page.getByLabel("Invite link").inputValue());
      await guest.getByLabel("Your nickname").fill("Uma");
      await guest
        .getByRole("button", { name: "Join room", exact: true })
        .click();
      await expect(page.getByText("Uma", { exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Start game" }).click();
      for (const client of [page, guest]) {
        await expect(
          client.getByRole("region", {
            name: game === "Pool" ? "Pool scoreboard" : "Air hockey score",
          }),
        ).toBeVisible();
        await expect(client.locator(".room-scene canvas")).toBeVisible();
      }
      if (game === "Pool") {
        await page.getByRole("button", { name: "Shoot", exact: true }).click();
        await expect(guest.locator(".room-scene")).toHaveAttribute(
          "data-view",
          "watch",
        );
      } else {
        await expect(page.locator(".air-hockey-rink")).toHaveAttribute(
          "data-active",
          "true",
        );
        await page.mouse.move(750, 495);
        await page.mouse.click(750, 495);
        await expect(page.locator(".air-hockey-rink")).toHaveAttribute(
          "data-locked",
          "false",
        );
      }
    } finally {
      await guest.close();
    }
  });
}
