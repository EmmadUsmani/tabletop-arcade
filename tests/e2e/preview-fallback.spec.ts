import { expect, test } from "@playwright/test";

test.use({ launchOptions: { args: ["--disable-webgl"] } });

test("the landing page remains readable without WebGL", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Blackjack" })).toBeVisible();
  await expect(page.getByText("3D preview unavailable.")).toBeVisible();
  await expect(
    page.getByText("Drag felt to orbit", { exact: false }),
  ).toHaveCount(0);
});

test("the room and blackjack controls work without WebGL", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Your nickname").fill("Rae");
  await page.getByLabel("Room name").fill("Blackjack with no WebGL");
  await page.getByRole("button", { name: "Create blackjack room" }).click();
  await expect(page.getByText("3D preview unavailable.")).toBeVisible();
  await page.getByRole("button", { name: "Start game" }).click();
  await page.getByRole("button", { name: "Place bet" }).click();
  await expect(page.getByRole("region", { name: "Dealer" })).toBeVisible();
  await expect(page.getByRole("banner")).toHaveCount(0);
  await page.getByRole("button", { name: "Leave room" }).click();
  await expect(page.getByRole("banner")).toBeVisible();
});
