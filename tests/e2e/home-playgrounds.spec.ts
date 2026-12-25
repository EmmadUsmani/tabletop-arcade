import { expect, test } from "@playwright/test";

for (const width of [390, 1440]) {
  test(`Lake selector and custom game at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const lake = page.locator(".menu-screen .lake");
    await expect(lake).toHaveAttribute("width", "480");
    await expect(lake).toHaveAttribute("height", "300");
    await expect(
      page.getByRole("button", { name: "Blackjack", exact: true }),
    ).toBeEnabled();
    const art = page.locator(".rafts img");
    await expect(art).toHaveCount(3);
    for (const image of await art.all()) {
      await expect(image).toBeVisible();
      await expect
        .poll(() =>
          image.evaluate((img: HTMLImageElement) => {
            const ctx = document.createElement("canvas").getContext("2d");
            if (!ctx || !img.naturalWidth) return 0;
            ctx.drawImage(img, 0, 0);
            return ctx.getImageData(36, 26, 1, 1).data[3];
          }),
        )
        .toBe(255);
    }
    await page.keyboard.press("ArrowRight");
    await expect(
      page.getByRole("button", { name: "Pool", exact: true }),
    ).toBeFocused();
    await page.getByRole("button", { name: "Solo settings" }).click();
    await expect(page.getByLabel("Game")).toHaveValue("pool");
    await page.getByLabel("CPU opponents").selectOption("2");
    await expect(page.getByText("9-ball", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Arcade home" }).click();
    await page.getByRole("button", { name: "Air hockey", exact: true }).hover();
    await page.getByRole("button", { name: "Play with friends" }).click();
    await expect(page.getByLabel("Game")).toHaveValue("air_hockey");
    await expect(page.getByLabel("Visibility")).toHaveValue("private");
  });
}
