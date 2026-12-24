import { expect, test } from "@playwright/test";

for (const name of ["Blackjack", "Pool", "Air hockey"]) {
  test(`Board ${name} with a CPU directly from the lounge`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.getByRole("button", { name, exact: true }).click();
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
    await expect(page.locator(".room-scene canvas")).toBeVisible();
    await expect(
      page.getByText("CPU 1", { exact: false }).first(),
    ).toBeAttached();
    if (name === "Pool") {
      await expect(page.getByText("Loading 3D preview…")).toHaveCount(0);
      await page.keyboard.press("v");
      await expect(page.locator(".room-scene")).toHaveAttribute(
        "data-view",
        "overhead",
      );
      await page.mouse.click(810, 460);
      await expect(page.locator(".room-scene")).toHaveAttribute(
        "data-view",
        "aim",
      );
      await page
        .getByRole("button", { name: "Set spin on cue ball" })
        .click({ position: { x: 75, y: 50 } });
      await expect(page.getByLabel("Side spin")).not.toHaveValue("0");
      await page.getByRole("button", { name: "Shoot", exact: true }).click();
      await expect(page.locator(".room-scene")).toHaveAttribute(
        "data-view",
        "watch",
      );
    }
    if (name === "Blackjack") {
      await page
        .getByRole("button", { name: "Bet 25 chips", exact: true })
        .click();
      await expect(
        page.getByRole("region", { name: "Table details" }),
      ).toContainText("25 bet");
    }
    if (name === "Air hockey") {
      await page.mouse.move(670, 605);
      await page.mouse.click(720, 650);
      await expect(
        page.getByRole("region", { name: "Mallet controls" }),
      ).toHaveAttribute("data-locked", "false");
      await page.keyboard.press("v");
      await expect(
        page.getByRole("button", { name: "Overhead view" }),
      ).toHaveAttribute("aria-pressed", "true");
    }
    await page.getByRole("button", { name: "Exit game" }).click();
    await expect(
      page.getByRole("button", { name: "Host friends" }),
    ).toBeVisible();
  });
}
