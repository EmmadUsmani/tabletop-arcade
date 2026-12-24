import { expect, test } from "@playwright/test";

test.use({ launchOptions: { args: ["--disable-webgl", "--mute-audio"] } });

test("the landing page remains readable without WebGL", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Play" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Solo settings" }),
  ).toBeVisible();
  await expect(page.getByText("3D preview unavailable.")).toBeVisible();
  await expect(
    page.getByText("Drag felt to orbit", { exact: false }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Air hockey", exact: true }).click();
  await page.getByRole("button", { name: "Blackjack", exact: true }).click();
  await page.getByRole("button", { name: "Solo settings" }).click();
  await expect(page.getByLabel("Game")).toHaveValue("air_hockey");
  await page.getByRole("button", { name: "Play air hockey" }).click();
  await expect(page.getByRole("button", { name: "Exit game" })).toBeVisible();
});

test("the debug menu starts a game without WebGL", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/debug");

  await expect(page.getByText("3D preview unavailable.")).toBeInViewport();
  await page.getByRole("button", { name: "Play blackjack" }).click();
  await expect(
    page.getByRole("heading", { name: "Blackjack debug room" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Place bet" })).toBeEnabled();
});

test("the room and blackjack controls work without WebGL", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "AudioContext", { value: undefined });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Blackjack", exact: true }).click();
  await page.getByRole("button", { name: "Host room" }).click();
  await page.getByLabel("Your nickname").fill("Rae");
  await page.getByLabel("Room name").fill("Blackjack with no WebGL");
  await page.getByRole("button", { name: "Create blackjack room" }).click();
  await expect(page.getByText("3D preview unavailable.")).toBeVisible();
  await page.getByRole("button", { name: "Start game" }).click();
  await expect(page.getByRole("button", { name: "Place bet" })).toHaveAttribute(
    "aria-keyshortcuts",
    "Alt+Shift+B",
  );
  const bet = page.getByRole("spinbutton", { name: "Bet (chips)" });
  await bet.fill("101");
  await page.keyboard.press("Alt+Shift+B");
  await expect(page.locator('input[name="bet"]:invalid')).toBeVisible();
  await bet.fill("11");
  await page.keyboard.press("Alt+Shift+B");
  await expect(
    page.getByRole("region", { name: "Table details" }),
  ).toContainText("11 bet");
  await expect(page.getByRole("region", { name: "Dealer" })).toBeVisible();
  await expect(page.getByRole("banner")).toHaveCount(0);
  await page.getByRole("button", { name: "Leave room" }).click();
  await expect(page.getByRole("banner")).toBeVisible();
});
