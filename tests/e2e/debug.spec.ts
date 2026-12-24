import { expect, type Page, test } from "@playwright/test";
import {
  decodeWebSocketJson,
  type RoomSnapshot,
  serverMessageSchema,
} from "../../packages/shared/src";

async function captureDebugRoom(page: Page, name: string, game = "blackjack") {
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.getByText("Loading 3D preview…")).not.toBeVisible();
  const invite = page.getByRole("textbox", { name: "Invite link" });
  if (await invite.isVisible()) {
    await invite.evaluate((input: HTMLInputElement) => {
      const { pathname, search } = new URL(input.value);
      input.value = `https://arcade.example${pathname}${search}`;
    });
  }
  await page.screenshot({
    path: `docs/screenshots/${game}-debug${name}.png`,
  });
}

for (const { width, height, suffix } of [
  { width: 1440, height: 900, suffix: "" },
  { width: 390, height: 844, suffix: "-narrow" },
]) {
  test(`the debug game menu fills a ${width}×${height} viewport`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/debug");

    await expect(
      page.getByRole("heading", { name: "Debug games" }),
    ).toBeInViewport();
    await expect(page.getByRole("status")).toHaveText("Connected");
    const viewport = page.locator(".voyage");
    await expect(viewport.locator(".deck-photo")).toBeVisible();
    await expect
      .poll(() => viewport.boundingBox())
      .toEqual({ x: 0, y: 0, width, height });
    await expect(page.getByText("Loading 3D preview…")).toBeHidden();
    for (const game of ["blackjack", "pool", "air hockey"]) {
      const play = page.getByRole("button", { name: `Play ${game}` });
      await expect(play).toBeInViewport();
      await expect(play).toBeEnabled();
    }
    expect(
      await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.scrollHeight,
      ]),
    ).toEqual([width, height]);

    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await page.screenshot({
        path: `docs/screenshots/debug-games${suffix}.png`,
      });
    }
  });
}

test("the public debug game list opens a playable blackjack room in one click", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/debug");
  await expect(
    page.getByRole("heading", { name: "Debug games" }),
  ).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Connected");
  await expect(page.getByText("5 hands · 3 CPU opponents")).toBeVisible();
  await expect(
    page.getByRole("checkbox", { name: "Auto-stand after 30 seconds" }),
  ).not.toBeChecked();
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
    await captureDebugRoom(page, "");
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
    await observer.getByRole("button", { name: "Join a room" }).click();
    const publicRooms = observer.getByRole("region", { name: "Public rooms" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.getByRole("button", { name: "Host friends" }).click();
    await page.getByRole("button", { name: "Blackjack", exact: true }).click();
    await page.getByLabel("Your nickname").fill("Rae");
    await page.getByLabel("Visibility").selectOption("public");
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
    const tools = page.getByRole("button", { name: "Debug tools" });
    const scenario = page.getByRole("combobox", { name: "Scenario" });
    await expect(scenario).toBeHidden();
    await tools.focus();
    await page.keyboard.press("Enter");
    await expect(scenario).toBeInViewport();
    expect(
      await page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight,
      })),
    ).toEqual({ width: 390, height: 844 });
    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await captureDebugRoom(page, "-narrow");
    }
    await scenario.focus();
    await page.keyboard.press("Escape");
    await expect(tools).toBeFocused();
    await expect(scenario).toBeHidden();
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
    await page.getByRole("button", { name: "Join a room" }).click();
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
  await page.getByRole("button", { name: "Debug tools" }).click();
  const autoPlay = page.getByRole("button", { name: "All-CPU auto-play" });
  const speed = page.getByRole("combobox", { name: "Auto-play speed" });
  await expect(speed).toHaveValue("normal");
  await speed.selectOption("fast");
  await expect(speed).toHaveValue("fast");
  await expect(autoPlay).toHaveAttribute("aria-pressed", "false");
  await autoPlay.click();
  await expect(autoPlay).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Place bet" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Hand 2 of 5" })).toBeVisible({
    timeout: 20_000,
  });
  if (process.env.UPDATE_SCREENSHOTS === "1") {
    await captureDebugRoom(page, "-autoplay");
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
  await expect(standings.getByText("Player", { exact: true })).toBeVisible();
});

test("a copied debug link seats a second human in the same game", async ({
  page,
  context,
  browser,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/debug");
  await page.getByRole("button", { name: "Play blackjack" }).click();
  await page.getByRole("button", { name: "Debug tools" }).click();
  await page
    .getByRole("combobox", { name: "Scenario" })
    .selectOption("split_hand");
  await page.getByRole("button", { name: "Load scenario" }).click();
  const stand = page.getByRole("button", { name: "Stand", exact: true });
  await expect(stand).toBeVisible();
  const invite = await page
    .getByRole("textbox", { name: "Invite link" })
    .inputValue();
  expect(invite).toBe(page.url());
  expect(new URL(invite).pathname).toBe("/debug");
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(page.getByText("Link copied.")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toBe(invite);

  const guestContext = await browser.newContext({ baseURL });
  try {
    const guest = await guestContext.newPage();
    await guest.setViewportSize({ width: 390, height: 844 });
    await guest.goto(copied);
    await expect(
      guest.getByRole("heading", { name: "Join debug room" }),
    ).toBeInViewport();
    await expect
      .poll(() => guest.locator(".voyage").boundingBox())
      .toEqual({ x: 0, y: 0, width: 390, height: 844 });
    await guest.getByLabel("Your nickname").fill("Lee");
    await guest.getByRole("button", { name: "Join room" }).click();
    const hostList = page.getByRole("list", { name: "Player hands" });
    const guestList = guest.getByRole("list", { name: "Player hands" });
    const hostView = hostList.locator(":scope > li").filter({ hasText: "Lee" });
    const guestView = guestList
      .locator(":scope > li")
      .filter({ hasText: "Lee (you)" });
    await expect(hostView).toContainText("Joins next hand");
    await expect(guestView).toContainText("Joins next hand");
    await expect(guestList.locator(":scope > li")).toHaveCount(5);
    await guest.getByRole("button", { name: "Share room" }).click();
    await expect(
      guest.getByRole("textbox", { name: "Invite link" }),
    ).toHaveValue(invite);
    await expect(
      guest.getByRole("button", { name: "Load scenario" }),
    ).toHaveCount(0);
    await expect(
      guest.getByRole("button", { name: "Stand", exact: true }),
    ).toHaveCount(0);
    await expect(stand).toBeVisible();
    expect(
      await guest.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(390);
    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await captureDebugRoom(page, "-invite");
    }

    await guest.reload();
    await expect(guestView).toContainText("Joins next hand");
    await page.keyboard.press("Escape");
    await stand.click();
    await page.getByRole("button", { name: "Next hand" }).click();
    await expect(
      guest.getByRole("heading", { name: "Hand 2 of 5" }),
    ).toBeVisible();
    await expect(guestView).toContainText("100 chips");
    await guest.getByRole("button", { name: "Place bet" }).click();
    await expect(hostView).toContainText("10 bet");
    await expect(guestView).toContainText("10 bet");
  } finally {
    await guestContext.close();
  }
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
    await page.bringToFront();
    await expect(page.locator(".table-dealer-label")).toBeVisible({
      timeout: 15_000,
    });

    const tools = page.getByRole("button", { name: "Debug tools" });
    const scenario = page.getByRole("combobox", { name: "Scenario" });
    const load = page.getByRole("button", { name: "Load scenario" });
    const ownSeat = page
      .getByRole("list", { name: "Player hands" })
      .locator(":scope > li")
      .filter({ hasText: "Player (you)" });
    const dealer = page.getByRole("region", { name: "Dealer" });
    await tools.click();
    await scenario.selectOption({ label: "Split hand" });
    await load.click();
    await page.keyboard.press("Escape");
    await expect(ownSeat.getByLabel("8 of hearts")).toBeVisible();
    await expect(ownSeat.getByLabel("8 of diamonds")).toBeVisible();
    await expect(dealer.getByLabel("Face-down card")).toBeVisible();
    await expect(dealer.getByRole("heading")).toHaveText("Dealer · 6 showing");
    await expect(page.locator(".table-dealer-label")).toContainText(
      "6 showing",
    );
    await expect(
      page.locator(".table-seat-label[data-active=true]"),
    ).toContainText("90 chips · 10 bet");
    await expect(
      page.locator(".table-hand-label[data-active=true]"),
    ).toHaveText("16");
    await page.getByRole("button", { name: "Split", exact: true }).click();
    await expect(ownSeat.getByRole("list", { name: "Cards" })).toHaveCount(2);
    await expect(ownSeat.getByText("80 chips")).toBeVisible();
    await expect(page.locator("canvas")).toBeVisible();
    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await captureDebugRoom(page, "-split");
    }

    await tools.click();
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

test("the turn clock survives refresh and passes play to the next human", async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(65_000);
  const guestContext = await browser.newContext({ baseURL });
  try {
    await page.setViewportSize({ width: 390, height: 640 });
    const guest = await guestContext.newPage();
    await guest.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/debug");
    await page
      .getByRole("checkbox", { name: "Auto-stand after 30 seconds" })
      .check();
    await page.getByRole("button", { name: "Play blackjack" }).click();
    await expect(page).toHaveURL(/\/debug\?room=[A-Z2-9]{5}$/);
    await guest.goto(page.url());
    await guest.getByLabel("Your nickname").fill("Lee");
    await guest.getByRole("button", { name: "Join room" }).click();
    await expect(
      page
        .getByRole("list", { name: "Player hands" })
        .getByText("Lee", { exact: true }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Debug tools" }).click();
    await page
      .getByRole("combobox", { name: "Scenario" })
      .selectOption("split_hand");
    await page.getByRole("button", { name: "Load scenario" }).click();
    await page.keyboard.press("Escape");

    const hostClock = page.getByRole("timer", { name: "Time to act" });
    const guestClock = guest.getByRole("timer", { name: "Time to act" });
    const hostStand = page.getByRole("button", { name: "Stand", exact: true });
    await expect(hostClock).toBeInViewport();
    await expect(hostStand).toBeInViewport();
    await expect(
      page.locator(".table-seat-label[data-active=true]"),
    ).toContainText("Player (you)");
    await expect(
      guest.getByText("Player’s turn", { exact: true }),
    ).toBeVisible();
    await expect(guestClock).toBeInViewport();
    const seconds = async (clock: typeof hostClock) =>
      Number.parseInt(await clock.innerText(), 10);
    expect(
      Math.abs((await seconds(hostClock)) - (await seconds(guestClock))),
    ).toBeLessThanOrEqual(2);

    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await captureDebugRoom(page, "-auto-stand-narrow");
      await captureDebugRoom(guest, "-auto-stand");
    }

    await expect.poll(() => seconds(hostClock)).toBeLessThanOrEqual(26);
    await page.reload();
    await expect(hostStand).toBeInViewport();
    expect(await seconds(hostClock)).toBeLessThanOrEqual(26);
    await expect(page.getByText("Five seconds or less to act.")).toBeAttached({
      timeout: 34_000,
    });
    await expect(page.getByText("Lee’s turn", { exact: true })).toBeVisible({
      timeout: 12_000,
    });
    await expect(hostStand).toHaveCount(0);
    await expect(guest.getByText("Your turn", { exact: true })).toBeVisible();
    await expect(
      guest.locator(".table-seat-label[data-active=true]"),
    ).toContainText("Lee (you)");
    expect(await seconds(guestClock)).toBeGreaterThan(25);
    await guest.getByRole("button", { name: "Stand", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Next hand" }),
    ).toBeInViewport();
    await expect(hostClock).toHaveCount(0);
    await expect(guestClock).toHaveCount(0);
  } finally {
    await guestContext.close();
  }
});

function observeDebugRoom(page: Page) {
  const rooms: RoomSnapshot[] = [];
  page.on("websocket", (socket) => {
    socket.on("framereceived", ({ payload }) => {
      const message = serverMessageSchema.safeParse(
        decodeWebSocketJson(payload),
      );
      if (!message.success) return;
      const { data } = message;
      if (data.type === "room_entered" || data.type === "room_updated")
        rooms.push(data.room);
    });
  });
  return rooms;
}

function debugTools(page: Page) {
  return page.getByRole("button", { name: "Debug tools" });
}

async function loadScenario(page: Page, scenario: string) {
  await page.getByRole("combobox", { name: "Scenario" }).selectOption(scenario);
  await page.getByRole("button", { name: "Load scenario" }).click();
}

async function copyDebugInvite(page: Page) {
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(page.getByText("Link copied.")).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toBe(page.url());
  expect(new URL(link).pathname).toBe("/debug");
  return link;
}

async function joinDebugRoom(page: Page, link: string, name: string) {
  await page.goto("/");
  await page.getByRole("button", { name: "Join a room" }).click();
  await expect(page.getByText("Loading public rooms…")).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Public rooms" }).getByText(name),
  ).toHaveCount(0);
  await page.goto(link);
  await expect(
    page.getByRole("heading", { name: "Join debug room" }),
  ).toBeVisible();
  await page.getByLabel("Your nickname").fill("Lee");
  await page.getByRole("button", { name: "Join room", exact: true }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(debugTools(page)).toHaveCount(0);
}

async function expectPoolPocketHousings(page: Page) {
  const table = page.getByRole("figure", { name: "Pool table" });
  await expect(table).toHaveAttribute("data-view", "overhead");
  await expect
    .poll(async () => {
      const png = await table.locator("canvas").screenshot({ scale: "css" });
      return page.evaluate(async (base64) => {
        const bytes = Uint8Array.from(atob(base64), (byte) =>
          byte.charCodeAt(0),
        );
        const frame = await createImageBitmap(new Blob([bytes]));
        const { width, height } = frame;
        const context = new OffscreenCanvas(width, height).getContext("2d", {
          willReadFrequently: true,
        });
        if (!context) throw new Error("Could not read the pool frame");
        context.drawImage(frame, 0, 0);
        frame.close();

        // The deck is teak too. Locate the teal cushion edges, then account
        // for the 80 mm wooden strip beyond the cushion on either side.
        const isWood = (red: number, green: number) =>
          red > 35 && red - green > 12;
        function railBounds(pixels: Uint8ClampedArray, axis: number) {
          let first = -1;
          let last = -1;
          for (let i = 0; i < pixels.length; i += 4) {
            if (
              (pixels[i + 1] ?? 0) > (pixels[i + 2] ?? 0) &&
              (pixels[i + 1] ?? 0) - (pixels[i] ?? 0) > 18 &&
              (pixels[i + 2] ?? 0) > (pixels[i] ?? 0) + 10
            ) {
              if (first < 0) first = i / 4;
              last = i / 4;
            }
          }
          const strip = ((last - first) * 0.08) / (axis + 0.13);
          return [first - strip, last + strip] as const;
        }
        const [left, right] = railBounds(
          context.getImageData(0, height / 2, width, 1).data,
          2.54,
        );
        const [top, bottom] = railBounds(
          context.getImageData(width * 0.4, 0, 1, height).data,
          1.27,
        );
        if (left === right || top === bottom) return [];

        return [-1, 1].flatMap((end) =>
          [-1, 0, 1].map((side) => {
            const read = (xInset: number, yInset: number) =>
              context.getImageData(
                Math.round(
                  (left + right) / 2 + side * (0.5 - xInset) * (right - left),
                ),
                Math.round(
                  (top + bottom) / 2 + end * (0.5 - yInset) * (bottom - top),
                ),
                1,
                1,
              ).data;
            const [openingRed = 255, openingGreen = 255] = read(0.057, 0.097);
            // Look across the rim. The polished teak includes dark grain and
            // individual fasteners that can occupy a single sample point.
            const rim = [0.011, 0.017, 0.023, 0.029, 0.035, 0.041].map((y) =>
              read(0.023, y),
            );
            return {
              darkOpening: openingRed < 45 && openingGreen < 35,
              woodBehind:
                rim.filter(([r = 0, g = 0]) => isWood(r, g)).length >= 2,
            };
          }),
        );
      }, png.toString("base64"));
    })
    .toEqual(Array(6).fill({ darkOpening: true, woodBehind: true }));
}

async function poolGuidePixels(page: Page, color: "cue" | "foul") {
  const frame = await page
    .getByRole("figure", { name: "Pool table" })
    .locator("canvas")
    .screenshot({ scale: "css" });
  return page.evaluate(
    async ({ base64, color }) => {
      const bytes = Uint8Array.from(atob(base64), (byte) => byte.charCodeAt(0));
      const image = await createImageBitmap(new Blob([bytes]));
      const { width, height } = image;
      const context = new OffscreenCanvas(width, height).getContext("2d", {
        willReadFrequently: true,
      });
      if (!context) throw new Error("Could not read the pool guide");
      context.drawImage(image, 0, 0);
      image.close();
      const { data } = context.getImageData(
        width * 0.15,
        height * 0.2,
        width * 0.7,
        height * 0.55,
      );
      let count = 0;
      for (let i = 0; i < data.length; i += 4) {
        const red = data[i] ?? 0;
        const green = data[i + 1] ?? 0;
        const blue = data[i + 2] ?? 0;
        const matches =
          color === "cue"
            ? red > 95 &&
              green > 165 &&
              blue > 150 &&
              green - red > 25 &&
              blue - red > 20
            : red > 215 && green < 130 && blue < 115;
        if (matches) count++;
      }
      return count;
    },
    { base64: frame.toString("base64"), color },
  );
}

test("8-ball pool debug presets and a copied invite share the same rack through a CPU win", async ({
  page,
  context,
  browser,
  baseURL,
}) => {
  const name = "Pool debug room";
  const rooms = observeDebugRoom(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/debug");
  await page.getByRole("button", { name: "Play pool" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page.locator(".room-details")).toContainText(
    /Private · playing · 8-ball/i,
  );
  const controls = page.getByRole("region", { name: "Pool controls" });
  await expect(controls.getByText("Your break")).toBeVisible();
  expect(rooms[0]?.players[1]).toMatchObject({
    kind: "cpu",
    nickname: "CPU 1",
  });

  await debugTools(page).click();
  await loadScenario(page, "ball_in_hand");
  await expect(controls.getByText("Your shot · Ball in hand")).toBeVisible();
  await expect(
    controls.getByRole("button", { name: "Confirm placement" }),
  ).toBeEnabled();
  if (process.env.UPDATE_SCREENSHOTS === "1")
    await captureDebugRoom(page, "-desktop", "pool");
  await loadScenario(page, "one_ball_left");
  await expect(controls.getByText("First contact · 3")).toBeVisible();
  await loadScenario(page, "break");
  await expect(controls.getByText("Your break")).toBeVisible();

  const link = await copyDebugInvite(page);
  const guestContext = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
  });
  try {
    const guest = await guestContext.newPage();
    await joinDebugRoom(guest, link, name);
    await expect(guest.getByText("Player to shoot")).toBeVisible();
    await page.bringToFront();
    await expect
      .poll(() => rooms.at(-1)?.players[1])
      .toMatchObject({ kind: "human", nickname: "Lee" });
    await page.keyboard.press("Escape");
    await controls
      .getByRole("slider", { name: "Aim", exact: true })
      .fill("180");
    await controls
      .getByRole("slider", { name: "Power", exact: true })
      .fill("5");
    await controls.getByRole("button", { name: "Shoot", exact: true }).click();
    await expect(
      guest.getByRole("button", { name: "Confirm placement" }),
    ).toBeEnabled({ timeout: 10_000 });
    await guest.getByRole("button", { name: "Confirm placement" }).click();
    await expect(
      guest.getByRole("button", { name: "Shoot", exact: true }),
    ).toBeEnabled();

    await page.bringToFront();
    await debugTools(page).click();
    await loadScenario(page, "shot_on_8");
    await expect(controls.getByText("First contact · 8")).toBeVisible();
    for (const spectator of [page, guest]) {
      const board = spectator.getByRole("region", { name: "Pool scoreboard" });
      await expect(board.locator('[aria-current="true"]')).toContainText(
        "Solids · 8",
      );
      await expect(board.getByText("Stripes")).toBeVisible();
      await expect(board.getByRole("img")).toHaveCount(13);
      await expect(
        board.getByRole("img", { name: "Ball 8", exact: true }),
      ).toHaveCount(0);
      await expect(
        board.getByRole("img", { name: "Ball 11", exact: true }),
      ).toHaveCount(0);
    }
    await page.keyboard.press("Escape");
    const aim = controls.getByRole("slider", { name: "Aim", exact: true });
    const spin = controls.getByRole("slider", { name: "Top / back spin" });
    const power = controls.getByRole("slider", { name: "Power", exact: true });
    const straight = await aim.inputValue();
    await power.fill("75");
    await spin.fill("-70");
    await aim.fill(String(Number(straight) + 4.5));
    await aim.blur();
    for (const [viewer, size] of [
      [page, "desktop"],
      [guest, "narrow"],
    ] as const) {
      await expect
        .poll(() => poolGuidePixels(viewer, "cue"))
        .toBeGreaterThan(5);
      if (process.env.UPDATE_SCREENSHOTS === "1") {
        await viewer.screenshot({
          path: `docs/screenshots/pool-guide-${size}.png`,
        });
      }
    }
    await aim.fill("190.7");
    for (const viewer of [page, guest]) {
      await expect
        .poll(() => poolGuidePixels(viewer, "foul"))
        .toBeGreaterThan(5);
    }
    await aim.fill(straight);
    await spin.fill("0");
    if (process.env.UPDATE_SCREENSHOTS === "1") {
      for (const [viewer, size] of [
        [page, "desktop"],
        [guest, "narrow"],
      ] as const) {
        await expect(
          viewer.getByRole("figure", { name: "Pool table" }).locator("canvas"),
        ).toBeVisible();
        await viewer.screenshot({
          path: `docs/screenshots/pool-scoreboard-${size}.png`,
        });
      }
    }
    await controls.getByRole("button", { name: "Overhead view" }).click();
    await expectPoolPocketHousings(page);
    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await page.screenshot({
        path: "docs/screenshots/pool-rails-overhead.png",
      });
    }
    await controls.getByRole("button", { name: "Aim view" }).click();
    await debugTools(page).click();
    const speed = page.getByRole("combobox", { name: "Auto-play speed" });
    await expect(speed).toHaveValue("normal");
    await speed.selectOption("fast");
    await expect(speed).toHaveValue("fast");
    const autoPlayStart = rooms.length;
    await page.getByRole("button", { name: "All-CPU auto-play" }).click();
    await page.keyboard.press("Escape");
    await expect(
      controls.getByRole("button", { name: "Shoot", exact: true }),
    ).toHaveCount(0);
    const autoPlaySummary = () =>
      rooms
        .slice(autoPlayStart)
        .map((room) =>
          room.game === "pool" ? room.pool?.shotSummary : undefined,
        )
        .find(Boolean);
    await expect.poll(autoPlaySummary).toBeDefined();
    // A noisy CPU shot can pocket the 8 and scratch, handing Lee the win.
    const scratched = autoPlaySummary()?.fouls.includes("scratch") === true;
    const result = scratched
      ? "Player loses on the 8 · Lee wins the rack"
      : "Player wins on the 8";
    await Promise.all(
      (
        [
          [page, "desktop"],
          [guest, "narrow"],
        ] as const
      ).map(async ([viewer, size]) => {
        const card = viewer.getByRole("region", { name: "Shot summary" });
        await expect(card.getByText(result, { exact: true })).toBeVisible({
          timeout: 10_000,
        });
        await expect(
          card.getByRole("img", { name: "Ball 8", exact: true }),
        ).toHaveCount(2);
        await expect(card.getByText("Scratch", { exact: true })).toHaveCount(
          scratched ? 1 : 0,
        );
        if (process.env.UPDATE_SCREENSHOTS === "1") {
          await viewer.screenshot({
            path: `docs/screenshots/pool-summary-${size}.png`,
          });
        }
      }),
    );
    for (const [viewer, winner] of [
      [page, scratched ? "Lee wins the rack" : "You win the rack"],
      [guest, scratched ? "You win the rack" : "Player wins the rack"],
    ] as const) {
      await expect(
        viewer.getByRole("region", { name: "Pool controls" }).getByText(winner),
      ).toBeVisible();
      await expect(
        viewer.getByRole("list", { name: "Recent turns" }),
      ).toHaveText(scratched ? "Player · Scratch" : "Player · Pocketed 8");
    }
    await expect.poll(() => poolGuidePixels(guest, "cue")).toBe(0);
  } finally {
    await guestContext.close();
  }
});

test("9-ball pool debug opens directly and shows the matching presets on a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/debug");
  await page
    .getByRole("combobox", { name: "Pool mode" })
    .selectOption("9-ball");
  await page.getByRole("button", { name: "Play pool" }).click();
  await expect(page.locator(".room-details")).toContainText(
    /Private · playing · 9-ball/i,
  );
  await debugTools(page).click();
  const scenario = page.getByRole("combobox", { name: "Scenario" });
  await expect(
    scenario.getByRole("option", { name: "Shot on the 8" }),
  ).toHaveCount(0);
  await loadScenario(page, "one_ball_left");
  await expect(page.getByText("First contact · 8")).toBeVisible();
  await expect(scenario).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  if (process.env.UPDATE_SCREENSHOTS === "1")
    await captureDebugRoom(page, "-narrow", "pool");
});

test("all-CPU pool plays a fresh 9-ball rack through to a winner", {
  tag: "@pool-autoplay",
}, async ({ page }) => {
  test.setTimeout(85_000);
  const rooms = observeDebugRoom(page);
  await page.goto("/debug");
  await page
    .getByRole("combobox", { name: "Pool mode" })
    .selectOption("9-ball");
  await page.getByRole("button", { name: "Play pool" }).click();
  await expect(page.getByText("Your break")).toBeVisible();
  await debugTools(page).click();
  await page
    .getByRole("combobox", { name: "Auto-play speed" })
    .selectOption("fast");
  await page.getByRole("button", { name: "All-CPU auto-play" }).click();
  await expect(page.getByText(/(You win|CPU [12] wins) the rack/)).toBeVisible({
    timeout: 70_000,
  });
  expect(rooms.at(-1)).toMatchObject({
    status: "finished",
    debugAutoplay: true,
    pool: {
      state: {
        mode: "9-ball",
        winnerId: expect.any(String),
        lastShot: { pocketed: expect.arrayContaining([9]), fouls: [] },
      },
    },
  });
});

test("air hockey debug presets, shared invites and CPU speed work in a live room", async ({
  page,
  context,
  browser,
  baseURL,
}) => {
  const name = "Air hockey debug room";
  const rooms = observeDebugRoom(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/debug");
  await page.getByRole("button", { name: "Play air hockey" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page.locator(".room-details")).toContainText(
    /Private · playing · First to 7/i,
  );
  await expect(
    page.getByRole("region", { name: "Air hockey score" }).getByText("CPU 1"),
  ).toBeVisible();
  const push = page.getByRole("button", { name: "Push shot" });
  await expect(push).toBeEnabled();

  await debugTools(page).click();
  const link = await copyDebugInvite(page);
  const guestContext = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
  });
  try {
    const guest = await guestContext.newPage();
    await joinDebugRoom(guest, link, name);
    const board = guest.getByRole("region", { name: "Air hockey score" });
    await expect(board.getByText("Player", { exact: true })).toBeVisible();
    await expect(
      guest.getByRole("button", { name: "Push shot" }),
    ).toBeEnabled();
    await page.bringToFront();

    await loadScenario(page, "face_off");
    await expect
      .poll(() =>
        rooms
          .filter(
            (room) =>
              room.game === "air_hockey" &&
              (room.airHockey?.frame.serveTicks ?? 0) > 0,
          )
          .at(-1),
      )
      .toMatchObject({
        airHockey: { frame: { score: [0, 0], puck: { x: 0, y: 0 } } },
      });
    await loadScenario(page, "puck_in_your_half");
    await expect
      .poll(() => rooms.at(-1))
      .toMatchObject({
        airHockey: { frame: { puck: { x: 0, y: expect.closeTo(0.41) } } },
      });
    if (process.env.UPDATE_SCREENSHOTS === "1")
      await captureDebugRoom(page, "-desktop", "air-hockey");

    const autoPlay = page.getByRole("button", { name: "All-CPU auto-play" });
    await autoPlay.click();
    await expect(autoPlay).toHaveAttribute("aria-pressed", "true");
    await expect(push).toHaveCount(0);
    await autoPlay.click();
    await expect(autoPlay).toHaveAttribute("aria-pressed", "false");
    await expect(push).toBeEnabled();

    await page.setViewportSize({ width: 390, height: 844 });
    await loadScenario(page, "six_six");
    await expect(board.getByText("6", { exact: true })).toHaveCount(2);
    await expect(
      page.getByRole("combobox", { name: "Scenario" }),
    ).toBeInViewport();
    const toolsBox = await debugTools(page).boundingBox();
    const scoreBox = await page.locator(".air-hockey-board").boundingBox();
    if (!toolsBox || !scoreBox)
      throw new Error("Expected the debug tools and score to be visible");
    expect(scoreBox.y).toBeGreaterThanOrEqual(toolsBox.y + toolsBox.height);
    if (process.env.UPDATE_SCREENSHOTS === "1")
      await captureDebugRoom(page, "-narrow", "air-hockey");
    await page
      .getByRole("combobox", { name: "Auto-play speed" })
      .selectOption("fast");
    await autoPlay.click();
    await expect(
      guest.getByRole("status").filter({ hasText: "You win!" }),
    ).toBeVisible();
    await expect(board.getByText("7", { exact: true })).toBeVisible();
    await expect(page.getByText("Lee wins!", { exact: true })).toBeVisible();
  } finally {
    await guestContext.close();
  }
});
