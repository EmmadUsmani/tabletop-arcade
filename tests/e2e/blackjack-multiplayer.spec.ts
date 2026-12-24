import { test as base, expect, type Page } from "@playwright/test";
import { expectReadableTableLabels } from "./table-labels";

const test = base.extend<{ guest: Page }>({
  guest: async ({ browser, baseURL }, use) => {
    const context = await browser.newContext({
      baseURL,
      viewport: { width: 390, height: 844 },
      reducedMotion: "reduce",
    });
    try {
      await use(await context.newPage());
    } finally {
      await context.close();
    }
  },
});

function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}

function player(page: Page, name: string) {
  return page
    .getByRole("list", { name: "Player hands" })
    .locator(":scope > li")
    .filter({ has: page.getByText(name, { exact: true }) });
}

function dealer(page: Page) {
  return page.getByRole("region", { name: "Dealer" });
}

async function startGame(
  host: Page,
  guest: Page,
  cpuNames = ["CPU 1", "CPU 2"],
) {
  await host.setViewportSize({ width: 1440, height: 900 });
  await host.goto("/");
  await host.getByRole("button", { name: "Host room" }).first().click();
  await host.getByLabel("Your nickname").fill("Rae");
  await host.getByLabel("Room name").fill("Blackjack with Friends");
  await host.getByLabel("Visibility").selectOption("private");
  await host.getByLabel("Hands").selectOption("5");
  await button(host, "Create blackjack room").click();
  for (const name of cpuNames) {
    await button(host, "Add CPU").click();
    await expect(host.getByText(name, { exact: true })).toBeVisible();
  }
  await guest.goto(await host.getByLabel("Invite link").inputValue());
  await guest.getByLabel("Your nickname").fill("Lee");
  await button(guest, "Join room").click();
  await expect(host.getByText("Lee", { exact: true })).toBeVisible();
  await button(host, "Start game").click();
}

type PieceFrame = {
  motion: string | undefined;
  shoe: number;
  discard: number;
  launched: number;
  landed: number;
};

async function observePieces(page: Page) {
  const layer = page.locator(".table-label-layer");
  await expect(layer).toHaveAttribute("data-shoe-cards", "312");
  await layer.evaluate((element: HTMLElement) => {
    const frames: PieceFrame[] = [];
    new MutationObserver(() => {
      const { tableMotion, shoeCards, discardCards, chipFlights } =
        element.dataset;
      const [launched = 0, landed = 0] = (chipFlights ?? "")
        .split("/")
        .map(Number);
      frames.push({
        motion: tableMotion,
        shoe: Number(shoeCards),
        discard: Number(discardCards),
        launched,
        landed,
      });
      element.dataset.pieceFrames = JSON.stringify(frames);
    }).observe(element, {
      attributes: true,
      attributeFilter: [
        "data-table-step",
        "data-shoe-cards",
        "data-discard-cards",
        "data-chip-flights",
      ],
    });
  });
  return async () =>
    JSON.parse(
      (await layer.getAttribute("data-piece-frames")) ?? "[]",
    ) as PieceFrame[];
}

test("both seats see cards leave the shoe and chips move through bet, win and loss", async ({
  page: host,
  guest,
}) => {
  await Promise.all(
    [host, guest].map((page) =>
      page.emulateMedia({ reducedMotion: "no-preference" }),
    ),
  );
  await startGame(host, guest, []);
  const observers = await Promise.all([host, guest].map(observePieces));
  for (const [page, bet] of [
    [host, "9"],
    [guest, "7"],
  ] as const) {
    await page.getByLabel("Custom bet").fill(bet);
    await button(page, "Place bet").click();
  }
  for (const page of [host, guest]) await button(page, "Stand").click();
  await expect(button(host, "Next hand")).toBeVisible({ timeout: 15_000 });

  for (const [index, page] of [host, guest].entries()) {
    const layer = page.locator(".table-label-layer");
    await expect(layer).toHaveAttribute("data-table-motion", "idle");
    await expect(layer).toHaveAttribute("data-shoe-cards", "305");
    await expect(layer).toHaveAttribute("data-discard-cards", "7");
    const frames = (await observers[index]?.()) ?? [];
    expect(frames).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ motion: "bet", launched: 5, landed: 5 }),
        expect.objectContaining({ motion: "deal", shoe: 306 }),
        expect.objectContaining({ motion: "payout", launched: 10, landed: 10 }),
        expect.objectContaining({ motion: "collect", launched: 3, landed: 3 }),
      ]),
    );
    if (process.env.TABLETOP_FAST_MOTION === "0") {
      expect(
        frames.some(
          ({ motion, launched }) =>
            motion === "bet" && launched > 1 && launched < 5,
        ),
      ).toBe(true);
      expect(
        frames.some(
          ({ motion, shoe }) => motion === "deal" && shoe > 306 && shoe < 312,
        ),
      ).toBe(true);
      expect(
        frames.some(
          ({ motion, discard }) =>
            motion === "discard" && discard > 0 && discard < 7,
        ),
      ).toBe(true);
    }
  }
  await guest.emulateMedia({ reducedMotion: "reduce" });
  await guest.reload();
  const guestTable = guest.locator(".table-label-layer");
  await expect(guestTable).toHaveAttribute("data-table-motion", "idle");
  await expect(guestTable).toHaveAttribute("data-shoe-cards", "305");
  await expect(guestTable).toHaveAttribute("data-discard-cards", "7");

  if (process.env.UPDATE_SCREENSHOTS === "1") {
    await button(host, "Next hand").click();
    for (const page of [host, guest]) await button(page, "Place bet").click();
    await expect(button(host, "Stand")).toBeVisible();
    await expect(guestTable).toHaveAttribute("data-shoe-cards", "299");
    await host.screenshot({
      path: "docs/screenshots/blackjack-physical-pieces.png",
    });
    await host.setViewportSize({ width: 390, height: 844 });
    await expect(host.locator(".table-dealer-label")).toBeInViewport();
    await host.screenshot({
      path: "docs/screenshots/blackjack-physical-pieces-narrow.png",
    });
  }
});

test("both blackjack scoreboards rank live chip counts and respect reduced motion", async ({
  page: host,
  guest,
}) => {
  await host.emulateMedia({ reducedMotion: "no-preference" });
  await startGame(host, guest, []);
  for (const viewer of [host, guest]) await button(viewer, "Scores").click();
  const boards = [host, guest].map((page) =>
    page.getByRole("region", { name: "Blackjack scoreboard" }),
  );
  for (const board of boards) {
    await expect(board.getByRole("columnheader")).toHaveText([
      "Place",
      "Player",
      "Chips",
      "Bet",
    ]);
    expect(
      await board
        .getByRole("columnheader")
        .evaluateAll((headers) =>
          headers.every((header) => header.scrollWidth <= header.clientWidth),
        ),
    ).toBe(true);
    await expect(board.locator("tbody tr")).toHaveText([
      /^1Rae( \(you\))?100—$/,
      /^1Lee( \(you\))?100—$/,
    ]);
    await board.locator("tbody").evaluate((body) => {
      const observer = new MutationObserver(() => {
        if (!body.firstElementChild?.textContent?.includes("Lee")) return;
        const animations = body.getAnimations({ subtree: true });
        body.setAttribute("data-sliding-rows", String(animations.length));
        observer.disconnect();
      });
      observer.observe(body, { childList: true });
    });
  }
  await host.getByLabel("Custom bet").fill("12");
  await button(host, "Place bet").click();
  for (const [index, board] of boards.entries()) {
    await expect(board.locator("tbody tr")).toHaveText([
      /^1Lee( \(you\))?100—$/,
      /^2Rae( \(you\))?8812$/,
    ]);
    await expect(board.locator("tbody")).toHaveAttribute(
      "data-sliding-rows",
      index === 0 ? "2" : "0",
    );
  }
});

async function betAndHit(host: Page, guest: Page, round: number, hostBet = 5) {
  for (const [page, bet] of [
    [host, String(hostBet)],
    [guest, "7"],
  ] as const) {
    await expect(
      page.getByRole("heading", { name: `Hand ${round} of 5` }),
    ).toBeVisible();
    await page.getByLabel("Custom bet").fill(bet);
    await button(page, "Place bet").click();
  }
  await button(host, "Hit").click();
  await expect(player(guest, "Rae")).toContainText(`${hostBet} bet · 20 total`);
  await expect(button(host, "Stand")).toBeEnabled();
}

test("CPU wagers chase the lead across five hands with a refresh and a reconnect", async ({
  page: host,
  guest,
}) => {
  let attempts = 0;
  let disconnect = async (): Promise<void> => {
    throw new Error("The guest socket did not open");
  };
  let resume = () => {};
  const reconnect = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await guest.routeWebSocket("**/ws", (socket) => {
    const server = socket.connectToServer();
    attempts += 1;
    if (attempts === 1) disconnect = () => socket.close({ code: 1012 });
    if (attempts === 2) {
      server.onMessage(async (message) => {
        await reconnect;
        socket.send(message);
      });
    }
  });

  try {
    await startGame(host, guest);
    const views = [
      [host, ""],
      [guest, "-narrow"],
    ] as const;
    let raeChips = 100;
    let cpu1Chips = 100;
    let cpu2Chips = 100;
    let previousCpu1Bet = 0;
    for (const [index, hostBet] of [5, 75, 25, 25, 50].entries()) {
      const round = index + 1;
      await betAndHit(host, guest, round, hostBet);
      if (round === 5 && process.env.UPDATE_SCREENSHOTS === "1") {
        for (const [page, suffix] of views) {
          await expectReadableTableLabels(page, { dealtSeats: 4 });
          await page.screenshot({
            path: `docs/screenshots/blackjack-cpu-betting${suffix}.png`,
          });
        }
      }
      if (round === 1) {
        await host.reload();
        const own = player(host, "Rae (you)");
        await expect(own).toContainText("95 chips");
        await expect(own.locator('[aria-current="true"]')).toContainText(
          "5 bet · 20 total",
        );
        await expect(own.getByLabel("8 of spades")).toBeVisible();
        await expect(dealer(host).getByLabel("Face-down card")).toBeVisible();
        await expect(button(host, "Double")).toHaveCount(0);
      }
      await button(host, "Stand").click();
      await expect(button(guest, "Stand")).toBeEnabled();

      if (round === 2) {
        const leeAtHost = player(host, "Lee");
        await disconnect();
        await expect(guest.getByRole("status")).toHaveText("Reconnecting…");
        await expect(leeAtHost).toContainText("Reconnecting…");
        await expect(
          host.getByText("Lee’s turn", { exact: true }),
        ).toBeVisible();
        await expect(button(guest, "Stand")).toBeDisabled();
        resume();
        await expect(leeAtHost).not.toContainText("Reconnecting…");
        const own = player(guest, "Lee (you)");
        await expect(own).toContainText("93 chips");
        await expect(own.locator('[aria-current="true"]')).toContainText(
          "7 bet · 19 total",
        );
        await expect(dealer(guest).getByLabel("Face-down card")).toBeVisible();
        expect(attempts).toBe(2);
      }
      await button(guest, "Stand").click();

      await expect(dealer(host).getByLabel("9 of diamonds")).toBeVisible();
      await expect(dealer(guest)).toHaveText(await dealer(host).innerText(), {
        useInnerText: true,
      });
      const cpu1 = player(host, "CPU 1");
      const cpu2 = player(host, "CPU 2");
      const cpu1Result = cpu1.locator(".blackjack-hand > span");
      const cpu2Result = cpu2.locator(".blackjack-hand > span");
      await expect(cpu1Result).toHaveText(/^\d+ bet · 18 total · Loss$/);
      await expect(cpu2Result).toHaveText(/^\d+ bet · 20 total · Win$/);
      await expect(cpu1.getByLabel("10 of diamonds")).toBeVisible();
      const cpu1Bet = Number.parseInt(await cpu1Result.innerText(), 10);
      const cpu2Bet = Number.parseInt(await cpu2Result.innerText(), 10);
      if (round === 1) {
        expect(cpu1Bet).toBeGreaterThanOrEqual(4);
        expect(cpu1Bet).toBeLessThanOrEqual(8);
        expect(cpu2Bet).toBeGreaterThanOrEqual(6);
        expect(cpu2Bet).toBeLessThanOrEqual(14);
      }
      if (round >= 3) {
        expect(raeChips).toBeGreaterThan(cpu2Chips);
        expect(cpu1Bet).toBeGreaterThan(previousCpu1Bet);
      }
      if (round === 5) {
        expect(raeChips - cpu1Chips).toBeGreaterThanOrEqual(100);
        expect(cpu1Bet).toBe(100);
        expect(cpu2Bet).toBe(raeChips - cpu2Chips + 1);
      }
      previousCpu1Bet = cpu1Bet;
      raeChips += hostBet;
      cpu1Chips -= cpu1Bet;
      cpu2Chips += cpu2Bet;
      await expect(cpu1).toContainText(`${cpu1Chips} chips`);
      await expect(cpu2).toContainText(`${cpu2Chips} chips`);
      await expect(player(guest, "CPU 1")).toHaveText(await cpu1.innerText(), {
        useInnerText: true,
      });
      await expect(player(guest, "CPU 2")).toHaveText(await cpu2.innerText(), {
        useInnerText: true,
      });
      for (const [page, rae, lee] of [
        [host, "Rae (you)", "Lee"],
        [guest, "Rae", "Lee (you)"],
      ] as const) {
        await expect(player(page, rae)).toContainText(`${raeChips} chips`);
        await expect(player(page, rae)).toContainText(
          `${hostBet} bet · 20 total · Win`,
        );
        await expect(player(page, lee)).toContainText("100 chips");
        await expect(player(page, lee)).toContainText(
          "7 bet · 19 total · Push",
        );
        await expect(page.getByRole("alert")).toHaveCount(0);
      }
      if (round < 5) {
        await expect(
          guest.getByText("Waiting for the host to start the next hand…"),
        ).toBeVisible();
        await button(host, "Next hand").click();
      }
    }

    for (const [page, suffix] of views) {
      await expect(
        page.getByText("Game complete", { exact: true }),
      ).toBeVisible();
      const standings = page
        .getByRole("region", { name: "Final standings" })
        .getByRole("listitem");
      await expect(standings).toHaveText([
        `Rae${raeChips} chips`,
        `CPU 2${cpu2Chips} chips`,
        "Lee100 chips",
        `CPU 1${cpu1Chips} chips`,
      ]);
      await expect(standings.first()).toHaveAttribute("value", "1");
      await expect(button(page, "Next hand")).toHaveCount(0);
      await expectReadableTableLabels(page, 6);
      if (process.env.UPDATE_SCREENSHOTS === "1") {
        await page.screenshot({
          path: `docs/screenshots/blackjack-standings${suffix}.png`,
        });
      }
    }
  } finally {
    resume();
  }
});

test("when the active host leaves, the remaining human can finish the hand and start the next", async ({
  page: host,
  guest,
}) => {
  await startGame(host, guest);
  await betAndHit(host, guest, 1);

  await button(host, "Leave room").click();
  await expect(host).toHaveURL(/\/$/);
  await expect(player(guest, "Rae")).toHaveCount(0);
  await expect(guest.getByText("Your turn", { exact: true })).toBeVisible();
  await expect(player(guest, "Lee (you)")).toContainText("7 bet · 19 total");
  await button(guest, "Stand").click();
  await expect(player(guest, "Lee (you)")).toContainText(
    "7 bet · 19 total · Push",
  );
  await expect(player(guest, "CPU 1")).toContainText("18 total · Loss");
  await expect(player(guest, "CPU 2")).toContainText("20 total · Win");

  await button(guest, "Next hand").click();
  await expect(
    guest.getByRole("heading", { name: "Hand 2 of 5" }),
  ).toBeVisible();
  await expect(button(guest, "Place bet")).toBeEnabled();
  await expect(guest.getByRole("alert")).toHaveCount(0);
});
