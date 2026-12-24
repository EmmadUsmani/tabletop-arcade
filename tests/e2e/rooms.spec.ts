import { expect, type Page, test } from "@playwright/test";
import { expectReadableTableLabels } from "./table-labels";

async function createRoom(
  page: Page,
  name: string,
  visibility: "public" | "private",
  hands = "15",
) {
  await page.goto("/");
  await page.getByRole("button", { name: "Blackjack", exact: true }).click();
  await page.getByRole("button", { name: "Host room" }).click();
  await page.getByLabel("Your nickname").fill("Rae");
  await page.getByLabel("Room name").fill(name);
  await page.getByLabel("Visibility").selectOption(visibility);
  await page.getByLabel("Hands").selectOption(hands);
  await page.getByRole("button", { name: "Create blackjack room" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
}

function seat(page: Page, nickname: string) {
  return page
    .getByRole("region", { name: /^Players/ })
    .getByRole("listitem")
    .filter({ hasText: nickname });
}

function playerHand(page: Page, nickname: string) {
  return page
    .getByRole("list", { name: "Player hands" })
    .getByRole("listitem")
    .filter({ has: page.getByText(nickname, { exact: true }) });
}

async function expectFullScreenRoom(page: Page) {
  const canvas = page
    .getByRole("figure", { name: "Blackjack table" })
    .locator("canvas");
  await expect(canvas).toBeVisible();
  await expect(page.getByRole("banner")).toHaveCount(0);
  await expect
    .poll(() => canvas.boundingBox())
    .toEqual({
      x: 0,
      y: 0,
      ...page.viewportSize(),
    });
  expect(
    await page.evaluate(() => {
      window.scrollTo(200, 200);
      return {
        width: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight,
        x: window.scrollX,
        y: window.scrollY,
      };
    }),
  ).toEqual({ ...page.viewportSize(), x: 0, y: 0 });
}

test("a narrow room keeps the scene fixed while a full waiting panel scrolls", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await createRoom(page, "Friday Blackjack", "private", "5");
  const setup = page.getByRole("region", { name: "Room setup" });
  const start = page.getByRole("button", { name: "Start game" });
  const add = page.getByRole("button", { name: "Add CPU" });
  for (let count = 2; count <= 7; count += 1) {
    await add.click();
    await expect(
      page.getByRole("heading", { name: `Players ${count}/7` }),
    ).toBeVisible();
  }
  await expectFullScreenRoom(page);
  await expect(start).toBeInViewport();
  await expect(seat(page, "CPU 6")).not.toBeInViewport();
  await setup.focus();
  await page.keyboard.press("End");
  await expect(seat(page, "CPU 6")).toBeInViewport();
  await expect(start).toBeInViewport();
  await expectFullScreenRoom(page);

  if (process.env.UPDATE_SCREENSHOTS === "1") {
    await expect(page.getByText("Loading 3D preview…")).not.toBeVisible();
    await setup.evaluate((panel) => {
      panel.scrollTop = 0;
    });
    await page.getByLabel("Invite link").evaluate((input: HTMLInputElement) => {
      const { pathname, search } = new URL(input.value);
      input.value = `https://arcade.example${pathname}${search}`;
    });
    await page.screenshot({
      path: "docs/screenshots/blackjack-room-narrow.png",
    });
  }
  await start.click();
  await expect(
    page.getByRole("button", { name: "Place bet" }),
  ).toBeInViewport();
  await expectFullScreenRoom(page);
  const sceneSeats = page.locator(".table-seat-label");
  await expect(sceneSeats).toHaveCount(7);
  for (const sceneSeat of await sceneSeats.all()) {
    await expect(sceneSeat).toBeInViewport({ ratio: 0.98 });
  }
  for (const [index, personality] of [
    "Cautious",
    "Balanced",
    "Bold",
  ].entries()) {
    const nickname = `CPU ${index + 1}`;
    await expect(
      sceneSeats
        .filter({ hasText: nickname })
        .getByText(personality, { exact: true }),
    ).toBeInViewport({ ratio: 0.98 });
  }
  const textView = page.getByRole("region", { name: "Table details" });
  await expect(textView).not.toBeInViewport();
  const tableText = page.getByRole("button", { name: "Table text" });
  await tableText.click();
  await expect(tableText).toHaveAttribute("aria-pressed", "true");
  await expect(textView).toBeInViewport();
  await tableText.click();
  await expect(textView).not.toBeInViewport();
  await page.getByRole("button", { name: "Place bet" }).click();
  await expectReadableTableLabels(page, { dealtSeats: 7 });
  if (process.env.UPDATE_SCREENSHOTS === "1") {
    await page.screenshot({
      path: "docs/screenshots/blackjack-full-table-narrow.png",
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await expectFullScreenRoom(page);
    await expect
      .poll(async () => {
        const dealer = await page.locator(".table-dealer-label").boundingBox();
        return dealer ? Math.round(dealer.x + dealer.width / 2) : 0;
      })
      .toBe(720);
    await page.screenshot({
      path: "docs/screenshots/blackjack-full-table.png",
    });
  }
  await page.getByRole("button", { name: "Leave room" }).click();
  await expect(page.getByRole("banner")).toBeVisible();
});

test("the last seat at a full table can read every label on a narrow screen", async ({
  page,
  browser,
  baseURL,
}) => {
  const guestContext = await browser.newContext({
    baseURL,
    reducedMotion: "reduce",
    viewport: { width: 390, height: 700 },
  });
  try {
    await createRoom(page, "Blackjack Night", "private", "5");
    for (let count = 2; count <= 6; count += 1) {
      await page.getByRole("button", { name: "Add CPU" }).click();
      await expect(
        page.getByRole("heading", { name: `Players ${count}/7` }),
      ).toBeVisible();
    }
    const guest = await guestContext.newPage();
    await guest.goto(await page.getByLabel("Invite link").inputValue());
    await guest.getByLabel("Your nickname").fill("Lee at the Blackjack Bar");
    await guest.getByRole("button", { name: "Join room" }).click();
    await expect(
      page.getByRole("heading", { name: "Players 7/7" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Start game" }).click();
    const guestSeat = guest.locator(".table-seat-label").filter({
      hasText: "Lee at the Blackjack Bar (you)",
    });
    await expect(guestSeat).toContainText("100 chips");
    await expect(
      guestSeat.getByText("(you)", { exact: true }),
    ).toBeInViewport();
    await expectReadableTableLabels(guest, 8);
    await page.getByRole("button", { name: "Place bet" }).click();
    await guest.getByRole("button", { name: "Place bet" }).click();
    await expect(guestSeat).toContainText("10 bet");
    await expectReadableTableLabels(guest, { dealtSeats: 7 });

    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await guest.screenshot({
        path: "docs/screenshots/blackjack-full-table-guest-narrow.png",
      });
    }
    await guest.setViewportSize({ width: 320, height: 568 });
    await expectFullScreenRoom(guest);
    await expectReadableTableLabels(guest, { dealtSeats: 7 });
    await guest.setViewportSize({ width: 568, height: 320 });
    await expectFullScreenRoom(guest);
    await expectReadableTableLabels(guest, { dealtSeats: 7 });
    const scoreboard = guest.getByRole("region", {
      name: "Blackjack scoreboard",
    });
    await expect(scoreboard.getByRole("row")).toHaveCount(8);
    expect(
      await scoreboard
        .getByRole("columnheader")
        .evaluateAll((headers) =>
          headers.every((header) => header.scrollWidth <= header.clientWidth),
        ),
    ).toBe(true);
    const hostStand = page.getByRole("button", { name: "Stand", exact: true });
    await expect(
      hostStand.or(
        page.getByText(/^(Lee at the Blackjack Bar’s turn|Hand complete)$/),
      ),
    ).toBeVisible();
    if (await hostStand.isVisible()) await hostStand.click();
    const stand = guest.getByRole("button", { name: "Stand", exact: true });
    const complete = guest.getByText("Hand complete", { exact: true });
    await expect(stand.or(complete)).toBeInViewport({ ratio: 1 });
    await expectReadableTableLabels(guest, { dealtSeats: 7 });
    if (await stand.isVisible()) await stand.click();
    await expect(complete).toBeInViewport({ ratio: 1 });
    await expect(
      guest.getByText("Waiting for the host to start the next hand…"),
    ).toBeInViewport({ ratio: 1 });
    await expect(guest.locator(".blackjack-controls")).toBeInViewport({
      ratio: 1,
    });
    await expectReadableTableLabels(guest, { dealtSeats: 7 });
    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await guest.screenshot({
        path: "docs/screenshots/blackjack-full-table-guest-landscape.png",
      });
    }
  } finally {
    await guestContext.close();
  }
});

test("friends share a private room by code and by link, then hand over the host role", async ({
  page,
  context,
  browser,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const codeGuest = await browser.newContext({ baseURL });
  const linkGuest = await browser.newContext({ baseURL });
  const lee = await codeGuest.newPage();
  const iris = await linkGuest.newPage();
  await iris.setViewportSize({ width: 390, height: 844 });

  try {
    const name = "Evening Blackjack";
    await createRoom(page, name, "private");
    await expectFullScreenRoom(page);
    await expect(page.getByText(/private · waiting · 15 hands/i)).toBeVisible();
    await expect(seat(page, "Rae")).toContainText("Host");
    const code = await page
      .getByRole("region", { name: "Share room" })
      .locator("code")
      .innerText();
    expect(code).toMatch(/^[A-Z2-9]{5}$/);
    const invite = await page
      .getByRole("textbox", { name: "Invite link" })
      .inputValue();
    expect(new URL(invite).search).toBe(`?room=${code}`);
    await page.getByRole("button", { name: "Copy link" }).click();
    await expect(page.getByText("Link copied.")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      invite,
    );

    await lee.goto("/");
    await lee.getByRole("button", { name: "Blackjack", exact: true }).click();
    await lee.getByRole("button", { name: "Host room" }).click();
    await expect(lee.getByRole("status")).toHaveText("Connected");
    const browserList = lee.getByRole("region", { name: "Public rooms" });
    await expect(
      browserList.getByText("Loading public rooms…"),
    ).not.toBeVisible();
    await expect(browserList.getByText(name)).toHaveCount(0);
    await lee.getByRole("button", { name: "Join by code" }).click();
    await lee.getByLabel("Your nickname").fill("Lee");
    await lee.getByLabel("Room code").fill("00000");
    await lee.getByRole("button", { name: "Join room" }).click();
    await expect(lee.getByRole("alert")).toHaveText(
      "Enter a valid five-character room code.",
    );
    await lee.getByLabel("Room code").fill(code.toLowerCase());
    await lee.getByRole("button", { name: "Join room" }).click();
    await expect(seat(page, "Lee")).toBeVisible();
    await expect(seat(lee, "Lee")).toContainText("(you)");

    await iris.goto(invite);
    await expect(
      iris.getByRole("heading", { name: "Join room" }),
    ).toBeVisible();
    await iris.getByLabel("Your nickname").fill("Iris");
    await iris.getByRole("button", { name: "Join room" }).click();
    await expect(seat(iris, "Iris")).toContainText("(you)");
    await expectFullScreenRoom(iris);
    await expect(
      page.getByRole("heading", { name: "Players 3/7" }),
    ).toBeVisible();
    await expect(seat(lee, "Iris")).toBeVisible();

    await page.getByRole("button", { name: "Leave room" }).click();
    await expect(
      page.getByRole("heading", { name: "Blackjack", exact: true }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
    await expect(seat(lee, "Lee")).toContainText("Host");
    await expect(seat(iris, "Lee")).toContainText("Host");
    await expect(seat(iris, "Rae")).toHaveCount(0);
  } finally {
    await Promise.all([codeGuest.close(), linkGuest.close()]);
  }
});

test("two players complete five hands and see the same final standings", async ({
  page,
  browser,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const guestContext = await browser.newContext({ baseURL });
  const observerContext = await browser.newContext({ baseURL });
  const guest = await guestContext.newPage();
  const observer = await observerContext.newPage();
  await guest.setViewportSize({ width: 390, height: 844 });

  try {
    const name = "Friday Blackjack";
    await observer.goto("/");
    await observer
      .getByRole("button", { name: "Blackjack", exact: true })
      .click();
    await observer.getByRole("button", { name: "Host room" }).click();
    await createRoom(page, name, "public", "5");
    const listing = observer
      .getByRole("region", { name: "Public rooms" })
      .getByRole("listitem")
      .filter({ hasText: name });
    await expect(
      listing.getByRole("button", { name: `Join ${name}` }),
    ).toBeVisible();
    await guest.goto(
      await page.getByRole("textbox", { name: "Invite link" }).inputValue(),
    );
    await guest.getByLabel("Your nickname").fill("Lee");
    await guest.getByRole("button", { name: "Join room" }).click();
    await expect(seat(page, "Lee")).toBeVisible();
    await expect(guest.getByRole("button", { name: "Start game" })).toHaveCount(
      0,
    );

    await page.getByRole("button", { name: "Start game" }).click();
    await expectFullScreenRoom(page);
    await expectFullScreenRoom(guest);
    await expect(listing).toContainText(/Playing · 2\/7 seats/i);
    await expect(
      listing.getByRole("button", { name: `Join ${name}` }),
    ).toHaveCount(0);
    const table = page
      .getByRole("figure", { name: "Blackjack table" })
      .locator("canvas");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const captureTable = () =>
      table.screenshot({ style: ".room-view { visibility: hidden; }" });

    for (let round = 1; round <= 5; round++) {
      const heading = `Hand ${round} of 5`;
      await expect(page.getByRole("heading", { name: heading })).toBeVisible();
      await expect(guest.getByRole("heading", { name: heading })).toBeVisible();
      if (round === 1) {
        await expect(
          page.locator(".table-seat-label").filter({ hasText: "Rae (you)" }),
        ).toContainText("100 chips");
      }
      await page.getByLabel("Bet (chips)").fill("12");
      await page.getByRole("button", { name: "Place bet" }).click();
      await expect(page.getByText("Waiting for bets…")).toBeVisible();
      let emptyTable: Buffer | undefined;
      if (round === 1) {
        await page.reload();
        await expect(page.getByText("Waiting for bets…")).toBeVisible();
        await expect(
          page.locator(".table-seat-label").filter({ hasText: "Rae (you)" }),
        ).toContainText("88 chips · 12 bet");
        await expect(table).toBeVisible();
        await expect(page.getByText("Loading 3D preview…")).not.toBeVisible();
        emptyTable = await captureTable();
      }
      await guest.getByLabel("Bet (chips)").fill("8");
      await guest.getByRole("button", { name: "Place bet" }).click();

      const hostTurn = page.getByText("Your turn", { exact: true });
      const guestTurn = page.getByText("Lee’s turn", { exact: true });
      const complete = page.getByText(
        round === 5 ? "Game complete" : "Hand complete",
        { exact: true },
      );
      const hidden = page.getByLabel("Face-down card");
      await expect(hostTurn.or(guestTurn).or(complete)).toBeVisible();
      if (!(await complete.isVisible())) {
        await expect(hidden).toBeVisible();
        await expect(guest.getByLabel("Face-down card")).toBeVisible();
      }
      if (emptyTable) {
        const bettingTable = emptyTable;
        await expect
          .poll(async () => bettingTable.equals(await captureTable()))
          .toBe(false);
        if (process.env.UPDATE_SCREENSHOTS === "1") {
          await expect(
            guest.getByRole("region", { name: "Dealer" }),
          ).toBeVisible();
          await expect(
            guest.getByText("Loading 3D preview…"),
          ).not.toBeVisible();
          for (const tab of [page, guest]) {
            await expect(tab.locator(".table-label-layer")).toHaveAttribute(
              "data-table-motion",
              "idle",
            );
          }
          await page.screenshot({
            path: "docs/screenshots/blackjack-playing.png",
          });
          await guest.screenshot({
            path: "docs/screenshots/blackjack-playing-narrow.png",
          });
        }
      }
      if (await hostTurn.isVisible()) {
        await expect(page.getByRole("button", { name: "Stand" })).toBeVisible();
        for (const tab of [page, guest]) {
          await expect(
            tab.getByRole("timer", { name: "Time to act" }),
          ).toHaveCount(0);
        }
        if (round === 1) {
          await page.getByRole("button", { name: "Hit", exact: true }).click();
          await expect(
            page.getByRole("button", { name: "Double", exact: true }),
          ).toHaveCount(0);
        }
        if (await hostTurn.isVisible())
          await page.getByRole("button", { name: "Stand" }).click();
      }
      await expect(guestTurn.or(complete)).toBeVisible();
      if (await guestTurn.isVisible()) {
        await guest
          .getByRole("button", { name: round === 1 ? "Double" : "Stand" })
          .click();
      }
      await expect(complete).toBeVisible();
      await expect(hidden).toHaveCount(0);
      const dealer = page.getByRole("region", { name: "Dealer" });
      await expect(dealer.getByRole("listitem").first()).toBeVisible();
      await expect(guest.getByRole("region", { name: "Dealer" })).toHaveText(
        await dealer.innerText(),
        { useInnerText: true },
      );
      if (round < 5) {
        await expect(
          guest.getByRole("button", { name: "Next hand" }),
        ).toHaveCount(0);
        await page.getByRole("button", { name: "Next hand" }).click();
      }
    }

    const standings = page
      .getByRole("region", { name: "Final standings" })
      .getByRole("listitem");
    await expect(standings).toHaveCount(2);
    await expect(standings.first()).toHaveAttribute("value", "1");
    await expect(
      guest
        .getByRole("region", { name: "Final standings" })
        .getByRole("listitem"),
    ).toHaveText(await standings.allTextContents());
    await expect(listing).toContainText(/Finished · 2\/7 seats/i);
    await expect(page.getByRole("button", { name: "Next hand" })).toHaveCount(
      0,
    );
    expect(
      await guest.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(390);
    for (const tab of [page, guest]) {
      await expect(tab.locator(".table-standings")).toBeInViewport({
        timeout: 15_000,
      });
    }
  } finally {
    await Promise.all([guestContext.close(), observerContext.close()]);
  }
});

test("hosts manage settings and CPU seats while other players see live updates", async ({
  page,
  browser,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const guestContext = await browser.newContext({ baseURL });
  const observerContext = await browser.newContext({ baseURL });
  const guest = await guestContext.newPage();
  const observer = await observerContext.newPage();
  await guest.setViewportSize({ width: 390, height: 844 });

  try {
    const name = "Evening Blackjack";
    const newName = "After Dinner";
    await observer.goto("/");
    await observer
      .getByRole("button", { name: "Blackjack", exact: true })
      .click();
    await observer.getByRole("button", { name: "Host room" }).click();
    const directory = observer.getByRole("region", { name: "Public rooms" });
    const listing = directory.getByRole("listitem").filter({ hasText: name });
    const renamed = directory
      .getByRole("listitem")
      .filter({ hasText: newName });
    await createRoom(page, name, "public");
    const link = await page
      .getByRole("textbox", { name: "Invite link" })
      .inputValue();
    const addCPU = page.getByRole("button", { name: "Add CPU" });
    await addCPU.click();
    await expect(seat(page, "CPU 1")).toContainText("Cautious");
    await expect(listing).toContainText("2/7 seats");

    await guest.goto(link);
    await guest.getByLabel("Your nickname").fill("Lee");
    await guest.getByRole("button", { name: "Join room" }).click();
    await expect(seat(guest, "CPU 1")).toContainText("Cautious");
    await expect(listing).toContainText("3/7 seats");
    await expect(guest.getByText("Room settings", { exact: true })).toHaveCount(
      0,
    );
    await expect(guest.getByRole("button", { name: "Add CPU" })).toHaveCount(0);
    await expect(
      guest.getByRole("button", { name: "Remove CPU 1" }),
    ).toHaveCount(0);

    await page.getByText("Room settings", { exact: true }).click();
    const roomName = page.getByLabel("Room name");
    const visibility = page.getByLabel("Visibility");
    const hands = page.getByLabel("Hands");
    const autoStand = page.getByRole("checkbox", {
      name: "Auto-stand after 30 seconds",
    });
    const save = page.getByRole("button", { name: "Save settings" });
    await expect(roomName).toHaveValue(name);
    await expect(hands).toHaveValue("15");
    await expect(autoStand).not.toBeChecked();
    await roomName.fill("  ");
    await save.click();
    await expect(page.getByRole("alert")).toHaveText(
      "Enter a room name of 1–40 characters.",
    );
    await roomName.fill(newName);
    await visibility.selectOption("private");
    await hands.selectOption("20");
    await autoStand.check();
    await save.click();
    await expect(page.getByText("Settings saved.")).toBeVisible();
    await expect(guest.getByRole("heading", { name: newName })).toBeVisible();
    await expect(
      guest.getByText(/private · waiting · 20 hands/i),
    ).toBeVisible();
    await expect(listing).toHaveCount(0);
    await expect(renamed).toHaveCount(0);

    await visibility.selectOption("public");
    await save.click();
    await expect(renamed).toContainText("3/7 seats");
    await expect(guest.getByText(/public · waiting · 20 hands/i)).toBeVisible();
    await expect(
      page.getByRole("textbox", { name: "Invite link" }),
    ).toHaveValue(link);
    await addCPU.click();
    await expect(seat(page, "CPU 2")).toContainText("Balanced");
    await expect(seat(guest, "CPU 2")).toContainText("Balanced");
    await expect(renamed).toContainText("4/7 seats");
    await expect(
      page.getByRole("button", { name: "Start game" }),
    ).toBeEnabled();

    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await expect(page.getByText("Loading 3D preview…")).not.toBeVisible();
      await expect(page.locator("canvas")).toBeVisible();
      await page
        .getByRole("textbox", { name: "Invite link" })
        .evaluate((input: HTMLInputElement) => {
          const { pathname, search } = new URL(input.value);
          input.value = `https://arcade.example${pathname}${search}`;
        });
      await page.screenshot({
        path: "docs/screenshots/blackjack-room.png",
      });
    }

    await page.getByRole("button", { name: "Remove CPU 2" }).click();
    await expect(seat(guest, "CPU 2")).toHaveCount(0);
    await expect(renamed).toContainText("3/7 seats");
    await page.getByRole("button", { name: "Leave room" }).click();
    await expect(seat(guest, "Lee")).toContainText("Host");
    await guest.getByText("Room settings", { exact: true }).click();
    await expect(guest.getByLabel("Room name")).toHaveValue(newName);
    await expect(guest.getByLabel("Hands")).toHaveValue("20");
    const guestAutoStand = guest.getByRole("checkbox", {
      name: "Auto-stand after 30 seconds",
    });
    await expect(guestAutoStand).toBeChecked();
    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await expect(guest.locator("canvas")).toBeVisible();
      await guest
        .getByRole("textbox", { name: "Invite link" })
        .evaluate((input: HTMLInputElement) => {
          const { pathname, search } = new URL(input.value);
          input.value = `https://arcade.example${pathname}${search}`;
        });
      await guest.screenshot({
        path: "docs/screenshots/blackjack-room-settings-narrow.png",
      });
    }
    await guestAutoStand.uncheck();
    await guest.getByRole("button", { name: "Save settings" }).click();
    await expect(guest.getByText("Settings saved.")).toBeVisible();
    await guest.getByRole("button", { name: "Remove CPU 1" }).click();
    await expect(renamed).toContainText("1/7 seats");
    expect(
      await guest.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(390);
  } finally {
    await Promise.all([guestContext.close(), observerContext.close()]);
  }
});

for (const cpuCount of [0, 3]) {
  test(`a solo host completes five hands with ${cpuCount} CPUs`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.getByRole("button", { name: "Blackjack", exact: true }).click();
    await page.getByRole("button", { name: "Solo settings" }).click();
    await page.getByLabel("Your nickname").fill("Rae");
    await page.getByLabel("CPU opponents").selectOption(String(cpuCount));
    await page
      .getByRole("combobox", { name: "Hands", exact: true })
      .selectOption("5");
    await page.getByRole("button", { name: "Play blackjack" }).click();
    await expect(page.locator(".room-details")).toHaveText(
      "Single player · 5 hands",
    );
    await expect(page).toHaveURL(/\/$/);
    await expect(
      page.getByRole("region", { name: "Waiting room" }),
    ).toHaveCount(0);
    await expect(page.getByLabel("Invite link")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Debug tools" })).toHaveCount(
      0,
    );

    for (let round = 1; round <= 5; round += 1) {
      await expect(
        page.getByRole("heading", { name: `Hand ${round} of 5` }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Place bet" }).click();
      const complete = page.getByText(
        round === 5 ? "Game complete" : "Hand complete",
        { exact: true },
      );
      const yourTurn = page.getByText("Your turn", { exact: true });
      const cpuTurn = page.getByText(/^CPU \d+’s turn$/);
      await expect(yourTurn.or(cpuTurn).or(complete)).toBeVisible();
      if (await yourTurn.isVisible()) {
        await page.getByRole("button", { name: "Stand", exact: true }).click();
      }
      await expect(complete).toBeVisible({ timeout: 12_000 });
      for (let seatNumber = 1; seatNumber <= cpuCount; seatNumber += 1) {
        await expect(playerHand(page, `CPU ${seatNumber}`)).toContainText(
          /\d+ bet · \d+ total · (Win|Loss|Push|Blackjack)/,
        );
      }
      if (round < 5)
        await page.getByRole("button", { name: "Next hand" }).click();
    }

    const standings = page.getByRole("region", { name: "Final standings" });
    await expect(standings.getByRole("listitem")).toHaveCount(cpuCount + 1);
    await expect(standings.getByText("Rae", { exact: true })).toBeVisible();
    for (let seatNumber = 1; seatNumber <= cpuCount; seatNumber += 1) {
      await expect(
        standings.getByText(`CPU ${seatNumber}`, { exact: true }),
      ).toBeVisible();
    }
    if (cpuCount && process.env.UPDATE_SCREENSHOTS === "1") {
      await expect(page.locator(".table-standings")).toBeInViewport();
      await page.screenshot({
        path: "docs/screenshots/blackjack-solo.png",
      });
    }
    await page.getByRole("button", { name: "Exit game" }).click();
    await expect(
      page.getByRole("heading", { name: "Single player" }),
    ).toBeVisible();
  });
}

test("two humans see the same CPU hand and payout", async ({
  page,
  browser,
  baseURL,
}) => {
  const guestContext = await browser.newContext({ baseURL });
  const guest = await guestContext.newPage();
  try {
    await createRoom(page, "Blackjack with Friends", "private", "5");
    await guest.goto(
      await page.getByRole("textbox", { name: "Invite link" }).inputValue(),
    );
    await guest.getByLabel("Your nickname").fill("Lee");
    await guest.getByRole("button", { name: "Join room" }).click();
    await expect(seat(page, "Lee")).toBeVisible();
    await page.getByRole("button", { name: "Add CPU" }).click();
    await expect(seat(guest, "CPU 1")).toBeVisible();
    await page.getByRole("button", { name: "Start game" }).click();
    for (const participant of [page, guest]) {
      const cpu = playerHand(participant, "CPU 1");
      await expect(cpu).toContainText("Cautious");
      await expect(
        participant.locator(".table-seat-label").filter({ hasText: "CPU 1" }),
      ).toContainText("Cautious");
      await expect(cpu.locator(".blackjack-hand > span")).toHaveText(
        /^[4-8] bet$/,
      );
    }
    await page.getByRole("button", { name: "Place bet" }).click();
    await guest.getByRole("button", { name: "Place bet" }).click();

    for (const participant of [page, guest]) {
      const yourTurn = participant.getByText("Your turn", { exact: true });
      const leeTurn = participant.getByText("Lee’s turn", { exact: true });
      const cpuTurn = participant.getByText("CPU 1’s turn", { exact: true });
      const complete = participant.getByText("Hand complete", { exact: true });
      await expect(yourTurn.or(leeTurn).or(cpuTurn).or(complete)).toBeVisible();
      if (await yourTurn.isVisible()) {
        await participant
          .getByRole("button", { name: "Stand", exact: true })
          .click();
      }
      await expect(participant.getByRole("alert")).toHaveCount(0);
    }

    await expect(
      page.getByText("Hand complete", { exact: true }),
    ).toBeVisible();
    await expect(
      guest.getByText("Hand complete", { exact: true }),
    ).toBeVisible();
    const cpu = playerHand(page, "CPU 1");
    await expect(cpu).toContainText(
      /\d+ bet · \d+ total · (Win|Loss|Push|Blackjack)/,
    );
    await expect(playerHand(guest, "CPU 1")).toHaveText(await cpu.innerText(), {
      useInnerText: true,
    });
  } finally {
    await guestContext.close();
  }
});

test("the public room browser updates and the host keeps their seat through reconnect and refresh", async ({
  page,
  browser,
  baseURL,
}) => {
  let attempts = 0;
  let disconnect: (() => Promise<void>) | undefined;
  let resume: () => void = () => {};
  const secondHeartbeat = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.routeWebSocket("**/ws", (socket) => {
    const server = socket.connectToServer();
    attempts += 1;
    if (attempts === 1) disconnect = () => socket.close({ code: 1012 });
    if (attempts === 2)
      server.onMessage(async (message) => {
        await secondHeartbeat;
        socket.send(message);
      });
  });
  const guestContext = await browser.newContext({ baseURL });
  const observerContext = await browser.newContext({ baseURL });
  const guest = await guestContext.newPage();
  const observer = await observerContext.newPage();

  try {
    await Promise.all([guest.goto("/"), observer.goto("/")]);
    await Promise.all(
      [guest, observer].map((client) =>
        client.getByRole("button", { name: "Host room" }).click(),
      ),
    );
    const name = "Sunday Cards";
    const directory = observer.getByRole("region", { name: "Public rooms" });
    const listing = directory.getByRole("listitem").filter({ hasText: name });
    await expect(
      directory.getByText("Loading public rooms…"),
    ).not.toBeVisible();
    await expect(listing).toHaveCount(0);
    await createRoom(page, name, "public");
    await expect(listing).toContainText(/Blackjack · waiting · 1\/7 seats/i);

    const joinPublic = guest.getByRole("button", { name: `Join ${name}` });
    await joinPublic.click();
    await expect(guest.getByRole("alert")).toHaveText(
      "Enter a nickname of 1–24 characters.",
    );
    await guest.getByLabel("Your nickname").fill("Jules");
    await joinPublic.click();
    await expect(seat(page, "Jules")).toBeVisible();
    await expect(listing).toContainText("2/7 seats");

    if (!disconnect) throw new Error("The host socket did not open");
    await disconnect();
    await expect(page.getByRole("status")).toHaveText("Reconnecting…");
    await expect(seat(guest, "Rae")).toContainText("Reconnecting…");
    await expect(seat(guest, "Rae")).toContainText("Host");
    await expect(listing).toContainText("2/7 seats");
    resume();

    await expect(page.getByRole("status")).toHaveText("Connected");
    await expect(seat(guest, "Rae")).not.toContainText("Reconnecting…");
    await expect(seat(page, "Rae")).toContainText("(you)");
    await page.reload();
    await expect(seat(page, "Rae")).toContainText("Host");
    await expect(seat(page, "Rae")).toContainText("(you)");
    await expect(
      page.getByRole("heading", { name: "Players 2/7" }),
    ).toBeVisible();
    await expect(page.getByLabel("Your nickname")).toHaveCount(0);
    expect(attempts).toBe(3);
  } finally {
    resume();
    await Promise.all([guestContext.close(), observerContext.close()]);
  }
});
