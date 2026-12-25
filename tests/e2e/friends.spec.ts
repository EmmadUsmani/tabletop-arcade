import { expect, test } from "@playwright/test";
import { boardByLink, openCarriage, openPlatform, playSolo } from "./helpers";

test("two friends board by link, play, refresh and survive the host leaving", async ({
  page,
  browser,
}) => {
  const code = await openCarriage(page, "Blackjack", "Rae");
  expect(page.url()).toContain(`room=${code}`);
  const guestContext = await browser.newContext();
  const guest = await guestContext.newPage();
  await boardByLink(guest, page.url(), "Lee");
  await expect(page.getByText("2 aboard")).toBeVisible();
  await expect(page.locator(".plate")).toContainText("Lee");
  await expect(guest.getByText("Waiting for Rae to depart")).toBeVisible();

  await page.locator('input[name="hands"][value="5"]').click();
  await expect(guest.getByText("5 hands")).toBeVisible();
  await page.getByRole("button", { name: "Depart" }).click();
  for (const player of [page, guest]) {
    await expect(player.getByLabel("Hand 1 of 5")).toBeVisible();
    await player.getByRole("button", { name: /Deal me in/ }).click();
  }
  await expect(guest.locator('.total[data-own="true"]').first()).toBeVisible({
    timeout: 20_000,
  });

  await guest.reload();
  await expect(guest.getByLabel("Hand 1 of 5")).toBeVisible({
    timeout: 30_000,
  });
  await expect(guest.locator(".plate")).toContainText("Rae");

  await page.getByRole("button", { name: "Get off" }).click();
  await page.getByRole("button", { name: "Leave room" }).click();
  await expect(page.locator(".world[data-scene=home]")).toBeVisible();
  await expect(guest.locator(".plate")).toHaveCount(0);
  await guestContext.close();
});

test("a public train is listed, joined by ticket number, and fills up", async ({
  page,
  browser,
}) => {
  const code = await openCarriage(page, "Air hockey", "Rae");
  await page.locator('.stub input[name="visibility"][value="anyone"]').click();
  const other = await browser.newContext();
  const guest = await other.newPage();
  await openPlatform(guest);
  await expect(
    guest.getByRole("button", { name: /Rae’s air hockey/ }),
  ).toBeEnabled();
  await guest.getByRole("button", { name: "I have a ticket" }).click();
  await guest.getByLabel("Your nickname").fill("Lee");
  await guest.getByLabel("Room code").fill("XXXXX");
  await guest.getByRole("button", { name: "Board" }).click();
  await expect(guest.getByRole("alert")).toContainText("couldn't be found");
  await guest.getByLabel("Room code").fill(code.toLowerCase());
  await guest.getByRole("button", { name: "Board" }).click();
  await expect(guest.getByTestId("room-code")).toHaveText(code);

  const third = await browser.newContext();
  const late = await third.newPage();
  await openPlatform(late);
  await expect(
    late.getByRole("button", { name: /Rae’s air hockey/ }),
  ).toBeDisabled();

  await page.getByRole("button", { name: "Depart" }).click();
  await expect(guest.getByTestId("score")).toContainText("Rae 0");
  await expect(page.getByTestId("score")).toContainText("Lee 0");
  await other.close();
  await expect(
    page.getByText("Paused while a player reconnects"),
  ).toBeVisible();
  await third.close();
});

test("a host seats a CPU, sends it home and seats another", async ({
  page,
}) => {
  for (const car of ["Pool", "Air hockey"] as const) {
    await page.goto("about:blank");
    await page.addInitScript(() => sessionStorage.clear());
    await openCarriage(page, car, "Rae");
    const add = page.getByRole("button", { name: "Add a CPU" });
    const depart = page.getByRole("button", { name: "Depart" });
    await expect(depart).toBeDisabled();
    await add.click();
    await expect(depart).toBeEnabled();
    await page.getByRole("button", { name: /^Remove / }).click();
    await expect(depart).toBeDisabled();
    await add.click();
    await expect(depart).toBeEnabled();
  }
});

test("with the aim guide off nobody sees a guide", async ({
  page,
  browser,
}) => {
  await openCarriage(page, "Pool", "Rae");
  await page.locator('.stub input[name="aim"][value="off"]').click();
  const other = await browser.newContext();
  const guest = await other.newPage();
  await boardByLink(guest, `${page.url()}&inspect`, "Lee");
  await expect(guest.getByText("Aim guide off")).toBeVisible();
  await page.getByRole("button", { name: "Depart" }).click();
  await expect(page.getByText("Your break")).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await guest.waitForTimeout(800);
  const state = await guest.evaluate(() => {
    const { scene } = (
      window as unknown as {
        theatre: {
          scene: {
            room: { pool: { aim?: object } };
            ghost: { visible: boolean };
          };
        };
      }
    ).theatre;
    return { aim: !!scene.room.pool.aim, guide: scene.ghost.visible };
  });
  expect(state).toEqual({ aim: true, guide: false });
  await other.close();
});

test("every carriage has a CPU to play against", async ({ page }) => {
  for (const car of ["Blackjack", "Pool", "Air hockey"] as const) {
    await page.goto("about:blank");
    await playSolo(page, car);
    await expect(page.locator(`.carriage`)).toBeVisible({ timeout: 20_000 });
    await page.getByRole("button", { name: "Get off" }).click();
    await page.getByRole("button", { name: "Leave room" }).click();
    await expect(page.locator(".world[data-scene=home]")).toBeVisible();
  }
});
