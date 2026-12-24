import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 1440, height: 900 } });
test("a window starts a private hand and a chip commits its face value", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("canvas")).toHaveCount(0);
  await page.getByRole("button", { name: "Blackjack" }).click();
  await page.getByRole("button", { name: "Bet 25 chips now" }).click();
  await expect(
    page.locator(".blackjack-scoreboard [data-own=true]"),
  ).toContainText("25");
  await page.getByRole("button", { name: "Exit game" }).click();
  await expect(page.locator(".station")).toBeVisible();
});
test("a friend sees a break aimed from the full table", async ({
  page,
  browser,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Multiplayer" }).click();
  await page.getByLabel("Game").selectOption("pool");
  await page.getByLabel("Your nickname").fill("Al");
  await page.getByLabel("Room name").fill("Night train");
  await page.getByRole("button", { name: "Create pool room" }).click();
  const link = await page.getByLabel("Invite link").inputValue();
  const guest = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  try {
    await guest.goto(link);
    await guest.getByLabel("Your nickname").fill("Mo");
    await guest.getByRole("button", { name: "Join room", exact: true }).click();
    await page.getByRole("button", { name: "Start game" }).click();
    await expect(page.locator(".room-scene")).toHaveAttribute(
      "data-view",
      "overhead",
    );
    await expect(page.locator(".preview-status")).toHaveCount(0);
    await page.locator("canvas").click({ position: { x: 840, y: 360 } });
    await expect(page.getByRole("slider", { name: "Aim" })).not.toHaveValue(
      "0",
    );
    await page.keyboard.press("v");
    await expect(page.locator(".room-scene")).toHaveAttribute(
      "data-view",
      "aim",
    );
    await page.keyboard.press("v");
    await page.getByRole("button", { name: "Shoot", exact: true }).click();
    for (const seat of [page, guest])
      await expect(seat.locator(".room-scene")).toHaveAttribute(
        "data-view",
        "watch",
      );
  } finally {
    await guest.close();
  }
});
test("the third window opens a rink with no mouse capture", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Air hockey" })).toBeEnabled();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  await expect(page.locator(".air-hockey-rink")).toHaveAttribute(
    "data-active",
    "true",
  );
  await page.mouse.move(670, 580);
  await page.mouse.click(680, 550);
  await expect(page.locator(".air-hockey-rink")).toHaveAttribute(
    "data-locked",
    "false",
  );
});

test("dragging the white ball in the wide view places it without changing spin", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Pool", exact: true }).click();
  await expect(page.locator(".room-scene canvas")).toBeVisible();
  await expect(page.locator(".preview-status")).toHaveCount(0);
  await page.mouse.move(469, 416);
  await page.mouse.down();
  await expect(page.locator(".room-scene")).toHaveAttribute(
    "data-view",
    "place",
  );
  await page.mouse.move(383, 386, { steps: 12 });
  await page.mouse.up();
  await expect(page.locator(".room-scene")).toHaveAttribute(
    "data-view",
    "overhead",
  );
  await expect(page.getByRole("slider", { name: "Side spin" })).toHaveValue(
    "0",
  );
  await expect(page.getByRole("slider", { name: "Aim" })).not.toHaveValue("0");
});
