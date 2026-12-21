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

async function startGame(host: Page, guest: Page) {
  await host.setViewportSize({ width: 1440, height: 900 });
  await host.goto("/");
  await host.getByRole("button", { name: "Multiplayer" }).click();
  await host.getByLabel("Your nickname").fill("Rae");
  await host.getByLabel("Room name").fill("Blackjack with Friends");
  await host.getByLabel("Visibility").selectOption("private");
  await host.getByLabel("Hands").selectOption("5");
  await button(host, "Create blackjack room").click();
  for (const name of ["CPU 1", "CPU 2"]) {
    await button(host, "Add CPU").click();
    await expect(host.getByText(name, { exact: true })).toBeVisible();
  }
  await guest.goto(await host.getByLabel("Invite link").inputValue());
  await guest.getByLabel("Your nickname").fill("Lee");
  await button(guest, "Join room").click();
  await expect(host.getByText("Lee", { exact: true })).toBeVisible();
  await button(host, "Start game").click();
}

async function betAndHit(host: Page, guest: Page, round: number) {
  for (const [page, bet] of [
    [host, "5"],
    [guest, "7"],
  ] as const) {
    await expect(
      page.getByRole("heading", { name: `Hand ${round} of 5` }),
    ).toBeVisible();
    await page.getByLabel("Bet (chips)").fill(bet);
    await button(page, "Place bet").click();
  }
  await button(host, "Hit").click();
  await expect(player(guest, "Rae")).toContainText("5 bet · 20 total");
  await expect(button(host, "Stand")).toBeEnabled();
}

test("two humans and two CPUs complete five hands through a refresh and a reconnect", async ({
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
    let cpu1Chips = 100;
    let cpu2Chips = 100;
    for (let round = 1; round <= 5; round += 1) {
      await betAndHit(host, guest, round);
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
      await expect(cpu1Result).toHaveText(/^[4-8] bet · 18 total · Loss$/);
      await expect(cpu2Result).toHaveText(
        /^(?:[6-9]|1[0-4]) bet · 20 total · Win$/,
      );
      await expect(cpu1.getByLabel("10 of diamonds")).toBeVisible();
      cpu1Chips -= Number.parseInt(await cpu1Result.innerText(), 10);
      cpu2Chips += Number.parseInt(await cpu2Result.innerText(), 10);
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
        await expect(player(page, rae)).toContainText(
          `${100 + round * 5} chips`,
        );
        await expect(player(page, rae)).toContainText("5 bet · 20 total · Win");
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

    for (const [page, suffix] of [
      [host, ""],
      [guest, "-narrow"],
    ] as const) {
      await expect(
        page.getByText("Game complete", { exact: true }),
      ).toBeVisible();
      const standings = page
        .getByRole("region", { name: "Final standings" })
        .getByRole("listitem");
      await expect(standings).toHaveText([
        `CPU 2${cpu2Chips} chips`,
        "Rae125 chips",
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
