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
  test(`the ${name} play menus overlay a full-screen interactive table`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width, height });

    await page.goto("/");

    await expect(page).toHaveTitle("Tabletop Arcade");
    await expect(page.getByRole("status")).toHaveText("Connected");
    await expect(page.getByRole("heading", { name: "Play" })).toBeVisible();
    const solo = page.getByRole("button", { name: "Single player" });
    const multiplayer = page.getByRole("button", { name: "Multiplayer" });
    await expect(solo).toBeInViewport();
    await expect(multiplayer).toBeInViewport();
    await expect(
      page.getByRole("figure", { name: "Blackjack table backdrop" }),
    ).toBeVisible();
    await expect(
      page.getByText("Drag felt to orbit", { exact: false }),
    ).toBeVisible();
    const canvas = page.locator("canvas");
    await expect(canvas).toBeVisible();
    await expect
      .poll(() => canvas.boundingBox())
      .toEqual({ x: 0, y: 0, width, height });
    await expect(
      page.getByRole("heading", { name: "Public rooms" }),
    ).toHaveCount(0);
    await expect(page.getByLabel("Your nickname")).toHaveCount(0);
    await expect(page.locator('a[href*="/debug"]')).toHaveCount(0);
    await expect(page.getByText("Loading 3D preview…")).not.toBeVisible();
    await expect(page.getByText("3D preview unavailable.")).not.toBeVisible();
    expect(
      await page.evaluate(() => {
        window.scrollTo(100, 100);
        return [
          document.documentElement.scrollWidth,
          document.documentElement.scrollHeight,
          window.scrollX,
          window.scrollY,
        ];
      }),
    ).toEqual([width, height, 0, 0]);
    expect(errors).toEqual([]);

    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await page.screenshot({
        path: `docs/screenshots/landing-${name}.png`,
        fullPage: true,
      });
    }

    await solo.click();
    await expect(
      page.getByRole("heading", { name: "Single player" }),
    ).toBeVisible();
    const nickname = page.getByLabel("Your nickname");
    await expect(nickname).toBeInViewport();
    await expect(nickname).toHaveAttribute("placeholder", "Me");
    await expect(nickname).toHaveValue("");
    await expect(page.getByLabel("CPU opponents").locator("option")).toHaveText(
      ["0", "1", "2", "3", "4", "5", "6"],
    );
    await expect(
      page.getByRole("button", { name: "Play blackjack" }),
    ).toBeInViewport();
    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await page.screenshot({
        path: `docs/screenshots/solo-setup-${name}.png`,
      });
    }
    await page.getByRole("button", { name: "Play modes" }).click();
    await multiplayer.click();
    await expect(
      page.getByRole("heading", { name: "Public rooms" }),
    ).toBeVisible();
    await expect(page.getByLabel("Your nickname")).toBeInViewport();

    await page.getByRole("button", { name: "Play modes" }).click();
    const picker = page.getByRole("group", { name: "Choose a game" });
    const pool = picker.getByRole("button", { name: "Pool" });
    const hockey = picker.getByRole("button", { name: "Air hockey" });
    const stage = page.locator(".menu-scene [data-camera]");
    for (const { button, table, label } of [
      { button: pool, table: "pool", label: "Pool" },
      { button: hockey, table: "air_hockey", label: "Air hockey" },
    ]) {
      await expect(button).toBeInViewport();
      await button.click();
      await expect(button).toHaveAttribute("aria-pressed", "true");
      await expect(picker.locator('[aria-pressed="true"]')).toHaveCount(1);
      await expect(
        page.getByRole("figure", { name: `${label} table backdrop` }),
      ).toBeVisible();
      await expect(stage).toHaveAttribute("data-table", table);
      await expect(stage).toHaveAttribute("data-camera", "settled");
      await expect(canvas).toHaveCount(1);
      if (process.env.UPDATE_SCREENSHOTS === "1") {
        await page.screenshot({
          path: `docs/screenshots/landing-${table.replace("_", "-")}-${name}.png`,
        });
      }
    }

    await solo.click();
    await expect(page.getByLabel("Game")).toHaveValue("air_hockey");
    await expect(
      page.getByRole("button", { name: "Play air hockey" }),
    ).toBeEnabled();
    await page.getByLabel("Game").selectOption("pool");
    await expect(stage).toHaveAttribute("data-table", "pool");
    await page.getByRole("button", { name: "Play modes" }).click();
    await expect(pool).toHaveAttribute("aria-pressed", "true");
    await multiplayer.click();
    await expect(page.getByLabel("Game")).toHaveValue("pool");
    await expect(
      page.getByRole("button", { name: "Create pool room" }),
    ).toBeEnabled();
    expect(errors).toEqual([]);
  });
}

test("the camera flies between three tables and handles a new choice mid-flight", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const stage = page.locator(".menu-scene [data-camera]");
  const picker = page.getByRole("group", { name: "Choose a game" });
  await expect(stage).toHaveAttribute("data-table", "blackjack");
  await picker.getByRole("button", { name: "Pool" }).click();
  await expect(stage).toHaveAttribute("data-table", "pool");
  await expect(stage).toHaveAttribute("data-camera", "settled");
  const tableChanges = await stage.evaluate(async (element) => {
    const blackjack = document.querySelector<HTMLButtonElement>(
      '.game-pick[data-game="blackjack"]',
    );
    const hockey = document.querySelector<HTMLButtonElement>(
      '.game-pick[data-game="air_hockey"]',
    );
    if (!blackjack || !hockey) throw new Error("The game picker is missing");
    const initialCanvas = element.querySelector("canvas");
    return new Promise<{
      departed: boolean;
      arrived: boolean;
      reusedCanvas: boolean;
    }>((resolve) => {
      let departed = false;
      let arrived = false;
      const observer = new MutationObserver(() => {
        const table = element.getAttribute("data-table");
        const camera = element.getAttribute("data-camera");
        if (camera === "flying" && table === "pool" && !departed) {
          departed = true;
          hockey.click();
        }
        if (camera === "flying" && table === "air_hockey") arrived = true;
        if (camera === "settled" && table !== "pool") {
          observer.disconnect();
          resolve({
            departed,
            arrived,
            reusedCanvas: element.querySelector("canvas") === initialCanvas,
          });
        }
      });
      observer.observe(element, { attributes: true });
      blackjack.click();
    });
  });
  expect(tableChanges).toEqual({
    departed: true,
    arrived: true,
    reusedCanvas: true,
  });
  await expect(stage).toHaveAttribute("data-table", "air_hockey");
  const blackjack = picker.getByRole("button", { name: "Blackjack" });
  await blackjack.focus();
  await page.keyboard.press("Enter");
  await expect(blackjack).toHaveAttribute("aria-pressed", "true");
  await expect(stage).toHaveAttribute("data-table", "blackjack");
  await expect(stage).toHaveAttribute("data-camera", "settled");
  await expect(
    page.getByText("Click cards to flip", { exact: false }),
  ).toBeVisible();
});

test("a blank solo nickname seats the player as Me", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Single player" }).click();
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
  const solo = page.getByRole("button", { name: "Single player" });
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
  await page.getByRole("button", { name: "Multiplayer" }).click();
  await expect(nickname).toHaveValue("");
  await expect(nickname).toHaveJSProperty("required", true);
});

test("the home table flips cards and limits the camera orbit", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.getByText("cards to flip", { exact: false })).toBeVisible();
  const canvas = page.locator("canvas");
  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error("The home table is missing");

  const cardX = bounds.x + bounds.width / 2;
  const cardY = bounds.y + bounds.height * 0.52;
  await page.mouse.move(cardX, cardY);
  await expect(canvas).toHaveCSS("cursor", "grab");
  const initial = await canvas.screenshot();
  await page.mouse.click(cardX, cardY);
  await expect
    .poll(async () => initial.equals(await canvas.screenshot()))
    .toBe(false);
  await page.mouse.click(cardX, cardY);
  await expect
    .poll(async () => initial.equals(await canvas.screenshot()))
    .toBe(true);

  const feltX = bounds.x + bounds.width * 0.65;
  const feltY = bounds.y + bounds.height * 0.2;
  await page.mouse.move(feltX, feltY);
  await expect(canvas).toHaveCSS("cursor", "move");
  await page.mouse.down();
  await page.mouse.move(110, 15);
  await page.mouse.up();
  await expect
    .poll(async () => initial.equals(await canvas.screenshot()))
    .toBe(false);
  const orbitLimit = await canvas.screenshot();

  await page.mouse.move(feltX, feltY);
  await expect(canvas).toHaveCSS("cursor", "move");
  await page.mouse.down();
  await page.mouse.move(70, 10);
  await page.mouse.up();
  expect(orbitLimit.equals(await canvas.screenshot())).toBe(true);

  await page.getByRole("button", { name: "Multiplayer" }).click();
  await page.getByLabel("Your nickname").fill("Pat");
  await page.getByLabel("Room name").fill("Home table test");
  await page.getByLabel("Visibility").selectOption("private");
  await page.getByRole("button", { name: "Create blackjack room" }).click();
  await expect(
    page.getByRole("figure", { name: "Blackjack table" }).locator("canvas"),
  ).toBeVisible();
  await expect(
    page.getByText("Drag felt to orbit", { exact: false }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Leave room" }).click();
  await expect(
    page.getByText("Drag felt to orbit", { exact: false }),
  ).toBeVisible();
  expect(orbitLimit.equals(await canvas.screenshot())).toBe(false);
  await page.mouse.move(cardX, cardY);
  await expect(canvas).toHaveCSS("cursor", "grab");
});

test("a short viewport keeps the table interactive while room menus scroll", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 640 });
  await page.goto("/");
  const canvas = page.locator("canvas");
  await expect(page.getByText("cards to flip", { exact: false })).toBeVisible();
  await page.mouse.move(195, 232);
  await expect(canvas).toHaveCSS("cursor", "grab");
  const before = await canvas.screenshot();
  await page.mouse.click(195, 232);
  await expect
    .poll(async () => before.equals(await canvas.screenshot()))
    .toBe(false);

  await page.getByRole("button", { name: "Multiplayer" }).click();
  const publicRooms = page.getByRole("heading", { name: "Public rooms" });
  await expect(publicRooms).not.toBeInViewport();
  await publicRooms.scrollIntoViewIfNeeded();
  await expect(publicRooms).toBeInViewport();
  await expect
    .poll(() => canvas.boundingBox())
    .toEqual({ x: 0, y: 0, width: 390, height: 640 });

  await page.getByRole("button", { name: "Join by code" }).click();
  await expect(page.locator('a[href*="/debug"]')).toHaveCount(0);
  await expect(page.getByLabel("Your nickname")).toBeInViewport();
  await expect(
    page.getByRole("textbox", { name: "Room code" }),
  ).toBeInViewport();
});

test("the home table keeps dragged cards on the felt and lets chips slide", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(
    page.getByText("Drag cards or chips", { exact: false }),
  ).toBeVisible();
  const canvas = page.locator("canvas");
  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error("The home table is missing");
  const centerX = bounds.x + bounds.width / 2;

  const cardY = bounds.y + bounds.height * 0.52;
  await page.mouse.move(centerX, cardY);
  await expect(canvas).toHaveCSS("cursor", "grab");
  await page.mouse.down();
  await page.mouse.move(bounds.x - 240, cardY);
  await page.mouse.up();
  await page.mouse.move(centerX, cardY);
  await expect(canvas).toHaveCSS("cursor", "move");
  const cardAtRail = centerX - bounds.height * 0.454;
  await page.mouse.move(cardAtRail, cardY);
  await expect(canvas).toHaveCSS("cursor", "grab");

  const chipX = centerX + bounds.height * 0.22;
  const chipY = bounds.y + bounds.height * 0.545;
  await page.mouse.move(chipX, chipY);
  await expect(canvas).toHaveCSS("cursor", "grab");
  const releaseX = centerX + bounds.height * 0.14;
  const releaseY = bounds.y + bounds.height * 0.617;
  await page.mouse.down();
  await page.mouse.move(releaseX, releaseY);
  await page.mouse.up();
  await expect
    .poll(async () => {
      await page.mouse.move(releaseX, releaseY);
      return canvas.evaluate((element) => getComputedStyle(element).cursor);
    })
    .toBe("move");
  await expect
    .poll(async () => {
      await page.mouse.move(
        centerX + bounds.height * 0.07,
        bounds.y + bounds.height * 0.69,
      );
      return canvas.evaluate((element) => getComputedStyle(element).cursor);
    })
    .toBe("grab");

  if (process.env.UPDATE_SCREENSHOTS === "1") {
    const faceUp = await canvas.screenshot();
    await page.mouse.click(cardAtRail, cardY);
    await expect
      .poll(async () => faceUp.equals(await canvas.screenshot()))
      .toBe(false);
    await expect
      .poll(async () => {
        const previous = await canvas.screenshot();
        return previous.equals(await canvas.screenshot());
      })
      .toBe(true);
    await page.screenshot({
      path: "docs/screenshots/landing-table-interaction.png",
      fullPage: true,
    });
  }
});
