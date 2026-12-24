import { expect, test } from "@playwright/test";

test("the built server serves readiness and returns 404 for missing assets", async ({
  request,
}) => {
  const response = await request.get("/healthz");

  expect(response.ok()).toBe(true);
  expect(await response.json()).toEqual({ status: "ok" });
  expect((await request.get("/assets/missing.js")).status()).toBe(404);
});

const layouts = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "narrow", width: 390, height: 844 },
];

for (const { name, width, height } of layouts) {
  test(`the ${name} gallery offers solo, settings and host entry without loading WebGL`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(page.locator("canvas")).toHaveCount(0);
    for (const game of ["Blackjack", "Pool", "Air hockey"]) {
      await expect(
        page.getByRole("button", { name: `Quick play ${game}` }),
      ).toBeEnabled();
      await page.getByRole("button", { name: `Host ${game}` }).click();
      await expect(
        page.getByRole("button", { name: `Create ${game.toLowerCase()} room` }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Play modes" }).click();
    }
  });
}
test("a blank solo nickname seats the player as Me", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Configure Blackjack" }).click();
  const nickname = page.getByLabel("Your nickname");
  await expect(nickname).toHaveValue("");
  await page.getByRole("button", { name: "Play blackjack" }).click();
  await expect(
    page.locator(".table-seat-name").filter({ hasText: "(you)" }),
  ).toHaveText("Me (you)");
  await page.getByRole("button", { name: "Exit game" }).click();
  await expect(nickname).toHaveValue("");
});

test("the solo menu remembers a typed nickname across reloads", async ({
  page,
}) => {
  await page.goto("/");
  const solo = page.getByRole("button", { name: "Configure Blackjack" });
  const nickname = page.getByLabel("Your nickname");
  await solo.click();
  await nickname.fill("Rae");
  await page.reload();
  await solo.click();
  await expect(nickname).toHaveValue("Rae");
  await page.getByRole("button", { name: "Play blackjack" }).click();
  await expect(
    page.locator(".table-seat-name").filter({ hasText: "(you)" }),
  ).toHaveText("Rae (you)");
  await page.getByRole("button", { name: "Exit game" }).click();
  await expect(nickname).toHaveValue("Rae");
  await page.getByRole("button", { name: "Play modes" }).click();
  await page.getByRole("button", { name: "Host Blackjack" }).click();
  await expect(nickname).toHaveValue("");
  await expect(nickname).toHaveJSProperty("required", true);
});
