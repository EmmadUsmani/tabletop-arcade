import { type CDPSession, expect, type Page, test } from "@playwright/test";
import {
  decodeWebSocketJson,
  serverMessageSchema,
} from "../../packages/shared/src/protocol";

function observe(page: Page) {
  const frames: Extract<
    ReturnType<typeof serverMessageSchema.parse>,
    { type: "air_hockey_frame" }
  >[] = [];
  page.on("websocket", (socket) => {
    socket.on("framereceived", ({ payload }) => {
      const parsed = serverMessageSchema.safeParse(
        decodeWebSocketJson(payload),
      );
      if (parsed.success && parsed.data.type === "air_hockey_frame")
        frames.push(parsed.data);
    });
  });
  return frames;
}

function rink(page: Page) {
  return page.getByRole("region", { name: "Mallet controls" });
}

function score(page: Page, name: string) {
  return page
    .getByRole("region", { name: "Air hockey score" })
    .locator(".air-hockey-score")
    .filter({ hasText: name })
    .locator("dd");
}

async function dragMallet(page: Page, touch: CDPSession) {
  const bounds = await rink(page).boundingBox();
  if (!bounds) throw new Error("Air hockey rink is missing");
  const x = bounds.x + bounds.width / 2;
  const y = bounds.y + bounds.height * 0.8;
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: x - 155, y }],
  });
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
}

test("the locked mouse can move and push the mallet, and both Air hockey seats see the goal", async ({
  page: host,
  browser,
}, testInfo) => {
  const { repeatEachIndex, retry } = testInfo;
  const roomName =
    repeatEachIndex || retry
      ? `Center Ice ${repeatEachIndex}-${retry}`
      : "Center Ice";
  await host.setViewportSize({ width: 1440, height: 900 });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
  });
  const guest = await context.newPage();
  const hostFrames = observe(host);
  const guestFrames = observe(guest);
  try {
    await host.goto("/");
    await host.getByLabel("Game").selectOption("air_hockey");
    await host.getByLabel("Your nickname").fill("Rae");
    await host.getByLabel("Room name").fill(roomName);
    await host.getByRole("button", { name: "Create air hockey room" }).click();
    const start = host.getByRole("button", { name: "Start game" });
    await expect(start).toBeDisabled();
    await expect(
      host.getByText("Add a CPU or invite a player to start."),
    ).toBeVisible();
    const invite = await host
      .getByRole("textbox", { name: "Invite link" })
      .inputValue();

    await guest.goto("/");
    await expect(
      guest.getByRole("listitem").filter({
        has: guest.getByText(roomName, { exact: true }),
      }),
    ).toContainText("Air hockey · waiting · 1/2 seats");

    await guest.goto(invite);
    await guest.getByLabel("Your nickname").fill("Lee");
    await guest.getByRole("button", { name: "Join room", exact: true }).click();
    await expect(
      guest.getByRole("heading", { name: "Players 2/2" }),
    ).toBeVisible();
    await start.click();

    for (const page of [host, guest]) {
      await expect(rink(page).locator("canvas")).toBeVisible();
      await expect(rink(page)).toHaveAttribute("data-active", "true");
      await expect(score(page, "You")).toHaveText("0");
    }

    const original = await rink(host).locator("canvas").screenshot();
    await rink(guest).focus();
    await guest.keyboard.press("ArrowLeft");
    await expect
      .poll(() => guestFrames.at(-1)?.frame.mallets[1].x ?? 0)
      .toBeGreaterThan(0.04);
    await expect
      .poll(async () =>
        original.equals(await rink(host).locator("canvas").screenshot()),
      )
      .toBe(false);
    await dragMallet(guest, await context.newCDPSession(guest));
    await expect
      .poll(() => hostFrames.at(-1)?.frame.mallets[1].x ?? 0)
      .toBeGreaterThan(0.4);

    const center = { x: 720, y: 450 };
    await host.mouse.click(center.x, center.y);
    await expect(rink(host)).toHaveAttribute("data-locked", "true");
    await expect(
      host.getByText("Move mouse · Click to push · Esc to release"),
    ).toBeVisible();
    await host.mouse.move(center.x + 40, center.y - 180);
    await expect
      .poll(() => hostFrames.at(-1)?.frame.mallets[0].x ?? 0)
      .toBeCloseTo(0.1, 2);
    await host.mouse.move(center.x, center.y - 180);
    await expect
      .poll(() => hostFrames.at(-1)?.frame.mallets[0])
      .toMatchObject({ x: expect.closeTo(0, 2), y: expect.closeTo(0.247, 2) });
    await expect(score(host, "You")).toHaveText("0");
    await host.mouse.down();
    await host.mouse.up();
    await expect(score(host, "You")).toHaveText("1");
    await expect(score(guest, "Rae")).toHaveText("1");
    await expect
      .poll(() =>
        hostFrames.find(
          ({ frame }) => frame.puck.y < -0.2 && frame.score[0] === 0,
        ),
      )
      .toBeDefined();
    for (const observed of hostFrames.filter(
      ({ frame }) => frame.puck.y < -0.2,
    )) {
      expect(
        guestFrames.find(({ frame }) => frame.tick === observed.frame.tick),
      ).toEqual(observed);
    }
    await expect(rink(host)).toHaveAttribute("data-active", "true");
    await expect(rink(host)).toHaveAttribute("data-locked", "true");

    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await host.screenshot({
        path: "docs/screenshots/air-hockey-desktop.png",
      });
      await guest.screenshot({
        path: "docs/screenshots/air-hockey-narrow.png",
      });
    }
    await host.keyboard.press("Escape");
    await expect(rink(host)).toHaveAttribute("data-locked", "false");
    const lock = host.getByRole("button", { name: "Lock mouse" });
    await expect(lock).toBeEnabled();
    const beforeRefresh = guestFrames.at(-1)?.frame.tick ?? 0;
    await guest.reload();
    await expect(score(guest, "Rae")).toHaveText("1");
    await expect(rink(guest)).toHaveAttribute("data-active", "true");
    await expect
      .poll(() => guestFrames.at(-1)?.frame.tick ?? 0)
      .toBeGreaterThan(beforeRefresh);
    await rink(guest).focus();
    const beforePush = guestFrames.at(-1)?.frame.tick ?? 0;
    await guest.keyboard.press("Space");
    await expect
      .poll(() =>
        hostFrames.some(
          ({ frame }) => frame.tick > beforePush && frame.mallets[1].y > -0.54,
        ),
      )
      .toBe(true);
    await expect
      .poll(() => guestFrames.at(-1)?.frame.tick ?? 0)
      .toBeGreaterThan(beforePush + 25);
    const beforeTap = guestFrames.at(-1)?.frame.tick ?? 0;
    await guest.getByRole("button", { name: "Push shot" }).tap();
    await expect
      .poll(() =>
        hostFrames.some(
          ({ frame }) => frame.tick > beforeTap && frame.mallets[1].y > -0.54,
        ),
      )
      .toBe(true);
    await lock.click();
    await expect(rink(host)).toHaveAttribute("data-locked", "true");
    await guest.getByRole("button", { name: "Leave room" }).click();
    await expect(host.getByText("You win!", { exact: false })).toBeVisible();
    await expect(rink(host)).toHaveAttribute("data-active", "false");
    await expect(rink(host)).toHaveAttribute("data-locked", "false");
  } finally {
    await context.close();
  }
});

test("a solo Air hockey host can add a CPU, rejoin, and play to seven", async ({
  page,
}) => {
  const frames = observe(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByLabel("Game").selectOption("air_hockey");
  await page.getByLabel("Your nickname").fill("Rae");
  await page.getByLabel("Room name").fill("Solo practice");
  await page.getByLabel("Visibility").selectOption("private");
  await page.getByRole("button", { name: "Create air hockey room" }).click();

  const start = page.getByRole("button", { name: "Start game" });
  const add = page.getByRole("button", { name: "Add CPU" });
  const remove = page.getByRole("button", { name: "Remove CPU 1" });
  await expect(start).toBeDisabled();
  await add.click();
  await expect(
    page.getByRole("heading", { name: "Players 2/2" }),
  ).toBeVisible();
  await expect(page.getByText("Medium", { exact: true })).toBeVisible();
  await expect(add).toBeDisabled();
  await expect(start).toBeEnabled();
  await remove.click();
  await expect(remove).toHaveCount(0);
  await expect(start).toBeDisabled();
  await add.click();

  if (process.env.UPDATE_SCREENSHOTS === "1") {
    await expect(rink(page).locator("canvas")).toBeVisible();
    await page.screenshot({ path: "docs/screenshots/air-hockey-cpu-room.png" });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await start.click();
  await expect(rink(page).locator("canvas")).toBeVisible();
  const cpuScore = score(page, "CPU 1");
  await expect
    .poll(() =>
      frames.some(
        ({ frame }) => frame.mallets[1].y > -0.5 && frame.puck.y > 0.15,
      ),
    )
    .toBe(true);
  await expect
    .poll(async () => Number(await cpuScore.innerText()))
    .toBeGreaterThan(0);

  if (process.env.UPDATE_SCREENSHOTS === "1") {
    await page.screenshot({
      path: "docs/screenshots/air-hockey-cpu-narrow.png",
    });
  }

  const beforeRefresh = frames.at(-1)?.frame.tick ?? 0;
  await page.reload();
  await expect
    .poll(async () => Number(await cpuScore.innerText()))
    .toBeGreaterThan(0);
  await expect
    .poll(() => frames.at(-1)?.frame.tick ?? 0)
    .toBeGreaterThan(beforeRefresh);
  await expect(
    page.getByRole("status").filter({ hasText: "CPU 1 wins!" }),
  ).toBeVisible({ timeout: 25_000 });
  await expect(cpuScore).toHaveText("7");
  await expect(rink(page)).toHaveAttribute("data-active", "false");
});
