import { expect, type Page, test } from "@playwright/test";
import { expectReadableTableLabels } from "./table-labels";

function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}

function seat(page: Page, name: string) {
  return page
    .getByRole("list", { name: "Player hands" })
    .locator(":scope > li")
    .filter({ has: page.getByText(name, { exact: true }) });
}

async function waitForTable(page: Page) {
  await expect(page.locator(".table-label-layer")).toHaveAttribute(
    "data-table-motion",
    "idle",
  );
}

async function screenshot(page: Page, file: string) {
  if (process.env.UPDATE_SCREENSHOTS === "1") {
    await waitForTable(page);
    await page.screenshot({ path: `docs/screenshots/${file}.png` });
  }
}

test("two regular-room players see splits, the four-hand limit and each payout", async ({
  page,
  browser,
  baseURL,
}) => {
  const guestContext = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
  });
  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    await page.getByRole("button", { name: "Host room" }).first().click();
    await page.getByLabel("Your nickname").fill("Rae");
    await page.getByLabel("Room name").fill("Blackjack Night");
    await page.getByLabel("Visibility").selectOption("private");
    await button(page, "Create blackjack room").click();
    await expect(page).toHaveURL(/room=[A-Z2-9]{5}/);

    const guest = await guestContext.newPage();
    await guest.goto(page.url());
    await guest.getByLabel("Your nickname").fill("Lee");
    await button(guest, "Join room").click();
    await expect(page.getByText("Lee", { exact: true })).toBeVisible();
    await button(page, "Start game").click();
    await page.getByRole("spinbutton", { name: "Custom bet" }).fill("5");
    await button(page, "Place bet").click();
    await guest.getByRole("spinbutton", { name: "Custom bet" }).fill("7");
    await button(guest, "Place bet").click();

    const hostSeat = seat(page, "Rae (you)");
    const guestViewOfHost = seat(guest, "Rae");
    const active = page.locator(".table-hand-label[data-active=true]");
    const split = button(page, "Split");
    await expect(split).toBeInViewport();
    await expect(button(guest, "Split")).toHaveCount(0);
    await split.click();
    await expect(active).toHaveText("11");
    await expect(guestViewOfHost.locator(".blackjack-hand")).toHaveText([
      /5 bet · 11 total/,
      /5 bet · 16 total/,
    ]);
    await expect(guestViewOfHost).toContainText("90 chips");
    await expect(guest.locator(".table-dealer-label")).toContainText(
      "10 showing",
    );

    await button(page, "Double").click();
    await expect(split).toBeInViewport();
    await screenshot(page, "blackjack-split");
    await split.click();
    await expect(active).toHaveText("10");
    await page.setViewportSize({ width: 390, height: 844 });
    await button(page, "Stand").click();
    await expect(split).toBeInViewport();
    await split.click();
    await expect(active).toHaveText("18");
    await expect(hostSeat.locator(".blackjack-hand")).toHaveText([
      /10 bet · 21 total/,
      /5 bet · 10 total/,
      /5 bet · 18 total/,
      /5 bet · 16 total/,
    ]);
    await expect(guestViewOfHost).toContainText("75 chips");
    for (const viewer of [page, guest]) await button(viewer, "Scores").click();
    const hostScores = [page, guest].map((viewer) =>
      viewer
        .getByRole("region", { name: "Blackjack scoreboard" })
        .getByRole("row")
        .filter({ has: viewer.getByRole("rowheader", { name: /^Rae/ }) }),
    );
    for (const row of hostScores) {
      await expect(row.getByRole("cell")).toHaveText(["2", "75", "25"]);
    }

    await button(page, "Stand").click();
    await expect(active).toHaveText("16");
    await expect(button(page, "Double")).toBeInViewport();
    await expect(split).toHaveCount(0);
    for (const [viewer, file] of [
      [page, "blackjack-split-narrow"],
      [guest, "blackjack-split-guest-narrow"],
    ] as const) {
      await waitForTable(viewer);
      await expectReadableTableLabels(viewer, 8);
      await screenshot(viewer, file);
    }
    await button(page, "Stand").click();
    await expect(button(guest, "Stand")).toBeInViewport();
    await expect(button(guest, "Split")).toHaveCount(0);
    await button(guest, "Stand").click();

    for (const view of [hostSeat, guestViewOfHost]) {
      await expect(view).toContainText("105 chips");
      await expect(view.locator(".blackjack-hand")).toHaveText([
        /10 bet · 21 total · Win/,
        /5 bet · 10 total · Loss/,
        /5 bet · 18 total · Win/,
        /5 bet · 16 total · Loss/,
      ]);
    }
    await expect(seat(guest, "Lee (you)")).toContainText(
      "7 bet · 17 total · Push",
    );
    await expect(button(page, "Next hand")).toBeVisible();
    for (const row of hostScores) {
      await expect(row.getByRole("cell")).toHaveText(["1", "105", "—"]);
    }
    await expectReadableTableLabels(page, 8);
    await expectReadableTableLabels(guest, 8);
  } finally {
    await guestContext.close();
  }
});
