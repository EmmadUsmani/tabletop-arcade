import { expect, type Page, test } from "@playwright/test";

function table(page: Page) {
  return page
    .getByRole("figure", { name: "Blackjack table" })
    .locator("canvas");
}

function seat(page: Page, nickname: string) {
  return page.locator(".table-seat-label").filter({ hasText: nickname });
}

test("two blackjack players click or tap their own chips to wager whole amounts", async ({
  page,
  browser,
  baseURL,
}) => {
  const guestContext = await browser.newContext({
    baseURL,
    hasTouch: true,
    reducedMotion: "reduce",
    viewport: { width: 390, height: 700 },
  });
  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.getByRole("button", { name: "Host friends" }).click();
    await page.getByRole("button", { name: "Blackjack", exact: true }).click();
    await page.getByLabel("Your nickname").fill("Rae");
    await page.getByLabel("Room name").fill("Blackjack Night");
    await page.getByLabel("Visibility").selectOption("private");
    await page.getByRole("button", { name: "Create blackjack room" }).click();
    await expect(page).toHaveURL(/room=[A-Z2-9]{5}/);
    const guest = await guestContext.newPage();
    await guest.goto(page.url());
    await guest.getByLabel("Your nickname").fill("Lee");
    await guest.getByRole("button", { name: "Join room" }).click();
    await expect(page.getByText("Lee", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Start game" }).click();
    await expect(seat(page, "Rae (you)")).toContainText("100 chips");
    await expect(seat(guest, "Lee (you)")).toContainText("100 chips");

    // These points land on the stacks from each player's seat camera.
    // These points land on the stacks from each player's seat camera.
    const hostStack = { x: 862, y: 655 };
    const guestStackFromHost = { x: 1173, y: 533 };
    const guestStack = { x: 252, y: 391 };
    const bet = page.getByRole("spinbutton", { name: "Bet (chips)" });
    await expect(bet).toHaveAttribute("min", "1");
    await expect(bet).toHaveAttribute("max", "100");
    await bet.fill("22");
    await page.mouse.move(guestStackFromHost.x, guestStackFromHost.y);
    await expect(table(page)).toHaveCSS("cursor", "auto");
    await page.mouse.click(guestStackFromHost.x, guestStackFromHost.y);
    await bet.fill("1.5");
    await page.mouse.move(hostStack.x, hostStack.y);
    await expect(table(page)).toHaveCSS("cursor", "pointer");
    await page.mouse.click(hostStack.x, hostStack.y);
    await expect(page.locator('input[name="bet"]:invalid')).toBeVisible();

    await bet.fill("1");
    await bet.press("ArrowUp");
    await expect(bet).toHaveValue("2");
    await bet.press("ArrowDown");
    await expect(bet).toHaveValue("1");
    const guestBet = guest.getByRole("spinbutton", { name: "Bet (chips)" });
    await guestBet.fill("7");
    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await bet.blur();
      await page.screenshot({
        path: "docs/screenshots/blackjack-scene-bet.png",
      });
    }

    await page.mouse.click(hostStack.x, hostStack.y);
    await expect(seat(page, "Rae (you)")).toContainText("99 chips · 1 bet");
    await expect(seat(guest, "Rae")).toContainText("99 chips · 1 bet");
    await expect(table(page)).toHaveCSS("cursor", "auto");
    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await guestBet.blur();
      await guest.screenshot({
        path: "docs/screenshots/blackjack-scene-bet-narrow.png",
      });
    }
    await guest.touchscreen.tap(guestStack.x, guestStack.y);
    await expect(seat(page, "Lee")).toContainText("7 bet");
    await expect(seat(guest, "Lee (you)")).toContainText("7 bet");
  } finally {
    await guestContext.close();
  }
});

test("only the active split hand accepts a scene hit and the keyboard can hit again", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/debug?table-motion=fast");
  await page.getByRole("button", { name: "Play blackjack" }).click();
  const debugTools = page.getByRole("button", { name: "Debug tools" });
  const scenario = page.getByRole("combobox", { name: "Scenario" });
  await debugTools.click();
  await scenario.selectOption("split_hand");
  await page.getByRole("button", { name: "Load scenario" }).click();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Split", exact: true }).click();
  await page.getByRole("button", { name: "Double", exact: true }).click();

  const hit = page.getByRole("button", { name: "Hit", exact: true });
  await expect(hit).toHaveAttribute("aria-keyshortcuts", "Alt+Shift+H");
  const active = page.locator(".table-hand-label[data-active=true]");
  await expect(active).toHaveText("10");
  await expect(page.locator(".table-label-layer")).toHaveAttribute(
    "data-table-motion",
    "idle",
  );

  await page.mouse.move(646, 609); // The doubled hand has already finished.
  await expect(table(page)).toHaveCSS("cursor", "auto");
  await page.mouse.click(646, 609);
  await page.mouse.click(720, 261); // Dealer's cards.
  await expect(active).toHaveText("10");

  await debugTools.click();
  await expect(scenario).toBeVisible();
  await page.keyboard.press("Alt+Shift+H");
  await page.mouse.click(794, 609); // Dismiss the debug popover.
  await expect(scenario).toBeHidden();
  await expect(active).toHaveText("10");
  await page.mouse.move(794, 609);
  await expect(table(page)).toHaveCSS("cursor", "pointer");

  if (process.env.UPDATE_SCREENSHOTS === "1") {
    await page.screenshot({ path: "docs/screenshots/blackjack-scene-hit.png" });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(active).toBeInViewport();
  await page.mouse.move(214, 430);
  await expect(table(page)).toHaveCSS("cursor", "pointer");
  if (process.env.UPDATE_SCREENSHOTS === "1") {
    await page.screenshot({
      path: "docs/screenshots/blackjack-scene-hit-narrow.png",
    });
  }
  await page.mouse.click(214, 430);
  await expect(active).toHaveText("19");
  await page.keyboard.press("Alt+Shift+H");
  const ownSeat = page
    .getByRole("list", { name: "Player hands" })
    .locator(":scope > li")
    .filter({ hasText: "Player (you)" });
  await expect(ownSeat).toContainText("23 total");
  await expect(hit).toHaveCount(0);
});
