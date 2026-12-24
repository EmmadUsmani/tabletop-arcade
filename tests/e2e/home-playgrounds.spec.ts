import { expect, test } from "@playwright/test";

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]) {
  test(`equipment portraits and room entry stay synchronized at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    const canvas = page.locator(".menu-scene canvas");
    await expect(canvas).toBeVisible();
    await expect
      .poll(() => canvas.boundingBox())
      .toEqual({ x: 0, y: 0, ...viewport });
    const picker = page.getByRole("navigation", { name: "Choose a game" });
    for (const [key, name, value] of [
      ["ArrowLeft", "Air hockey", "air_hockey"],
      ["ArrowLeft", "Blackjack", "blackjack"],
      ["ArrowRight", "Air hockey", "air_hockey"],
      ["ArrowRight", "Pool", "pool"],
    ] as const) {
      await page.keyboard.press(key);
      await expect(
        picker.getByRole("button", { name, exact: true }),
      ).toHaveAttribute("aria-pressed", "true");
      await expect(
        page.getByRole("heading", { name, exact: true }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Host room" }).click();
      await expect(
        page.getByRole("combobox", { name: "Game", exact: true }),
      ).toHaveValue(value);
      await page.getByRole("button", { name: "All games" }).click();
      await expect(
        page.getByRole("button", { name: "Quick play" }),
      ).toBeInViewport();
    }
    await page.getByRole("button", { name: "Join room" }).click();
    await expect(page.getByLabel("Room code")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Public rooms" }),
    ).toBeVisible();
  });
}

for (const game of ["Blackjack", "Pool", "Air hockey"]) {
  test(`a friend opens the private ${game} invitation and plays`, async ({
    page,
    browser,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: game, exact: true }).click();
    await page.getByRole("button", { name: "Host room" }).click();
    await page.getByLabel("Your nickname").fill("Jules");
    await page.getByLabel("Room name").fill("Night shift");
    await page.getByLabel("Visibility").selectOption("private");
    await page
      .getByRole("button", { name: `Create ${game.toLowerCase()} room` })
      .click();
    const guest = await browser.newPage();
    try {
      await guest.goto(await page.getByLabel("Invite link").inputValue());
      await guest.getByLabel("Your nickname").fill("Rowan");
      await guest
        .getByRole("button", { name: "Join room", exact: true })
        .click();
      await expect(page.getByText("Rowan", { exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Start game" }).click();
      for (const player of [guest, page]) {
        await expect(
          player.getByRole("region", { name: "Waiting room" }),
        ).toHaveCount(0);
        await expect(player.locator(".room-scene canvas")).toBeVisible();
      }
      if (game === "Blackjack") {
        for (const player of [guest, page])
          await player.getByRole("button", { name: "Bet 10 now" }).click();
        await expect(guest.locator(".table-hand-label").first()).toBeVisible();
      } else if (game === "Pool") {
        await page.getByRole("button", { name: "Shoot", exact: true }).click();
        await expect(guest.locator(".room-scene")).toHaveAttribute(
          "data-view",
          "watch",
        );
      } else {
        await guest.mouse.move(280, 310);
        await guest.mouse.click(470, 340);
        await expect(
          guest.getByRole("region", { name: "Air hockey score" }),
        ).toContainText("Jules");
      }
    } finally {
      await guest.close();
    }
  });
}
