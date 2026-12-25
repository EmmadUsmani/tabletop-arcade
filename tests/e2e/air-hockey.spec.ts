import { type CDPSession, expect, type Page, test } from "@playwright/test";
import {
  airHockeyStepsPerSecond,
  airHockeyTable,
} from "../../packages/shared/src/air-hockey";
import {
  decodeWebSocketJson,
  serverMessageSchema,
  webSocketPath,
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

async function goalColors(page: Page) {
  const frame = await rink(page)
    .locator("canvas")
    .screenshot({ scale: "css", style: ".lake,.frog {visibility:hidden}" });
  return page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (byte) => byte.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes]));
    const { width, height } = image;
    const context = new OffscreenCanvas(width, height).getContext("2d");
    if (!context) throw new Error("Could not read the rink frame");
    context.drawImage(image, 0, 0);
    image.close();
    const bandWidth = Math.floor(width * 0.07);
    const bandHeight = Math.floor(height * 0.17);
    const left = Math.floor((width - bandWidth) / 2);
    return [0.05, 0.78].map((top) => {
      const { data } = context.getImageData(
        left,
        Math.floor(height * top),
        bandWidth,
        bandHeight,
      );
      for (let row = 0; row < bandHeight; row++) {
        let orange = 0;
        let cyan = 0;
        for (let column = 0; column < bandWidth; column++) {
          const index = (row * bandWidth + column) * 4;
          const red = data[index] ?? 0;
          const green = data[index + 1] ?? 0;
          const blue = data[index + 2] ?? 0;
          if (red > 160 && red - green > 60 && green - blue > 14) orange++;
          if (blue > 150 && green - red > 45 && blue - red > 45) cyan++;
        }
        if (orange > bandWidth * 0.9) return "orange";
        if (cyan > bandWidth * 0.9) return "cyan";
      }
      return "missing";
    });
  }, frame.toString("base64"));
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
  await host.emulateMedia({ reducedMotion: "no-preference" });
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
    await host.getByRole("button", { name: "Play with friends" }).click();
    await host.getByLabel("Game").selectOption("air_hockey");
    await host.getByLabel("Your nickname").fill("Rae");
    await host.getByLabel("Room name").fill(roomName);
    await host.getByLabel("Visibility").selectOption("public");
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
    await guest.getByRole("button", { name: "Play with friends" }).click();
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
      await expect(
        page.getByRole("region", { name: "Air hockey score" }),
      ).toBeInViewport();
      await expect(rink(page).locator("canvas")).toBeVisible();
      await expect(rink(page)).toHaveAttribute("data-active", "true");
      await expect(score(page, "You")).toHaveText("0");
    }

    const hostCanvas = rink(host).locator("canvas");
    const guestCanvas = rink(guest).locator("canvas");
    const hostView = host.getByRole("button", { name: "Overhead view" });
    const guestView = guest.getByRole("button", { name: "Overhead view" });
    await expect(hostView).toHaveAttribute("aria-pressed", "false");
    await expect(guestView).toHaveAttribute("aria-pressed", "false");
    const guestFirstPerson = await guestCanvas.screenshot();
    await guestView.tap();
    await expect(guestView).toHaveAttribute("aria-pressed", "true");
    await expect(hostView).toHaveAttribute("aria-pressed", "false");
    await expect
      .poll(async () => guestFirstPerson.equals(await guestCanvas.screenshot()))
      .toBe(false);
    const original = await hostCanvas.screenshot();
    await rink(guest).focus();
    await guest.keyboard.press("ArrowLeft");
    await expect
      .poll(() => guestFrames.at(-1)?.frame.mallets[1].x ?? 0)
      .toBeGreaterThan(0.04);
    await expect
      .poll(async () => original.equals(await hostCanvas.screenshot()))
      .toBe(false);
    await dragMallet(guest, await context.newCDPSession(guest));
    const railLimit = airHockeyTable.width / 2 - airHockeyTable.malletRadius;
    await expect
      .poll(() => hostFrames.at(-1)?.frame.mallets[1].x ?? 0)
      .toBe(railLimit);

    const center = await host
      .getByRole("button", { name: "Lock mouse" })
      .evaluate((button) => {
        const { x, y, width, height } = button.getBoundingClientRect();
        return { x: Math.floor(x + width / 2), y: Math.floor(y + height / 2) };
      });
    await host.mouse.click(center.x, center.y);
    await expect(rink(host)).toHaveAttribute("data-locked", "true");
    await expect(
      host.getByText(
        "Move mouse · Click to push · Esc to release · V to switch view",
      ),
    ).toBeVisible();
    // Keyboard input can add a focus outline over the canvas.
    const captureHostCamera = () =>
      host.screenshot({
        clip: { x: 258, y: 525, width: 180, height: 125 },
        style:
          ".air-hockey-rink:focus-visible { outline: none; } .lake,.frog { visibility:hidden }",
      });
    const firstPerson = await captureHostCamera();
    await host.keyboard.press("v");
    await expect(hostView).toHaveAttribute("aria-pressed", "true");
    let previousFrame = firstPerson;
    await expect
      .poll(async () => {
        const frame = await captureHostCamera();
        const settled =
          frame.equals(previousFrame) && !frame.equals(firstPerson);
        previousFrame = frame;
        return settled;
      })
      .toBe(true);
    await expect(rink(host)).toHaveAttribute("data-locked", "true");
    await expect.poll(() => goalColors(host)).toEqual(["cyan", "orange"]);
    await expect.poll(() => goalColors(guest)).toEqual(["orange", "cyan"]);
    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await Promise.all([
        host.screenshot({
          path: "docs/screenshots/air-hockey-overhead-desktop.png",
        }),
        guest.screenshot({
          path: "docs/screenshots/air-hockey-overhead-narrow.png",
        }),
      ]);
    }
    await host.keyboard.press("v");
    await expect(hostView).toHaveAttribute("aria-pressed", "false");
    await expect(guestView).toHaveAttribute("aria-pressed", "true");
    await expect
      .poll(async () => firstPerson.equals(await captureHostCamera()))
      .toBe(true);
    await host.keyboard.press("v");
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
    const flight = hostFrames.filter(
      ({ frame }) => frame.puck.y < -0.2 && frame.rally === 0,
    );
    expect(flight.length).toBeGreaterThan(3);
    let peakSpeed = 0;
    let previous: (typeof flight)[number]["frame"] | undefined;
    for (const observed of flight) {
      const { frame } = observed;
      expect(
        guestFrames.find((guest) => guest.frame.tick === frame.tick),
      ).toEqual(observed);
      if (previous) {
        const distance = Math.hypot(
          frame.puck.x - previous.puck.x,
          frame.puck.y - previous.puck.y,
        );
        const seconds = (frame.tick - previous.tick) / airHockeyStepsPerSecond;
        peakSpeed = Math.max(peakSpeed, distance / seconds);
      }
      previous = frame;
    }
    expect(peakSpeed).toBeGreaterThan(2.5);
    expect(peakSpeed).toBeLessThanOrEqual(4.25 + 1e-6);
    await expect(rink(host)).toHaveAttribute("data-active", "true");
    await expect(rink(host)).toHaveAttribute("data-locked", "true");
    await host.keyboard.press("v");
    await expect(hostView).toHaveAttribute("aria-pressed", "false");
    await host.keyboard.press("Escape");
    await expect(rink(host)).toHaveAttribute("data-locked", "false");
    const lock = host.getByRole("button", { name: "Lock mouse" });
    await expect(lock).toBeEnabled();
    const beforeRefresh = guestFrames.at(-1)?.frame.tick ?? 0;
    await guest.reload();
    await expect(score(guest, "Rae")).toHaveText("1");
    await expect(guestView).toHaveAttribute("aria-pressed", "false");
    await expect(rink(guest)).toHaveAttribute("data-active", "true");
    await expect
      .poll(() => guestFrames.at(-1)?.frame.tick ?? 0)
      .toBeGreaterThan(beforeRefresh);
    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await expect(guestCanvas).toBeVisible();
      await host.screenshot({
        path: "docs/screenshots/air-hockey-desktop.png",
      });
      await guest.screenshot({
        path: "docs/screenshots/air-hockey-narrow.png",
      });
    }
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
  await page.getByRole("button", { name: "Play with friends" }).click();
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

test("single-player air hockey resumes after refresh and plays to seven", async ({
  page,
}) => {
  const frames = observe(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Solo settings" }).click();
  await page.getByLabel("Game").selectOption("air_hockey");
  await page.getByLabel("Your nickname").fill("Rae");
  await expect(page.getByText("First to 7 · 1 CPU opponent")).toBeVisible();
  await page.getByRole("button", { name: "Play air hockey" }).click();

  const surface = rink(page);
  await expect(surface).toHaveAttribute("data-active", "true");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("region", { name: "Waiting room" })).toHaveCount(
    0,
  );
  await expect(page.getByRole("button", { name: "Debug tools" })).toHaveCount(
    0,
  );
  await expect(page.getByLabel("Invite link")).toHaveCount(0);
  const cpuScore = score(page, "CPU 1");
  if (process.env.UPDATE_SCREENSHOTS === "1") {
    await expect(surface.locator("canvas")).toBeVisible();
    await page.screenshot({
      path: "docs/screenshots/air-hockey-solo-narrow.png",
    });
  }

  await surface.press("ArrowRight");
  await expect
    .poll(() => frames.some(({ frame }) => frame.mallets[0].x > 0.01))
    .toBe(true);
  await expect
    .poll(async () => Number(await cpuScore.innerText()))
    .toBeGreaterThan(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "Exit game" })).toBeVisible();
  await expect
    .poll(async () => Number(await cpuScore.innerText()))
    .toBeGreaterThan(0);
  await expect(
    page.getByRole("status").filter({ hasText: "CPU 1 wins!" }),
  ).toBeVisible({ timeout: 25_000 });
  await expect(cpuScore).toHaveText("7");
});

for (const [layout, viewport] of [
  ["desktop", { width: 1440, height: 900 }],
  ["narrow", { width: 390, height: 844 }],
] as const) {
  test(`the air hockey CPU gets back and clears a bank shot on ${layout}`, async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      baseURL,
      viewport,
      hasTouch: layout === "narrow",
      isMobile: layout === "narrow",
      reducedMotion: "reduce",
    });
    try {
      const page = await context.newPage();
      const capture = process.env.UPDATE_SCREENSHOTS === "1";
      let cornerTick: number | undefined;
      let guarded = false;
      let clearTick: number | undefined;
      await page.routeWebSocket(`**${webSocketPath}`, (socket) => {
        const server = socket.connectToServer();
        // This bank reaches the corner across several broadcast and input delays.
        const target = { x: -0.015, y: 0.252 };
        let positioned = false;
        let shot = false;
        server.onMessage((message) => {
          const data = serverMessageSchema.safeParse(
            decodeWebSocketJson(message),
          ).data;
          if (
            capture &&
            clearTick !== undefined &&
            (data?.type === "air_hockey_frame" || data?.type === "room_updated")
          )
            return;
          socket.send(message);
          if (data?.type !== "air_hockey_frame" || data.frame.rally !== 0)
            return;
          const { tick, puck, mallets, rally } = data.frame;

          // Time the opening bank to server frames so browser rendering speed
          // doesn't change the shot. The server still moves both mallets.
          if (!positioned) {
            positioned = true;
            server.send(
              JSON.stringify({
                type: "air_hockey_move",
                requestId: 9_001,
                rally,
                target,
              }),
            );
          }
          if (!shot && mallets[0].y === target.y && mallets[0].x === target.x) {
            shot = true;
            server.send(
              JSON.stringify({
                type: "air_hockey_move",
                requestId: 9_002,
                rally,
                target,
                push: true,
              }),
            );
          }

          if (
            shot &&
            Math.abs(puck.x) > 0.51 &&
            puck.y < -0.935 &&
            puck.y < mallets[1].y - 0.06
          ) {
            cornerTick ??= tick;
          }
          if (cornerTick === undefined) return;
          guarded ||= mallets[1].y < -0.85;
          if (guarded && puck.y > -0.44) clearTick ??= tick;
        });
      });

      await page.goto("/");
      await page.getByRole("button", { name: "Solo settings" }).click();
      await page.getByLabel("Game").selectOption("air_hockey");
      await page.getByRole("button", { name: "Play air hockey" }).click();
      await expect(rink(page).locator("canvas")).toBeVisible();
      await expect.poll(() => clearTick).toBeDefined();
      if (clearTick === undefined || cornerTick === undefined) {
        throw new Error(
          "Expected the CPU to clear the first rally from its corner",
        );
      }
      expect(clearTick - cornerTick).toBeLessThan(120);
      if (capture) {
        await expect(score(page, "You")).toHaveText("0");
        await expect(score(page, "CPU 1")).toHaveText("0");
        await page.screenshot({
          path: `docs/screenshots/air-hockey-recovery-${layout}.png`,
        });
      }
    } finally {
      await context.close();
    }
  });
}

test("both Air hockey seats resume at the same score after a corner stall", async ({
  page: host,
  browser,
}) => {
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
    await host.getByRole("button", { name: "Play with friends" }).click();
    await host.getByLabel("Game").selectOption("air_hockey");
    await host.getByLabel("Your nickname").fill("Rae");
    await host.getByLabel("Room name").fill("Corner rally");
    await host.getByLabel("Visibility").selectOption("private");
    await host.getByRole("button", { name: "Create air hockey room" }).click();
    await guest.goto(
      await host.getByRole("textbox", { name: "Invite link" }).inputValue(),
    );
    await guest.getByLabel("Your nickname").fill("Lee");
    await guest.getByRole("button", { name: "Join room", exact: true }).click();
    await host.getByRole("button", { name: "Start game" }).click();

    // Hold the guest mallet near the back corner to catch the bank shot.
    await expect(rink(guest)).toHaveAttribute("data-active", "true");
    await rink(guest).focus();
    for (let i = 0; i < 9; i += 1) await guest.keyboard.press("ArrowLeft");
    for (let i = 0; i < 5; i += 1) await guest.keyboard.press("ArrowDown");
    await expect
      .poll(() => hostFrames.at(-1)?.frame.mallets[1])
      .toMatchObject({
        x: expect.closeTo(0.405, 4),
        y: expect.closeTo(-0.922, 4),
      });

    const center = await host
      .getByRole("button", { name: "Lock mouse" })
      .evaluate((button) => {
        const { x, y, width, height } = button.getBoundingClientRect();
        return { x: Math.floor(x + width / 2), y: Math.floor(y + height / 2) };
      });
    await host.mouse.click(center.x, center.y);
    await expect(rink(host)).toHaveAttribute("data-locked", "true");
    await host.mouse.move(center.x - 28, center.y - 165);
    await expect
      .poll(() => hostFrames.at(-1)?.frame.mallets[0])
      .toMatchObject({
        x: expect.closeTo(-0.07, 4),
        y: expect.closeTo(0.2845, 4),
      });
    const message = "Puck stuck. Face-off at center.";
    const announcements = [host, guest].map((page) =>
      page.locator(".air-hockey-status"),
    );
    // Fast motion can clear the banner between Playwright locator checks.
    await Promise.all(
      announcements.map((status) =>
        status.evaluate((element, text) => {
          const observer = new MutationObserver(() => {
            if (element.textContent !== text) return;
            element.setAttribute("data-announced", text);
            observer.disconnect();
          });
          observer.observe(element, {
            childList: true,
            characterData: true,
            subtree: true,
          });
        }, message),
      ),
    );
    await host.mouse.down();
    await host.mouse.up();
    await expect
      .poll(() =>
        hostFrames.some(
          ({ frame }) => frame.puck.x > 0.52 && frame.puck.y < -0.94,
        ),
      )
      .toBe(true);
    await Promise.all(
      announcements.map((status) =>
        expect(status).toHaveAttribute("data-announced", message),
      ),
    );
    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await Promise.all([
        host.screenshot({
          path: "docs/screenshots/air-hockey-face-off-desktop.png",
        }),
        guest.screenshot({
          path: "docs/screenshots/air-hockey-face-off-narrow.png",
        }),
      ]);
    }

    for (const [page, opponent] of [
      [host, "Lee"],
      [guest, "Rae"],
    ] as const) {
      await expect(score(page, "You")).toHaveText("0");
      await expect(score(page, opponent)).toHaveText("0");
      await expect(rink(page)).toHaveAttribute("data-active", "true");
    }
    await expect(rink(host)).toHaveAttribute("data-locked", "true");
    const isResumed = ({ frame }: (typeof hostFrames)[number]) =>
      frame.rally === 1 && frame.serveTicks === 0;
    await expect.poll(() => hostFrames.some(isResumed)).toBe(true);
    const resumed = hostFrames.find(isResumed);
    expect(resumed?.frame).toMatchObject({
      puck: { x: 0, y: 0 },
      serveTicks: 0,
    });
    await expect
      .poll(() =>
        guestFrames.find(({ frame }) => frame.tick === resumed?.frame.tick),
      )
      .toEqual(resumed);

    await rink(guest).focus();
    for (let i = 0; i < 9; i += 1) await guest.keyboard.press("ArrowLeft");
    await expect
      .poll(() => hostFrames.at(-1)?.frame.mallets[1].x ?? 0)
      .toBeGreaterThan(0.4);
    await rink(host).focus();
    for (let i = 0; i < 14; i += 1) await host.keyboard.press("ArrowUp");
    await expect(score(host, "You")).toHaveText("1");
    await expect(score(guest, "Rae")).toHaveText("1");
  } finally {
    await context.close();
  }
});
