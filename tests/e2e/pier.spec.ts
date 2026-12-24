import { expect, test } from "@playwright/test";

test("the pier offers three direct games, setup and a code entrance", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Tabletop Arcade/i }),
  ).toBeVisible();
  for (const name of ["Blackjack", "Pool", "Air hockey"])
    await expect(
      page.getByRole("button", { name, exact: true }),
    ).toBeInViewport();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("button", { name: "Pool" })).toBeFocused();
  await page.getByRole("button", { name: "Single player" }).click();
  await expect(page.getByLabel("Game")).toHaveValue("pool");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Join by code" }).click();
  await expect(page.getByLabel("Room code")).toBeEditable();
});
test("a solo player bets from the rail, switches shops and plans a shot", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await button("Blackjack").click();
  await button("Bet 25 now").click();
  await expect(
    page.locator(".blackjack-scoreboard tr[data-own=true]"),
  ).toContainText("25");
  await button("Next shop").click();
  await button("Pool").click();
  await expect(page.locator(".pool-screen canvas")).toBeVisible();
  await page.keyboard.press("v");
  await expect(page.locator(".room-scene")).toHaveAttribute(
    "data-view",
    "overhead",
  );
  await page.mouse.click(850, 350);
  await page.keyboard.press("v");
  await expect(page.getByRole("slider", { name: /^Aim/ })).not.toHaveValue("0");
  await button("Next shop").click();
  await button("Air hockey").click();
  await expect(
    page.getByRole("region", { name: "Mallet controls" }),
  ).toBeVisible();
  await button("Exit game").click();
  await expect(button("Blackjack")).toBeVisible();
});
