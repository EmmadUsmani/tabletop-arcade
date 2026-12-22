import { expect, type Locator, type Page, test } from "@playwright/test";

type Point = readonly [x: number, y: number];

const layouts = [
  {
    name: "desktop",
    viewport: { width: 1440, height: 900 },
    deck: [736, 309],
    dealt: [529, 611],
    nextCard: [611, 612],
    looseChip: [919, 494],
    shortStackBase: [853, 445],
    aboveShortStack: [857, 392],
    tallStackTop: [938, 379],
    tallStackBase: [928, 437],
    clearFelt: [1063, 396],
    cueBall: [649, 448],
    cueShaft: [548, 436],
    pullBack: [469, 426],
    toss: [613, 486],
    rack: [947, 486],
    rightMallet: [992, 505],
    leftMallet: [505, 408],
    puck: [729, 459],
    hitPuck: [770, 444],
    leftMalletTarget: [645, 489],
  },
  {
    name: "narrow",
    viewport: { width: 390, height: 844 },
    deck: [201, 242],
    dealt: [123, 357],
    nextCard: [154, 357],
    looseChip: [271, 312],
    shortStackBase: [246, 293],
    aboveShortStack: [247, 273],
    tallStackTop: [278, 269],
    tallStackBase: [274, 290],
    clearFelt: [325, 275],
    cueBall: [168, 295],
    cueShaft: [130, 290],
    pullBack: [100, 286],
    toss: [154, 309],
    rack: [281, 309],
    rightMallet: [298, 316],
    leftMallet: [113, 279],
    puck: [198, 299],
    hitPuck: [214, 293],
    leftMalletTarget: [167, 310],
  },
] as const;

async function openPlayground(
  page: Page,
  layout: (typeof layouts)[number],
  game: "Blackjack" | "Pool" | "Air hockey",
) {
  await page.setViewportSize(layout.viewport);
  const capturing = process.env.UPDATE_SCREENSHOTS === "1";
  // Exercise every playground without a game server connection.
  if (!capturing)
    await page.routeWebSocket("**/ws", (socket) => socket.close());
  await page.goto("/");
  const status = page.getByRole("status");
  if (capturing) await expect(status).toHaveText("Connected");
  else await expect(status).not.toHaveText("Connected");
  if (game !== "Blackjack") {
    await page
      .getByRole("group", { name: "Choose a game" })
      .getByRole("button", { name: game })
      .click();
  }
  await expect(
    page.getByRole("group", { name: "Table playground" }),
  ).toBeVisible();
  return page.locator(".menu-scene canvas");
}

async function drag(page: Page, start: Point, end: Point) {
  await page.mouse.move(...start);
  await page.mouse.down();
  await page.mouse.move(...end);
  await page.mouse.up();
}

async function cursorAt(page: Page, canvas: Locator, [x, y]: Point) {
  await page.mouse.move(x, y);
  return canvas.evaluate((element) => getComputedStyle(element).cursor);
}

function photo(page: Page, [x, y]: Point, radius: number) {
  return page.screenshot({
    clip: {
      x: x - radius,
      y: y - radius,
      width: 2 * radius,
      height: 2 * radius,
    },
  });
}

async function capture(page: Page, name: string) {
  if (process.env.UPDATE_SCREENSHOTS === "1") {
    await page.screenshot({ path: `docs/screenshots/landing-${name}.png` });
  }
}

for (const layout of layouts) {
  test(`Blackjack deals and flips a card, stacks chips and spills them on ${layout.name}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const canvas = await openPlayground(page, layout, "Blackjack");
    const deal = page.getByRole("button", { name: "Deal card" });
    const radius = layout.name === "desktop" ? 28 : 13;

    expect(await cursorAt(page, canvas, layout.dealt)).toBe("move");
    const emptyFelt = await photo(page, layout.dealt, radius);
    expect(await cursorAt(page, canvas, layout.deck)).toBe("pointer");
    await page.mouse.click(layout.deck[0], layout.deck[1]);
    await expect.poll(() => cursorAt(page, canvas, layout.dealt)).toBe("grab");
    const faceDown = await photo(page, layout.dealt, radius);
    expect(faceDown.equals(emptyFelt)).toBe(false);
    await page.mouse.click(layout.dealt[0], layout.dealt[1]);
    await expect
      .poll(async () =>
        faceDown.equals(await photo(page, layout.dealt, radius)),
      )
      .toBe(false);

    expect(await cursorAt(page, canvas, layout.nextCard)).toBe("move");
    await deal.focus();
    await page.keyboard.press("Enter");
    await expect
      .poll(() => cursorAt(page, canvas, layout.nextCard))
      .toBe("grab");

    expect(await cursorAt(page, canvas, layout.aboveShortStack)).toBe("move");
    await drag(page, layout.looseChip, layout.shortStackBase);
    await expect
      .poll(() => cursorAt(page, canvas, layout.aboveShortStack))
      .toBe("grab");

    expect(await cursorAt(page, canvas, layout.tallStackTop)).toBe("grab");
    await drag(page, layout.tallStackBase, layout.clearFelt);
    await expect
      .poll(() => cursorAt(page, canvas, layout.tallStackTop))
      .toBe("move");

    await capture(page, layout.name);
    await page.getByRole("button", { name: "Reset table" }).click();
    await expect
      .poll(async () =>
        emptyFelt.equals(await photo(page, layout.dealt, radius)),
      )
      .toBe(true);
  });

  test(`Pool breaks and racks the balls, then lets a ball be tossed on ${layout.name}`, async ({
    page,
  }) => {
    const canvas = await openPlayground(page, layout, "Pool");
    const rackRadius = layout.name === "desktop" ? 31 : 13;
    const initialRack = await photo(page, layout.rack, rackRadius);
    expect(await cursorAt(page, canvas, layout.cueBall)).toBe("grab");
    await drag(page, layout.cueShaft, layout.pullBack);
    await expect
      .poll(async () =>
        initialRack.equals(await photo(page, layout.rack, rackRadius)),
      )
      .toBe(false);

    await page.getByRole("button", { name: "Rack balls" }).click();
    await expect
      .poll(async () =>
        initialRack.equals(await photo(page, layout.rack, rackRadius)),
      )
      .toBe(true);
    const shoot = page.getByRole("button", { name: "Shoot cue" });
    await shoot.focus();
    await page.keyboard.press("Enter");
    await expect
      .poll(async () =>
        initialRack.equals(await photo(page, layout.rack, rackRadius)),
      )
      .toBe(false);
    await capture(page, `pool-${layout.name}`);

    await page.getByRole("button", { name: "Rack balls" }).click();
    await expect
      .poll(async () =>
        initialRack.equals(await photo(page, layout.rack, rackRadius)),
      )
      .toBe(true);
    await drag(page, layout.cueBall, layout.toss);
    // The ball continues away from its release point after the mouse is up.
    await expect
      .poll(() => cursorAt(page, canvas, layout.toss))
      .toBe("crosshair");
    expect(await cursorAt(page, canvas, layout.cueBall)).toBe("crosshair");
  });

  test(`Air hockey lets either mallet hit or chase the puck on ${layout.name}`, async ({
    page,
  }) => {
    const canvas = await openPlayground(page, layout, "Air hockey");
    const radius = layout.name === "desktop" ? 10 : 5;
    const centeredPuck = await photo(page, layout.puck, radius);

    expect(await cursorAt(page, canvas, layout.rightMallet)).toBe("grab");
    await drag(page, layout.rightMallet, layout.hitPuck);
    await expect
      .poll(async () =>
        centeredPuck.equals(await photo(page, layout.puck, radius)),
      )
      .toBe(false);
    await capture(page, `air-hockey-${layout.name}`);

    expect(await cursorAt(page, canvas, layout.leftMallet)).toBe("grab");
    await drag(page, layout.leftMallet, layout.leftMalletTarget);
    await expect
      .poll(() => cursorAt(page, canvas, layout.leftMalletTarget))
      .toBe("grab");

    await page.getByRole("button", { name: "Reset rink" }).click();
    await expect
      .poll(async () =>
        centeredPuck.equals(await photo(page, layout.puck, radius)),
      )
      .toBe(true);
    expect(await cursorAt(page, canvas, layout.rightMallet)).toBe("grab");
  });
}
