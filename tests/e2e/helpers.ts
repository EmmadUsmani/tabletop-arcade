import { expect, type Page } from "@playwright/test";

export type Car = "Blackjack" | "Pool" | "Air hockey";
const cars: Car[] = ["Blackjack", "Pool", "Air hockey"];

export async function openPlatform(page: Page, path = "/") {
  await page.goto(path);
  await expect(page.locator(".world[data-scene=home]")).toBeVisible({
    timeout: 30_000,
  });
}

export async function walkTo(page: Page, car: Car) {
  for (let step = 0; step < cars.indexOf(car); step++)
    await page.getByRole("button", { name: "Next carriage" }).click();
  await expect(page.getByRole("heading", { name: car })).toBeVisible();
}

export async function playSolo(
  page: Page,
  car: Car,
  options: Record<string, string> = {},
) {
  await openPlatform(page);
  await walkTo(page, car);
  await page.getByRole("button", { name: "Play now" }).click();
  for (const [name, value] of Object.entries(options))
    await page.locator(`input[name="${name}"][value="${value}"]`).check();
  await page.getByRole("button", { name: "All aboard" }).click();
}

export async function openCarriage(page: Page, car: Car, name: string) {
  await openPlatform(page);
  await walkTo(page, car);
  await page.getByRole("button", { name: "With friends" }).click();
  await page.getByLabel("Your nickname").fill(name);
  await page.getByRole("button", { name: "Open the carriage" }).click();
  const code = page.getByTestId("room-code");
  await expect(code).toHaveText(/^[2-9A-Z]{5}$/, { timeout: 20_000 });
  return (await code.innerText()).trim();
}

export async function boardByLink(page: Page, link: string, name: string) {
  await openPlatform(page, link);
  await page.getByLabel("Your nickname").fill(name);
  await page.getByRole("button", { name: "Board" }).click();
  await expect(page.getByTestId("room-code")).toBeVisible({ timeout: 20_000 });
}

export async function openDebug(page: Page, game: string) {
  await openPlatform(page, "/debug");
  await page.getByRole("button", { name: `Play ${game}` }).click();
  await expect(page.getByRole("button", { name: "Debug" })).toBeVisible({
    timeout: 20_000,
  });
}

export async function loadScenario(page: Page, name: string) {
  await page.getByRole("button", { name: "Debug" }).click();
  await page.getByRole("button", { name, exact: true }).click();
  await page.getByRole("button", { name: "Debug" }).click();
}
