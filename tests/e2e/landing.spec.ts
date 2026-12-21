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
  test(`the ${name} landing page renders the blackjack preview`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width, height });

    await page.goto("/");

    await expect(page).toHaveTitle("Tabletop Arcade");
    await expect(page.getByRole("status")).toHaveText("Connected");
    await expect(
      page.getByRole("heading", { name: "Blackjack" }),
    ).toBeVisible();
    await expect(
      page.getByRole("figure", { name: "Interactive table" }),
    ).toBeVisible();
    await expect(
      page.getByText("Drag felt to orbit", { exact: false }),
    ).toBeVisible();
    await expect(page.locator("canvas")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Public rooms" }),
    ).toBeVisible();
    await expect(page.getByLabel("Your nickname")).toBeVisible();
    await expect(page.getByText("Loading 3D preview…")).not.toBeVisible();
    await expect(page.getByText("3D preview unavailable.")).not.toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    expect(errors).toEqual([]);

    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await page.screenshot({
        path: `docs/screenshots/landing-${name}.png`,
        fullPage: true,
      });
    }
  });
}

test("the home table flips cards and limits the camera orbit", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(
    page.getByText("Click cards to flip", { exact: false }),
  ).toBeVisible();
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

  const feltX = bounds.x + bounds.width * 0.15;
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
  const cardAtRail = centerX - bounds.height * 0.345;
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
