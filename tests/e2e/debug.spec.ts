import { expect, test } from "@playwright/test";

test("the public debug game list opens a playable blackjack room in one click", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("link", { name: "Debug games" }).click();
  await expect(page).toHaveURL(/\/debug$/);
  await expect(
    page.getByRole("heading", { name: "Debug games" }),
  ).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Connected");
  await expect(page.getByText("5 hands · 3 CPU opponents")).toBeVisible();
  await expect(page.locator("canvas")).toBeVisible();
  if (process.env.UPDATE_SCREENSHOTS === "1") {
    await page.screenshot({ path: "docs/screenshots/debug-games.png" });
  }

  await page.getByRole("button", { name: "Play blackjack" }).click();
  await expect(page).toHaveURL(/\/debug\?room=[A-Z2-9]{5}$/);
  await expect(
    page.getByRole("heading", { name: "Blackjack debug room" }),
  ).toBeVisible();
  await expect(page.getByText(/private · playing · 5 hands/i)).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Hand 1 of 5" }),
  ).toBeVisible();
  const players = page.getByRole("list", { name: "Player hands" });
  await expect(players.getByRole("listitem")).toHaveCount(4);
  await expect(players.getByText("Player (you)")).toBeVisible();
  for (const number of [1, 2, 3]) {
    await expect(
      players.getByText(`CPU ${number}`, { exact: true }),
    ).toBeVisible();
  }
  await page.getByRole("button", { name: "Place bet" }).click();
  const stand = page.getByRole("button", { name: "Stand", exact: true });
  const nextHand = page.getByRole("button", { name: "Next hand" });
  await expect(stand.or(nextHand)).toBeVisible({ timeout: 15_000 });
  if (await stand.isVisible()) await stand.click();
  await expect(nextHand).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("region", { name: "Dealer" })).toBeVisible();

  if (process.env.UPDATE_SCREENSHOTS === "1") {
    await page.screenshot({
      path: "docs/screenshots/blackjack-debug.png",
      fullPage: true,
    });
  }
  await nextHand.click();
  await expect(
    page.getByRole("heading", { name: "Hand 2 of 5" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Leave room" }).click();
  await expect(page).toHaveURL(/\/debug$/);
  await expect(
    page.getByRole("button", { name: "Play blackjack" }),
  ).toBeEnabled();
});

test("debug seats restore independently and stay out of the public room browser", async ({
  page,
  browser,
  baseURL,
}) => {
  const observerContext = await browser.newContext({ baseURL });
  const observer = await observerContext.newPage();
  const name = "Regular blackjack room";
  try {
    await observer.goto("/");
    const publicRooms = observer.getByRole("region", { name: "Public rooms" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.getByLabel("Your nickname").fill("Rae");
    await page.getByLabel("Room name").fill(name);
    await page.getByRole("button", { name: "Create blackjack room" }).click();
    await expect(page.getByRole("heading", { name })).toBeVisible();
    await expect(publicRooms.getByText(name)).toBeVisible();

    const sockets: string[] = [];
    page.on("websocket", (socket) =>
      sockets.push(new URL(socket.url()).pathname),
    );
    await page.goto("/debug/");
    await expect(
      page.getByRole("heading", { name: "Debug games" }),
    ).toBeVisible();
    await expect(page.getByRole("status")).toHaveText("Connected");
    await expect(
      page.getByRole("region", { name: "Public rooms" }),
    ).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(390);
    expect(sockets).toEqual(["/debug/ws"]);
    await page.getByRole("button", { name: "Play blackjack" }).click();
    const debugHeading = page.getByRole("heading", {
      name: "Blackjack debug room",
    });
    await expect(debugHeading).toBeVisible();
    await expect(
      page.getByRole("combobox", { name: "Scenario" }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(390);
    const debugUrl = page.url();
    await page.getByRole("button", { name: "Place bet" }).click();
    const ownHand = page
      .getByRole("list", { name: "Player hands" })
      .locator("li")
      .filter({ has: page.getByText("Player (you)") });
    await expect(ownHand).toContainText("10 bet");
    await page.reload();
    await expect(debugHeading).toBeVisible();
    await expect(ownHand).toContainText("10 bet");
    await expect(publicRooms.getByText("Blackjack debug room")).toHaveCount(0);

    await page.goto("/");
    await expect(page.getByRole("heading", { name })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Start game" }),
    ).toBeEnabled();
    await expect(
      page.getByRole("button", { name: "All-CPU auto-play" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Load scenario" }),
    ).toHaveCount(0);
    await page.getByText("Room settings", { exact: true }).click();
    await page.getByLabel("Visibility").selectOption("private");
    await page.getByRole("button", { name: "Save settings" }).click();
    await expect(publicRooms.getByText(name)).toHaveCount(0);

    await page.goto(debugUrl);
    await expect(debugHeading).toBeVisible();
    await page.getByRole("button", { name: "Leave room" }).click();
    await expect(
      page.getByRole("heading", { name: "Debug games" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Arcade home" }).click();
    await expect(page.getByRole("heading", { name })).toBeVisible();
    await expect(page.getByText(/private · waiting/i)).toBeVisible();
    await page.getByRole("button", { name: "Leave room" }).click();
    await expect(
      page.getByRole("heading", { name: "Public rooms" }),
    ).toBeVisible();
  } finally {
    await observerContext.close();
  }
});

test("a debug host can watch all seats auto-play or take back control", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/debug");
  await page.getByRole("button", { name: "Play blackjack" }).click();
  const autoPlay = page.getByRole("button", { name: "All-CPU auto-play" });
  await expect(autoPlay).toHaveAttribute("aria-pressed", "false");
  await autoPlay.click();
  await expect(autoPlay).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Place bet" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Hand 2 of 5" })).toBeVisible({
    timeout: 20_000,
  });
  if (process.env.UPDATE_SCREENSHOTS === "1") {
    await page.screenshot({
      path: "docs/screenshots/blackjack-debug-autoplay.png",
    });
  }

  await autoPlay.click();
  await expect(autoPlay).toHaveAttribute("aria-pressed", "false");
  await expect(
    page.getByRole("button", { name: /^(Place bet|Stand|Next hand)$/ }),
  ).toBeVisible({ timeout: 15_000 });
  await autoPlay.click();

  const standings = page.getByRole("region", { name: "Final standings" });
  await expect(standings).toBeVisible({ timeout: 60_000 });
  await expect(standings.getByRole("listitem")).toHaveCount(4);
  await expect(standings.getByText(/^Player ·/)).toBeVisible();
});

test("debug scenarios deal a pair, reveal dealer blackjack and jump to the final hand", async ({
  page,
  browser,
  baseURL,
}) => {
  const otherContext = await browser.newContext({ baseURL });
  try {
    const other = await otherContext.newPage();
    await page.setViewportSize({ width: 1440, height: 900 });
    await Promise.all([page.goto("/debug"), other.goto("/debug")]);
    await Promise.all(
      [page, other].map((tab) =>
        tab.getByRole("button", { name: "Play blackjack" }).click(),
      ),
    );

    const scenario = page.getByRole("combobox", { name: "Scenario" });
    const load = page.getByRole("button", { name: "Load scenario" });
    const ownSeat = page
      .getByRole("list", { name: "Player hands" })
      .locator(":scope > li")
      .filter({ hasText: "Player (you)" });
    const dealer = page.getByRole("region", { name: "Dealer" });
    await scenario.selectOption({ label: "Split hand" });
    await load.click();
    await expect(ownSeat.getByLabel("8 of hearts")).toBeVisible();
    await expect(ownSeat.getByLabel("8 of diamonds")).toBeVisible();
    await expect(dealer.getByLabel("Face-down card")).toBeVisible();
    await page.getByRole("button", { name: "Split", exact: true }).click();
    await expect(ownSeat.getByRole("list", { name: "Cards" })).toHaveCount(2);
    await expect(ownSeat.getByText("80 chips")).toBeVisible();
    await expect(page.locator("canvas")).toBeVisible();
    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await page.screenshot({
        path: "docs/screenshots/blackjack-debug-split.png",
        fullPage: true,
      });
    }

    await scenario.selectOption({ label: "Dealer blackjack" });
    await load.click();
    await expect(dealer.getByRole("heading")).toHaveText("Dealer · 21");
    await expect(dealer.getByLabel("A of spades")).toBeVisible();
    await expect(dealer.getByLabel("K of spades")).toBeVisible();
    await expect(ownSeat.getByText(/Loss$/)).toBeVisible();

    await scenario.selectOption({ label: "Final hand" });
    await load.click();
    await expect(
      page.getByRole("heading", { name: "Hand 5 of 5" }),
    ).toBeVisible();
    await expect(ownSeat.getByText("100 chips")).toBeVisible();
    await page.getByRole("button", { name: "All-CPU auto-play" }).click();
    const standings = page.getByRole("region", { name: "Final standings" });
    await expect(standings).toBeVisible({ timeout: 20_000 });
    await expect(standings.getByRole("listitem")).toHaveCount(4);
    await expect(page.getByRole("button", { name: "Next hand" })).toHaveCount(
      0,
    );

    await scenario.selectOption({ label: "Split hand" });
    await load.click();
    await expect(standings).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Split", exact: true }),
    ).toBeVisible();
    await expect(
      other.getByRole("heading", { name: "Hand 1 of 5" }),
    ).toBeVisible();
    await expect(
      other.getByRole("button", { name: "Place bet" }),
    ).toBeVisible();
  } finally {
    await otherContext.close();
  }
});
