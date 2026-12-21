import { expect, type Page, test } from "@playwright/test";
import { serverMessageSchema } from "../../packages/shared/src/protocol";

function layer(page: Page) {
  return page.locator(".table-label-layer");
}

async function observeSteps(page: Page) {
  await expect(layer(page)).toHaveAttribute("data-table-motion", "idle");
  await layer(page).evaluate((element: HTMLElement) => {
    element.dataset.observedSteps = "[]";
    new MutationObserver(() => {
      const { tableMotion, observedSteps } = element.dataset;
      if (tableMotion && tableMotion !== "idle") {
        const steps: string[] = JSON.parse(observedSteps ?? "[]");
        element.dataset.observedSteps = JSON.stringify([...steps, tableMotion]);
      }
    }).observe(element, {
      attributes: true,
      attributeFilter: ["data-table-step"],
    });
  });
  return async () =>
    JSON.parse((await layer(page).getAttribute("data-observed-steps")) ?? "[]");
}

test("two blackjack seats see the same ordered split, double, CPU turns and settlement", async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(75_000);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const guestContext = await browser.newContext({
    baseURL,
    reducedMotion: "no-preference",
  });
  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    const guest = await guestContext.newPage();
    await guest.setViewportSize({ width: 390, height: 844 });
    await page.goto("/debug?table-motion=fast");
    await page.getByRole("button", { name: "Play blackjack" }).click();
    await expect(page).toHaveURL(/room=[A-Z2-9]{5}/);
    await guest.goto(page.url());
    await guest.getByLabel("Your nickname").fill("Lee");
    await guest.getByRole("button", { name: "Join room" }).click();
    await expect(
      guest.locator(".table-seat-label").filter({ hasText: "Lee (you)" }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("list", { name: "Player hands" })
        .locator(":scope > li")
        .filter({ hasText: /CPU [123]/ })
        .filter({ hasText: /\d+ bet/ }),
    ).toHaveCount(3);
    const hostSteps = await observeSteps(page);
    const guestSteps = await observeSteps(guest);

    await page.getByRole("button", { name: "Debug tools" }).click();
    await page
      .getByRole("combobox", { name: "Scenario" })
      .selectOption("split_hand");
    await page.getByRole("button", { name: "Load scenario" }).click();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Split", exact: true }).click();
    await page.getByRole("button", { name: "Double", exact: true }).click();
    await page.getByRole("button", { name: "Hit", exact: true }).click();

    const opening = [
      "bet",
      "bet",
      "bet",
      "bet",
      "bet",
      "shuffle",
      "deal",
      "split",
      "split-deal",
      "split-deal",
      "double",
      "hit",
    ];
    await expect.poll(hostSteps, { timeout: 15_000 }).toEqual(opening);
    await expect.poll(guestSteps, { timeout: 15_000 }).toEqual(opening);
    await expect(layer(page)).toHaveAttribute("data-table-motion", "idle");
    await expect(
      page.locator(".table-seat-label[data-active=true]"),
    ).toContainText("70 chips · 30 bet");
    await expect(
      page.locator(".table-hand-label[data-active=true]"),
    ).toHaveText("19");
    await expect(guest.locator(".table-dealer-label")).toContainText(
      "6 showing",
    );

    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await page.screenshot({ path: "docs/screenshots/blackjack-double.png" });
      await page.setViewportSize({ width: 390, height: 844 });
      await expect
        .poll(async () => {
          const dealer = await page
            .locator(".table-dealer-label")
            .boundingBox();
          return dealer ? Math.round(dealer.x + dealer.width / 2) : 0;
        })
        .toBe(195);
      await page.screenshot({
        path: "docs/screenshots/blackjack-double-narrow.png",
      });
    }

    // Refreshing takes the current split layout and leaves the covered card in place.
    await guest.reload();
    const resumedSteps = await observeSteps(guest);
    await expect(
      guest.locator(".table-hand-label").filter({ hasText: /^21$/ }),
    ).toBeVisible();
    await expect(guest.locator(".table-dealer-label")).toContainText(
      "6 showing",
    );
    await expect.poll(resumedSteps).toEqual([]);

    await page.getByRole("button", { name: "Stand", exact: true }).click();
    await guest
      .getByRole("button", { name: "Stand", exact: true })
      .click({ timeout: 15_000 });
    const settlement = [
      "stand",
      "stand",
      "stand",
      "stand",
      "stand",
      "reveal",
      "dealer-hit",
      "payout",
      "collect",
      "collect",
      "collect",
      "collect",
      "collect",
      "discard",
    ];
    await expect
      .poll(hostSteps, { timeout: 15_000 })
      .toEqual([...opening, ...settlement]);
    await expect.poll(resumedSteps, { timeout: 15_000 }).toEqual(settlement);
    await expect(page.locator(".table-dealer-label")).toHaveText("Dealer20");

    await guest.emulateMedia({ reducedMotion: "reduce" });
    await page.getByRole("button", { name: "Next hand" }).click();
    await expect(
      guest.getByRole("heading", { name: "Hand 2 of 5" }),
    ).toBeVisible();
    await expect(guest.locator(".table-hand-label")).toHaveCount(0);
    await guest.getByRole("button", { name: "Place bet" }).click();
    await expect(
      guest.locator(".table-seat-label").filter({ hasText: "Lee (you)" }),
    ).toContainText("80 chips · 10 bet");
    await expect.poll(resumedSteps).toEqual(settlement);
    const firstRound = [...opening, ...settlement];
    await expect
      .poll(async () => (await hostSteps()).slice(firstRound.length))
      .toContain("bet");
    await expect(layer(page)).toHaveAttribute("data-table-motion", "idle");
    await expect(page.locator(".table-hand-label")).toHaveCount(0);
  } finally {
    await guestContext.close();
  }
});

function observeDealer(page: Page) {
  const updates: { kind: string; time: number }[] = [];
  let revision = -1;
  page.on("websocket", (socket) => {
    socket.on("framereceived", ({ payload }) => {
      if (typeof payload !== "string") return;
      const parsed = serverMessageSchema.safeParse(JSON.parse(payload));
      if (
        !parsed.success ||
        parsed.data.type !== "room_updated" ||
        parsed.data.room.game !== "blackjack"
      )
        return;
      const game = parsed.data.room.blackjack;
      if (!game || game.revision <= revision || game.round !== 1) return;
      revision = game.revision;
      if (game.phase === "dealer") {
        updates.push({
          kind: game.dealer[1] ? "revealed" : "covered",
          time: performance.now(),
        });
      } else if (["results", "clearing", "round_over"].includes(game.phase)) {
        updates.push({ kind: game.phase, time: performance.now() });
      }
    });
  });
  return updates;
}

test("dealer reveal, payouts and the results hold stay in sync for two seats", async ({
  page,
  browser,
  baseURL,
}) => {
  const normal = process.env.TABLETOP_FAST_MOTION === "0";
  const guestContext = await browser.newContext({
    baseURL,
    reducedMotion: "reduce",
  });
  try {
    const guest = await guestContext.newPage();
    await page.setViewportSize({ width: 1440, height: 900 });
    await guest.setViewportSize({ width: 390, height: 844 });
    const hostUpdates = observeDealer(page);
    const guestUpdates = observeDealer(guest);
    await page.goto("/debug");
    await page.getByRole("button", { name: "Play blackjack" }).click();
    await expect(page).toHaveURL(/room=[A-Z2-9]{5}/);
    await guest.goto(page.url());
    await guest.getByLabel("Your nickname").fill("Lee");
    await guest.getByRole("button", { name: "Join room" }).click();
    await expect(
      guest.getByRole("button", { name: "Place bet" }),
    ).toBeVisible();
    for (const seat of [page, guest]) {
      await expect(layer(seat)).toHaveAttribute("data-table-motion", "idle");
    }
    await page.getByRole("button", { name: "Debug tools" }).click();
    await page
      .getByRole("combobox", { name: "Scenario" })
      .selectOption("dealer_blackjack");
    await page.getByRole("button", { name: "Load scenario" }).click();
    await page.keyboard.press("Escape");

    if (normal && process.env.UPDATE_SCREENSHOTS === "1") {
      await Promise.all(
        [page, guest].map(async (seat) => {
          await expect(
            seat.getByText("Hand complete", { exact: true }),
          ).toBeVisible();
          await expect(
            seat.getByRole("button", { name: "Next hand" }),
          ).toHaveCount(0);
          await expect(seat.locator(".table-dealer-label")).toHaveText(
            "Dealer21",
          );
          await expect(
            seat.locator(".table-hand-label").filter({ hasText: "Loss" }),
          ).toHaveCount(5);
          await seat.screenshot({
            path:
              seat === page
                ? "docs/screenshots/blackjack-results-hold.png"
                : "docs/screenshots/blackjack-results-hold-narrow.png",
          });
        }),
      );
    }

    for (const seat of [page, guest]) {
      await expect(seat.getByLabel("K of spades")).toBeVisible();
    }
    await expect(page.getByRole("button", { name: "Next hand" })).toBeVisible({
      timeout: 12_000,
    });

    const sequence = [
      "covered",
      "revealed",
      "results",
      "clearing",
      "round_over",
    ];
    for (const updates of [hostUpdates, guestUpdates]) {
      await expect
        .poll(() => updates.map(({ kind }) => kind))
        .toEqual(sequence);
      const [covered, revealed, results, clearing] = updates;
      if (!covered || !revealed || !results || !clearing)
        throw new Error("Missing blackjack timing updates");
      expect(revealed.time - covered.time).toBeGreaterThan(
        normal ? 1_900 : 320,
      );
      expect(results.time - revealed.time).toBeGreaterThan(
        normal ? 1_000 : 150,
      );
      expect(clearing.time - results.time).toBeGreaterThan(
        normal ? 2_700 : 475,
      );
    }
    await page.getByRole("button", { name: "Next hand" }).click();
    await expect(
      guest.getByRole("heading", { name: "Hand 2 of 5" }),
    ).toBeVisible();
  } finally {
    await guestContext.close();
  }
});
