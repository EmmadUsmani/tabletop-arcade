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
