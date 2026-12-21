import { expect, type Page, test } from "@playwright/test";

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
