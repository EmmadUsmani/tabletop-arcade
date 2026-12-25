import { expect, test } from "@playwright/test";
import { loadScenario, openDebug, openPlatform, playSolo } from "./helpers";

test("a nameless solo player finishes a blackjack ride and starts another", async ({
  page,
}) => {
  await playSolo(page, "Blackjack", { cpus: "1", hands: "5" });
  await expect(page.getByLabel("Hand 1 of 5")).toBeVisible({ timeout: 20_000 });
  const standings = page.getByRole("region", { name: "Final standings" });
  const deal = page.getByRole("button", { name: /Deal me in/ });
  const stand = page.getByRole("button", { name: /^Stand/ });
  await expect(async () => {
    if (await deal.isVisible()) await deal.click({ timeout: 500 });
    if (await stand.isVisible()) await stand.click({ timeout: 500 });
    await expect(standings).toBeVisible({ timeout: 150 });
  }).toPass({ timeout: 75_000 });
  await expect(standings.getByText("Me (you)")).toBeVisible();
  await expect(standings.getByRole("listitem")).toHaveCount(2);
  await standings.getByRole("button", { name: "Ride again" }).click();
  await expect(page.getByLabel("Hand 1 of 5")).toBeVisible();
});

test("chips on the rail build a bet and the circle gives it back", async ({
  page,
}) => {
  await playSolo(page, "Blackjack", { cpus: "0" });
  const bet = page.getByLabel("Your bet");
  await expect(bet).toHaveText("10", { timeout: 20_000 });
  await page.getByRole("button", { name: "Take the bet back" }).click();
  await expect(bet).toHaveText("0");
  for (const value of ["Add 25", "Add 5", "Add 1"])
    await page.getByRole("button", { name: value, exact: true }).click();
  await expect(bet).toHaveText("31");
  await page.keyboard.press("ArrowUp");
  await expect(bet).toHaveText("36");
  for (let i = 0; i < 2; i++)
    await page.getByRole("button", { name: "Add 100", exact: true }).click();
  await expect(bet).toHaveText("100");
});

test("a pair splits into two hands", async ({ page }) => {
  await openDebug(page, "blackjack");
  await loadScenario(page, "Split hand");
  await page.getByRole("button", { name: /^Split/ }).click({ timeout: 20_000 });
  await expect(page.locator('.total[data-own="true"]')).toHaveCount(2);
});

test("a pool shot is taken from the keyboard and announced", async ({
  page,
}) => {
  await playSolo(page, "Pool");
  await expect(page.getByText("Your break")).toBeVisible({ timeout: 20_000 });
  const lean = page.getByRole("button", { name: /Get down|Stand up/ });
  await expect(lean).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("v");
  await expect(lean).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("v");
  await expect(lean).toHaveAttribute("aria-pressed", "false");
  for (let i = 0; i < 12; i++) await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(page.locator(".ribbon")).toContainText("Me", {
    timeout: 30_000,
  });
});

test("the cue is pulled back with the mouse and let go", async ({ page }) => {
  await openDebug(page, "pool");
  await loadScenario(page, "Shot on the 8");
  await expect(page.getByText(/Now the 8/)).toBeVisible({ timeout: 20_000 });
  await page.keyboard.press("v");
  await page.mouse.move(480, 300);
  await page.mouse.down();
  await page.mouse.move(480, 420, { steps: 6 });
  await expect(page.locator(".power[data-live]")).toBeVisible();
  await page.mouse.up();
  await expect(page.locator(".power")).toBeHidden();
});

test("ball in hand is set down before aiming", async ({ page }) => {
  await openDebug(page, "pool");
  await loadScenario(page, "Ball in hand");
  const put = page.getByRole("button", { name: /Set it down/ });
  await expect(put).toBeVisible({ timeout: 20_000 });
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: /^Shoot/ })).toBeVisible();
});

test("an air hockey match reaches seven", async ({ page }) => {
  await openDebug(page, "air hockey");
  await loadScenario(page, "6–6");
  await expect(page.getByTestId("score")).toContainText("You 6");
  await page.getByRole("button", { name: "Debug" }).click();
  await page.getByLabel("Auto-play speed").selectOption("fast");
  await page.getByRole("button", { name: "All-CPU auto-play" }).click();
  await expect(
    page.getByRole("region", { name: "Final standings" }),
  ).toBeVisible({ timeout: 60_000 });
});

test("the platform never mentions the works siding", async ({ page }) => {
  await openPlatform(page);
  await expect(page.locator('a[href*="debug"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: /debug/i })).toHaveCount(0);
});
