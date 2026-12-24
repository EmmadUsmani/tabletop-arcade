import { expect, type Page, test } from "@playwright/test";
import { choosePoolCpuPlacement } from "../../packages/server/src/pool-cpu";
import type { PoolView } from "../../packages/shared/src/pool-view";
import {
  type ClientMessage,
  clientMessageSchema,
  decodeWebSocketJson,
  type ServerMessage,
  serverMessageSchema,
  webSocketPath,
} from "../../packages/shared/src/protocol";

const roomName = "Corner Pocket";

function table(page: Page) {
  return page.getByRole("figure", { name: "Pool table" });
}

function controls(page: Page) {
  return page.getByRole("region", { name: "Pool controls" });
}

function scoreboard(page: Page) {
  return page.getByRole("region", { name: "Pool scoreboard" });
}

async function createPool(
  page: Page,
  visibility: "public" | "private",
  name = roomName,
) {
  await page.goto("/");
  await page.getByRole("button", { name: "Host room" }).click();
  await page.getByLabel("Game").selectOption("pool");
  await page.getByLabel("Your nickname").fill("Rae");
  await page.getByLabel("Room name").fill(name);
  await page.getByLabel("Visibility").selectOption(visibility);
  await expect(page.getByLabel("Hands")).toHaveCount(0);
  await page.getByRole("button", { name: "Create pool room" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  return page.getByRole("textbox", { name: "Invite link" }).inputValue();
}

async function joinPool(page: Page, invite: string, nickname: string) {
  await page.goto(invite);
  await expect(page.getByRole("heading", { name: "Join room" })).toBeVisible();
  await page.getByLabel("Your nickname").fill(nickname);
  await page.getByRole("button", { name: "Join room", exact: true }).click();
  await expect(page.getByRole("heading", { name: roomName })).toBeVisible();
}

async function expectPoolScene(
  page: Page,
  view: "aim" | "overhead" | "place" | "watch",
  timeout?: number,
) {
  const scene = table(page);
  await expect(scene).toHaveAttribute("data-view", view, { timeout });
  await expect(scene.getByText("3D preview unavailable.")).toHaveCount(0);
  await expect(scene.getByText("Loading 3D preview…")).toHaveCount(0);
  await expect
    .poll(() => scene.locator("canvas").boundingBox())
    .toEqual({
      x: 0,
      y: 0,
      ...page.viewportSize(),
    });
}

function observePool(page: Page) {
  const views: { type: "room_entered" | "room_updated"; pool: PoolView }[] = [];
  page.on("websocket", (socket) => {
    socket.on("framereceived", ({ payload }) => {
      const parsed = serverMessageSchema.safeParse(
        decodeWebSocketJson(payload),
      );
      if (!parsed.success) return;
      const { data } = parsed;
      if (
        (data.type === "room_entered" || data.type === "room_updated") &&
        data.room.game === "pool" &&
        data.room.pool
      ) {
        views.push({ type: data.type, pool: data.room.pool });
      }
    });
  });
  return views;
}

function observePoolAim(page: Page) {
  const updates: Extract<ServerMessage, { type: "pool_aim_updated" }>[] = [];
  page.on("websocket", (socket) => {
    socket.on("framereceived", ({ payload }) => {
      const parsed = serverMessageSchema.safeParse(
        decodeWebSocketJson(payload),
      );
      if (parsed.success && parsed.data.type === "pool_aim_updated")
        updates.push(parsed.data);
    });
  });
  return updates;
}

test("two players aim and shoot 8-ball, then place the cue after a foul", async ({
  page: host,
  browser,
}, { repeatEachIndex, retry }) => {
  const name =
    repeatEachIndex || retry
      ? `${roomName} ${repeatEachIndex}-${retry}`
      : roomName;
  await host.setViewportSize({ width: 1440, height: 900 });
  const guestContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const guest = await guestContext.newPage();
  const shots: Extract<ClientMessage, { type: "pool_shoot" }>[] = [];
  host.on("websocket", (socket) => {
    socket.on("framesent", ({ payload }) => {
      const message = clientMessageSchema.safeParse(
        decodeWebSocketJson(payload),
      );
      if (message.success && message.data.type === "pool_shoot")
        shots.push(message.data);
    });
  });
  try {
    await createPool(host, "public", name);
    const start = host.getByRole("button", { name: "Start game" });
    await expect(start).toBeDisabled();
    await expect(host.getByRole("button", { name: "Add CPU" })).toBeEnabled();

    await guest.goto("/");
    await guest.getByRole("button", { name: "Host room" }).click();
    await guest.getByLabel("Your nickname").fill("Lee");
    const listing = guest.getByRole("listitem").filter({
      has: guest.getByText(name, { exact: true }),
    });
    await expect(listing).toContainText("Pool · waiting · 1/6 seats");
    await listing.getByRole("button", { name: `Join ${name}` }).click();
    await expect(
      guest.getByRole("heading", { name: "Players 2/6" }),
    ).toBeVisible();
    await start.click();
    await expect(host.locator(".room-details")).toContainText("8-ball");
    await expect(controls(host).getByText("Your break")).toBeVisible();
    await expect(controls(guest).getByText("Rae to shoot")).toBeVisible();
    for (const page of [host, guest]) {
      const board = scoreboard(page);
      await expect(board).toBeInViewport();
      await expect(board.getByRole("listitem")).toHaveCount(2);
      await expect(board.getByText("Open")).toHaveCount(2);
      await expect(board.locator('[aria-current="true"]')).toContainText("Rae");
      await expect(board.getByRole("img")).toHaveCount(0);
    }
    await expect(
      controls(guest).getByRole("button", { name: "Shoot" }),
    ).toHaveCount(0);
    await controls(host).getByRole("button", { name: "Cue view" }).click();
    await expectPoolScene(host, "aim");
    await expectPoolScene(guest, "overhead");
    await controls(guest).getByRole("button", { name: "Table text" }).click();
    const tableText = guest.getByRole("region", { name: "Ball positions" });
    await expect(tableText.getByRole("row")).toHaveCount(17);
    await expect(
      tableText.getByRole("rowheader", { name: "Cue" }),
    ).toBeVisible();
    await guest.keyboard.press("Escape");
    await expect(tableText).toBeHidden();

    const aim = controls(host).getByRole("slider", {
      name: "Aim",
      exact: true,
    });
    const canvas = table(host).locator("canvas");
    const before = await canvas.screenshot();
    await expect(aim).toHaveValue("0");
    await host.mouse.move(720, 425);
    await host.mouse.down();
    await host.mouse.move(680, 425, { steps: 4 });
    await host.mouse.up();
    await expect(aim).toHaveValue("6");
    await expect
      .poll(async () => before.equals(await canvas.screenshot()))
      .toBe(false);
    await aim.press("ArrowRight");
    await expect(aim).toHaveValue("6.05");
    await controls(host).getByRole("button", { name: "Table view" }).click();
    await expectPoolScene(host, "overhead");
    await expect(
      controls(host).getByRole("button", { name: "Shoot" }),
    ).toBeEnabled();
    await controls(host).getByRole("button", { name: "Cue view" }).click();
    await expect(aim).toHaveValue("6.05");

    const aimedTable = await canvas.screenshot();
    await controls(host)
      .getByRole("button", { name: "Place cue ball" })
      .click();
    await expectPoolScene(host, "place");
    await expect
      .poll(async () => aimedTable.equals(await canvas.screenshot()))
      .toBe(false);
    const confirmBreakPlacement = controls(host).getByRole("button", {
      name: "Confirm placement",
    });
    await expect(confirmBreakPlacement).toBeEnabled();
    await canvas.click({ position: { x: 720, y: 392 } });
    await expect(confirmBreakPlacement).toBeDisabled();
    await controls(host)
      .getByRole("button", { name: "Cancel", exact: true })
      .click();
    await expect(aim).toHaveValue("6.05");

    const power = controls(host).getByRole("slider", {
      name: "Power",
      exact: true,
    });
    const side = controls(host).getByRole("slider", { name: "Side spin" });
    const vertical = controls(host).getByRole("slider", {
      name: "Top / back spin",
    });
    await aim.fill("0");
    await power.fill("62");
    await side.fill("30");
    await vertical.fill("-40");
    await expect(side).toHaveAttribute("aria-valuetext", "30 percent right");
    await expect(vertical).toHaveAttribute("aria-valuetext", "40 percent back");
    await expect(power).toHaveAttribute("aria-valuetext", "62 percent");
    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await host.screenshot({ path: "docs/screenshots/pool-aim-desktop.png" });
    }
    await aim.fill("180");
    await power.fill("5");
    await controls(host)
      .getByRole("button", { name: "Shoot", exact: true })
      .click();
    const summaryCards = [host, guest].map((page) =>
      page.getByRole("region", { name: "Shot summary" }),
    );
    await Promise.all(
      summaryCards.map(async (card, i) => {
        await expect(card).toContainText("Ball in hand for Lee");
        await expect(card).toContainText("Rae’s shot");
        await expect(card).toContainText("No object ball hit");
        const viewer = i === 0 ? host : guest;
        await expect(
          controls(viewer).getByRole("button", { name: "Confirm placement" }),
        ).toHaveCount(0);
      }),
    );
    await expect(controls(host).getByText("Lee to shoot")).toBeVisible();
    expect(shots).toHaveLength(1);
    expect(shots[0]?.shot).toMatchObject({
      direction: { x: -1 },
      power: 0.05,
      tipOffset: { x: 0.3, y: -0.4 },
    });
    await expect(
      controls(guest).getByText("Your shot · Ball in hand"),
    ).toBeVisible();
    await expectPoolScene(guest, "place");
    for (const page of [host, guest]) {
      await expect(
        page.getByRole("region", { name: "Shot summary" }),
      ).toHaveCount(0);
      await expect(
        scoreboard(page).getByRole("list", { name: "Recent turns" }),
      ).toHaveText("Rae · No object ball hit");
      await expect(
        scoreboard(page).locator('[aria-current="true"]'),
      ).toContainText("Lee");
      await expect(scoreboard(page).getByRole("img")).toHaveCount(0);
    }

    const along = controls(guest).getByRole("slider", { name: "Along table" });
    const across = controls(guest).getByRole("slider", {
      name: "Across table",
    });
    const initial = await along.inputValue();
    await table(guest)
      .locator("canvas")
      .click({ position: { x: 220, y: 367 } });
    await expect(along).not.toHaveValue(initial);
    const acrossBefore = await across.inputValue();
    await across.press("ArrowRight");
    await expect(across).not.toHaveValue(acrossBefore);
    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await across.blur();
      await guest.screenshot({
        path: "docs/screenshots/pool-placement-narrow.png",
      });
    }
    await controls(guest)
      .getByRole("button", { name: "Confirm placement" })
      .click();
    await expectPoolScene(guest, "overhead");
    await guest.reload();
    await expectPoolScene(guest, "overhead");
    await expect(
      controls(guest).getByRole("button", { name: "Shoot", exact: true }),
    ).toBeInViewport();
    await expect(
      scoreboard(guest).getByRole("list", { name: "Recent turns" }),
    ).toHaveText("Rae · No object ball hit");
    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await guest.getByRole("heading", { name }).blur();
      await guest.screenshot({ path: "docs/screenshots/pool-aim-narrow.png" });
    }
    await guest.setViewportSize({ width: 390, height: 700 });
    await expectPoolScene(guest, "overhead");
    await expect(
      controls(guest).getByRole("button", { name: "Shoot", exact: true }),
    ).toBeInViewport();
    await guest.setViewportSize({ width: 568, height: 320 });
    await expectPoolScene(guest, "overhead");
    await expect(
      controls(guest).getByRole("button", { name: "Shoot", exact: true }),
    ).toBeInViewport({ ratio: 1 });
    await expect(
      controls(guest).getByRole("button", { name: "Table text" }),
    ).toBeInViewport({ ratio: 1 });
    await expect(
      guest.getByRole("button", { name: "Camera", exact: true }),
    ).toBeInViewport({ ratio: 1 });
    await expect(
      scoreboard(guest).getByRole("list", { name: "Recent turns" }),
    ).toBeInViewport({ ratio: 1 });
    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await guest.screenshot({
        path: "docs/screenshots/pool-history-landscape.png",
      });
    }
    await controls(guest)
      .getByRole("slider", { name: "Power", exact: true })
      .fill("1");
    await controls(guest)
      .getByRole("button", { name: "Shoot", exact: true })
      .click();
    await expect(
      controls(host).getByText("Your shot · Ball in hand"),
    ).toBeVisible();
    await expect(controls(guest).getByText("Rae to shoot")).toBeVisible();
  } finally {
    await guestContext.close();
  }
});

async function missPoolBreak(page: Page) {
  const hud = controls(page);
  await hud.getByRole("slider", { name: "Aim", exact: true }).fill("180");
  await hud.getByRole("slider", { name: "Power", exact: true }).fill("5");
  await hud.getByRole("button", { name: "Shoot", exact: true }).click();
}

test("cue and spin drags share the aim guide and a narrow ball drag places it", async ({
  page: host,
  browser,
}) => {
  await host.setViewportSize({ width: 1440, height: 900 });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    reducedMotion: "reduce",
  });
  try {
    const guest = await context.newPage();
    const aimUpdates = observePoolAim(guest);
    const shots: Extract<ClientMessage, { type: "pool_shoot" }>[] = [];
    const guestViews = observePool(guest);
    let holdSpinAim = false;
    let heldSpinAim: string | Buffer | undefined;
    await host.routeWebSocket(`**${webSocketPath}`, (socket) => {
      const server = socket.connectToServer();
      socket.onMessage((message) => {
        const data = clientMessageSchema.safeParse(
          decodeWebSocketJson(message),
        ).data;
        if (data?.type === "pool_aim" && data.shot) {
          if (holdSpinAim) {
            heldSpinAim = message;
            return;
          }
          if (heldSpinAim !== undefined) {
            server.send(heldSpinAim);
            heldSpinAim = undefined;
          }
        }
        server.send(message);
      });
    });
    host.on("websocket", (socket) => {
      socket.on("framesent", ({ payload }) => {
        const parsed = clientMessageSchema.safeParse(
          decodeWebSocketJson(payload),
        );
        if (parsed.success && parsed.data.type === "pool_shoot")
          shots.push(parsed.data);
      });
    });
    const invite = await createPool(host, "private");
    await joinPool(guest, invite, "Lee");
    await host.getByRole("button", { name: "Start game" }).click();
    await controls(host).getByRole("button", { name: "Cue view" }).click();
    await expectPoolScene(host, "aim");
    await expectPoolScene(guest, "overhead");
    await expect(table(guest)).toHaveAttribute("data-camera", "shooter");
    await expect
      .poll(() => aimUpdates.at(-1)?.shot)
      .toMatchObject({ power: 0.8 });

    const hostHud = controls(host);
    const hostCanvas = table(host).locator("canvas");
    const guestCanvas = table(guest).locator("canvas");
    const cursor = (page: Page) =>
      table(page)
        .locator("canvas")
        .evaluate((canvas) => getComputedStyle(canvas).cursor);
    const power = hostHud.getByRole("slider", { name: "Power", exact: true });
    const side = hostHud.getByRole("slider", { name: "Side spin" });
    const vertical = hostHud.getByRole("slider", { name: "Top / back spin" });
    const aim = hostHud.getByRole("slider", { name: "Aim", exact: true });

    await host.mouse.move(720, 638);
    await expect.poll(() => cursor(host)).toBe("grab");
    await host.mouse.down();
    // Deliver the last two spin updates together to exercise relay throttling.
    holdSpinAim = true;
    await host.mouse.move(734, 625);
    await expect.poll(() => heldSpinAim).toBeDefined();
    holdSpinAim = false;
    await host.mouse.move(746, 614);
    await host.mouse.up();
    const sideOffset = Number(await side.inputValue());
    const topOffset = Number(await vertical.inputValue());
    expect(sideOffset).toBeGreaterThan(20);
    expect(topOffset).toBeGreaterThan(10);
    await expect(aim).toHaveValue("0");
    await expect
      .poll(() => aimUpdates.at(-1)?.shot?.tipOffset)
      .toEqual({
        x: sideOffset / 100,
        y: topOffset / 100,
      });
    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await host.screenshot({
        path: "docs/screenshots/pool-spin-aim-desktop.png",
      });
      await guest.screenshot({
        path: "docs/screenshots/pool-spin-aim-narrow.png",
      });
    }

    await aim.fill("0.85");
    await expect
      .poll(() => aimUpdates.at(-1)?.shot?.direction.y)
      .toBeGreaterThan(0.01);
    await hostHud.getByRole("button", { name: "Table view" }).click();
    await expectPoolScene(host, "overhead");
    const guideFrame = await guestCanvas.screenshot();
    await hostHud.getByRole("button", { name: "Cue view" }).click();
    await host.mouse.move(666, 606);
    await expect.poll(() => cursor(host)).toBe("grab");
    await host.mouse.down();
    await expectPoolScene(host, "place");
    await host.mouse.up();
    await expect.poll(() => aimUpdates.at(-1)?.shot).toBeNull();
    await expect
      .poll(async () => guideFrame.equals(await guestCanvas.screenshot()))
      .toBe(false);
    await hostHud.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect
      .poll(() => aimUpdates.at(-1)?.shot?.direction.y)
      .toBeGreaterThan(0.01);

    await aim.fill("180");
    await host.mouse.move(740, 763);
    await expect.poll(() => cursor(host)).toBe("grab");
    await host.mouse.down();
    await host.mouse.up();
    await expect(power).toHaveValue("80");
    expect(shots).toHaveLength(0);

    await host.mouse.down();
    await host.mouse.move(740, 809, { steps: 5 });
    const pulled = Number(await power.inputValue());
    expect(pulled).toBeGreaterThan(25);
    expect(pulled).toBeLessThan(55);
    await expect.poll(() => aimUpdates.at(-1)?.shot?.power).toBe(pulled / 100);
    await expect(hostCanvas).toBeVisible();
    await host.mouse.up();
    await expectPoolScene(guest, "place", 10_000);
    expect(shots).toHaveLength(1);
    expect(shots[0]?.shot).toMatchObject({
      direction: { x: -1 },
      power: pulled / 100,
      tipOffset: { x: sideOffset / 100, y: topOffset / 100 },
    });
    const guestHud = controls(guest);
    const confirm = guestHud.getByRole("button", { name: "Confirm placement" });
    const along = guestHud.getByRole("slider", { name: "Along table" });
    const initial = await along.inputValue();
    const touch = await context.newCDPSession(guest);
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: 195, y: 503 }],
    });
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: 80, y: 420 }],
    });
    await expect(confirm).toBeDisabled();
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: 221, y: 365 }],
    });
    await expect(along).not.toHaveValue(initial);
    await expect(confirm).toBeEnabled();
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expectPoolScene(guest, "overhead");
    await expect
      .poll(() => guestViews.at(-1)?.pool.state.balls[0]?.number)
      .toBe(0);
  } finally {
    await context.close();
  }
});

test("a solo host can seat and play 8-ball against a medium CPU", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const views = observePool(page);
  await createPool(page, "private", "Solo pool practice");
  await page.getByRole("button", { name: "Add CPU" }).click();
  const cpu = page.getByRole("listitem").filter({ hasText: "CPU 1" });
  await expect(cpu).toContainText("Medium");
  await cpu.getByRole("button", { name: "Remove CPU 1" }).click();
  const start = page.getByRole("button", { name: "Start game" });
  await expect(start).toBeDisabled();
  await page.getByRole("button", { name: "Add CPU" }).click();
  await expect(start).toBeEnabled();
  if (process.env.UPDATE_SCREENSHOTS === "1") {
    await expectPoolScene(page, "overhead");
    await page.screenshot({
      path: "docs/screenshots/pool-cpu-setup-desktop.png",
      style:
        ".share-link input { color: transparent !important; } .share-code { visibility: hidden; }",
    });
  }
  await start.click();
  await expect(page.locator(".room-details")).toContainText("8-ball");
  await page.setViewportSize({ width: 390, height: 844 });
  if (process.env.UPDATE_SCREENSHOTS === "1") {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expectPoolScene(page, "overhead");
  }
  await missPoolBreak(page);
  await expect(
    controls(page).getByText("CPU 1’s shot is rolling"),
  ).toBeVisible();
  if (process.env.UPDATE_SCREENSHOTS === "1") {
    await expectPoolScene(page, "watch");
    await page.screenshot({
      path: "docs/screenshots/pool-cpu-shot-narrow.png",
    });
  }
  const snapshot = (revision: number, playing: boolean) =>
    views.find(
      ({ pool }) => pool.revision === revision && !!pool.playback === playing,
    )?.pool;
  expect(snapshot(1, false)?.state.ballInHand).toBe(true);
  const placed = snapshot(2, false)?.state;
  expect(placed?.balls.find(({ number }) => number === 0)).toBeDefined();
  const cpuShot = snapshot(3, true);
  expect(cpuShot?.state).toEqual(placed);
  await expect
    .poll(() => snapshot(3, false)?.state.lastShot?.shooterId, {
      timeout: 10_000,
    })
    .toBe(placed?.turnId);
});

test("single-player pool starts a 9-ball rack and plays to a winner", async ({
  page,
}) => {
  test.setTimeout(85_000);
  const views = observePool(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "Solo settings" }).click();
  await page.getByLabel("Your nickname").fill("Rae");
  await page.getByLabel("Game").selectOption("pool");
  const opponents = page.getByLabel("CPU opponents");
  await expect(opponents.locator("option")).toHaveText([
    "1",
    "2",
    "3",
    "4",
    "5",
  ]);
  await expect(page.getByText("8-ball", { exact: true })).toBeVisible();
  await opponents.selectOption("2");
  await expect(page.getByText("9-ball", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Play pool" }).click();
  await expect(controls(page).getByText("Your break")).toBeVisible();
  await expect(page.locator(".room-details")).toHaveText(
    "Single player · 9-ball",
  );
  await expect(page.getByRole("region", { name: "Waiting room" })).toHaveCount(
    0,
  );
  await expect(page.getByRole("button", { name: "Debug tools" })).toHaveCount(
    0,
  );
  await expect(page.getByLabel("Invite link")).toHaveCount(0);
  if (process.env.UPDATE_SCREENSHOTS === "1") {
    await expectPoolScene(page, "overhead");
    await page.screenshot({ path: "docs/screenshots/pool-solo-desktop.png" });
  }

  const playerId = views[0]?.pool.state.turnId;
  expect(playerId).toBeTruthy();
  const panel = controls(page);
  const shoot = panel.getByRole("button", { name: "Shoot", exact: true });
  const place = panel.getByRole("button", { name: "Confirm placement" });
  const winner = panel.getByText(/^CPU [12] wins the rack$/);
  // Scratch or miss on the human turns to give the CPUs open shots.
  for (let turn = 0; turn < 20; turn++) {
    await expect(place.or(shoot).or(winner)).toBeVisible({ timeout: 35_000 });
    if (await winner.isVisible()) break;
    if (await place.isVisible()) {
      const state = views.at(-1)?.pool.state;
      const position = state && choosePoolCpuPlacement(state);
      if (!position) throw new Error("No valid cue ball placement");
      await panel
        .getByRole("slider", { name: "Along table" })
        .fill(String(position.x));
      await panel
        .getByRole("slider", { name: "Across table" })
        .fill(String(position.y));
      await place.click();
    }
    await panel.getByRole("slider", { name: "Aim", exact: true }).fill("180");
    await panel.getByRole("slider", { name: "Power", exact: true }).fill("1");
    await shoot.click();
    await expect(shoot).toHaveCount(0);
  }
  await expect(winner).toBeVisible();
  const final = views.at(-1)?.pool.state;
  expect(final?.winnerId).toBeTruthy();
  expect(final?.winnerId).not.toBe(playerId);
  expect(final?.lastShot?.pocketed).toContain(9);
  await expect(scoreboard(page).getByText("Target")).toHaveCount(0);
  await expect(
    scoreboard(page).getByRole("img", { name: "Ball 9" }),
  ).toBeVisible();
  const winnerName = ((await winner.textContent()) ?? "").replace(
    / wins the rack$/,
    "",
  );
  await expect(
    scoreboard(page)
      .getByRole("listitem")
      .filter({
        has: page.getByText("Winner", { exact: true }),
      }),
  ).toContainText(winnerName);
  await page.getByRole("button", { name: "Exit game" }).click();
  await expect(
    page.getByRole("heading", { name: "Single player" }),
  ).toBeVisible();
});

test("two browsers see the same CPU turn and playback in 9-ball", async ({
  page: host,
  browser,
}) => {
  const guestContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  try {
    const guest = await guestContext.newPage();
    const logs = [observePool(host), observePool(guest)];
    const aiming = [observePoolAim(host), observePoolAim(guest)];
    const invite = await createPool(host, "private");
    await host.getByRole("button", { name: "Add CPU" }).click();
    await joinPool(guest, invite, "Lee");
    await expect(guest.getByRole("button", { name: "Add CPU" })).toHaveCount(0);
    await host.getByRole("button", { name: "Start game" }).click();
    for (const page of [host, guest]) {
      await expect(page.locator(".room-details")).toContainText("9-ball");
      await expect(
        scoreboard(page).getByRole("img", { name: "Ball 1" }),
      ).toBeVisible();
    }
    await missPoolBreak(host);
    await expect
      .poll(
        () =>
          logs.map((log) =>
            log.some(({ pool }) => pool.recentTurns[0]?.revision === 1),
          ),
        { timeout: 10_000, message: "Both seats finish the break summary" },
      )
      .toEqual([true, true]);
    const messages = (revision: number, playing: boolean) =>
      logs.map(
        (log) =>
          log.find(
            ({ pool }) =>
              pool.revision === revision && !!pool.playback === playing,
          )?.pool,
      );
    await expect.poll(() => messages(3, true).filter(Boolean)).toHaveLength(2);
    const [hostShot, guestShot] = messages(3, true);
    expect(hostShot?.state.mode).toBe("9-ball");
    expect(hostShot?.playback).toBeDefined();
    expect(hostShot).toEqual(guestShot);
    const cpuAims = aiming.map(
      (log) => log.find(({ revision }) => revision === 2)?.shot,
    );
    expect(cpuAims[0]).toBeTruthy();
    expect(cpuAims[1]).toEqual(cpuAims[0]);
    await expect
      .poll(() => messages(3, false).filter(Boolean), { timeout: 10_000 })
      .toHaveLength(2);
    const [hostResult, guestResult] = messages(3, false);
    expect(hostResult?.state.lastShot?.firstContact).toBe(1);
    expect(hostResult).toEqual(guestResult);
  } finally {
    await guestContext.close();
  }
});

test("three invited players rotate turns in 9-ball", async ({
  page: host,
  browser,
}) => {
  const guestContext = await browser.newContext();
  const thirdContext = await browser.newContext();
  try {
    const [guest, third] = await Promise.all([
      guestContext.newPage(),
      thirdContext.newPage(),
    ]);
    const invite = await createPool(host, "private");
    await joinPool(guest, invite, "Lee");
    await joinPool(third, invite, "Iris");
    await expect(
      host.getByRole("heading", { name: "Players 3/6" }),
    ).toBeVisible();
    await host.getByRole("button", { name: "Start game" }).click();
    for (const page of [host, guest, third]) {
      await expect(page.locator(".room-details")).toContainText("9-ball");
    }
    await controls(host)
      .getByRole("slider", { name: "Power", exact: true })
      .fill("1");
    await controls(host)
      .getByRole("button", { name: "Shoot", exact: true })
      .click();
    await expect(
      controls(guest).getByText("Your shot · Ball in hand"),
    ).toBeVisible();
    await expect(controls(third).getByText("Lee to shoot")).toBeVisible();
    await expect(
      controls(guest).getByText("First contact · 1", { exact: true }),
    ).toBeVisible();
    await controls(guest)
      .getByRole("button", { name: "Confirm placement" })
      .click();
    await controls(guest)
      .getByRole("slider", { name: "Power", exact: true })
      .fill("1");
    await controls(guest)
      .getByRole("button", { name: "Shoot", exact: true })
      .click();
    await expect(
      controls(third).getByText("Your shot · Ball in hand"),
    ).toBeVisible();
    await expect(controls(host).getByText("Iris to shoot")).toBeVisible();
    await host.getByRole("button", { name: "Leave room" }).click();
    await guest.getByRole("button", { name: "Leave room" }).click();
    await expect(controls(third).getByText("You win the rack")).toBeVisible();
  } finally {
    await Promise.all([guestContext.close(), thirdContext.close()]);
  }
});

test("a Pool shot plays from the same server frames in three browsers", async ({
  page: host,
  browser,
}) => {
  const normalMotion = (process.env.TABLETOP_FAST_MOTION ?? "1") !== "1";
  const capture = process.env.UPDATE_SCREENSHOTS === "1";
  await host.setViewportSize(
    capture ? { width: 1440, height: 900 } : { width: 1080, height: 700 },
  );
  await host.emulateMedia({ reducedMotion: "no-preference" });
  const guestContext = await browser.newContext({
    viewport: capture
      ? { width: 390, height: 844 }
      : { width: 360, height: 700 },
    reducedMotion: "no-preference",
  });
  const thirdContext = await browser.newContext({
    viewport: { width: 390, height: 700 },
    reducedMotion: "reduce",
  });
  try {
    const [guest, third] = await Promise.all([
      guestContext.newPage(),
      thirdContext.newPage(),
    ]);
    const views = [host, guest, third].map(observePool);
    await guest.routeWebSocket(`**${webSocketPath}`, (socket) => {
      const server = socket.connectToServer();
      let delayed = false;
      server.onMessage((message) => {
        const data = serverMessageSchema.safeParse(
          decodeWebSocketJson(message),
        ).data;
        if (
          !delayed &&
          data?.type === "room_updated" &&
          data.room.game === "pool" &&
          data.room.pool?.playback
        ) {
          delayed = true;
          setTimeout(() => socket.send(message), 160);
        } else {
          socket.send(message);
        }
      });
    });
    // The spectator and shooter can have different wall clocks.
    await guest.addInitScript(() => {
      const now = Date.now;
      Date.now = () => now() + 6 * 60 * 60 * 1000;
    });
    const invite = await createPool(host, "private");
    await joinPool(guest, invite, "Lee");
    await joinPool(third, invite, "Iris");
    await expect(
      host.getByRole("heading", { name: "Players 3/6" }),
    ).toBeVisible();
    await host.getByRole("button", { name: "Start game" }).click();
    await controls(host).getByRole("button", { name: "Cue view" }).click();
    await Promise.all([
      expectPoolScene(host, "aim"),
      expectPoolScene(guest, "overhead"),
      expectPoolScene(third, "overhead"),
    ]);
    for (const page of [host, guest]) {
      await table(page).evaluate((scene: HTMLElement) => {
        const changes: Record<string, number> = {};
        const watch = new MutationObserver(() => {
          const phase = scene.dataset.shotPhase;
          if (phase && changes[phase] === undefined) {
            changes[phase] = performance.timeOrigin + performance.now();
            scene.dataset.testPhases = JSON.stringify(changes);
          }
        });
        watch.observe(scene, {
          attributes: true,
          attributeFilter: ["data-shot-phase"],
        });
      });
    }
    const guestCanvas = table(guest).locator("canvas");
    const before = await guestCanvas.screenshot();
    await controls(host)
      .getByRole("slider", { name: "Power", exact: true })
      .fill("100");
    await controls(host)
      .getByRole("button", { name: "Shoot", exact: true })
      .click();

    const returning = (async () => {
      await expect(
        controls(third).getByText("Rae’s shot is rolling"),
      ).toBeVisible();
      await third.reload();
      await expect
        .poll(
          () =>
            views[2]?.find(({ type }) => type === "room_entered")?.pool.playback
              ?.startsAt,
        )
        .toBe(
          views[0]?.find(({ pool }) => pool.playback)?.pool.playback?.startsAt,
        );
    })();
    const watching = (async () => {
      if (capture && normalMotion) {
        await Promise.all(
          [host, guest].map(async (page) => {
            await expect(table(page)).toHaveAttribute(
              "data-shot-phase",
              "hold",
            );
            await page.screenshot({
              path: `docs/screenshots/pool-shot-hold-${page === host ? "desktop" : "narrow"}.png`,
            });
          }),
        );
      }
      await Promise.all([
        expectPoolScene(host, "watch"),
        expectPoolScene(guest, "watch"),
      ]);
      await expect(
        controls(host).getByText("Your shot is rolling"),
      ).toBeVisible();
      await expect(
        controls(guest).getByText("Rae’s shot is rolling"),
      ).toBeVisible();
      for (const page of [host, guest]) {
        await expect(
          controls(page).getByRole("button", {
            name: /^(Shoot|Place cue ball|Confirm placement)$/,
          }),
        ).toHaveCount(0);
      }
      await expect
        .poll(async () => before.equals(await guestCanvas.screenshot()))
        .toBe(false);
      await expect(table(guest)).toHaveAttribute("data-view", "watch");
      if (capture) {
        await Promise.all([
          host.screenshot({ path: "docs/screenshots/pool-shot-desktop.png" }),
          guest.screenshot({ path: "docs/screenshots/pool-shot-narrow.png" }),
        ]);
      }
    })();
    await Promise.all([returning, watching]);

    const shots = views.map(
      (log) => log.find(({ pool }) => pool.playback)?.pool,
    );
    const playback = shots[0]?.playback;
    if (!playback) throw new Error("Expected a scheduled shot");
    const holdMs = normalMotion ? 500 : 180;
    expect(playback.startsAt - playback.cameraSettlesAt).toBe(holdMs);
    const phases: Record<string, number>[] = await Promise.all(
      [host, guest].map(async (page) =>
        JSON.parse(
          (await table(page).getAttribute("data-test-phases")) ?? "{}",
        ),
      ),
    );
    const [shooting, spectating] = phases;
    if (
      !shooting?.flight ||
      !shooting.hold ||
      !shooting.rolling ||
      !spectating?.hold ||
      !spectating.rolling
    )
      throw new Error(
        `Expected the shot phases in both tabs: ${JSON.stringify(phases)}`,
      );
    expect(shooting.hold - shooting.flight).toBeGreaterThan(80);
    if (normalMotion)
      expect(shooting.rolling - shooting.hold).toBeGreaterThan(250);
    expect(Math.abs(shooting.rolling - spectating.rolling)).toBeLessThan(120);
    expect(shots[0]?.playback?.frames.length).toBeGreaterThan(60);
    expect(shots[0]?.playback?.frames[1]?.[0]?.[2]).toBeDefined();
    expect(shots[0]?.playback?.frames.some((frame) => frame[1]?.[2])).toBe(
      true,
    );
    for (const shot of shots.slice(1)) expect(shot).toEqual(shots[0]);
    const settled = (log: ReturnType<typeof observePool>) =>
      log.find(({ pool }) => pool.revision === 1 && !pool.playback)?.pool;
    await expect
      .poll(() =>
        views.map((log) => settled(log)?.state.lastShot?.firstContact),
      )
      .toEqual([1, 1, 1]);
    expect(settled(views[1] ?? [])).toEqual(settled(views[0] ?? []));
    expect(settled(views[2] ?? [])).toEqual(settled(views[0] ?? []));
    expect(
      settled(views[0] ?? [])?.state.balls.some(
        ({ number, orientation }) => number !== 0 && orientation,
      ),
    ).toBe(true);
    await expect(table(host)).not.toHaveAttribute("data-view", "watch");
    await expect(table(guest)).not.toHaveAttribute("data-view", "watch");
    await expect(table(third)).not.toHaveAttribute("data-view", "watch");
  } finally {
    await Promise.all([guestContext.close(), thirdContext.close()]);
  }
});

test("V switches the pool planning view and preserves saved camera settings", async ({
  page,
}) => {
  await page.goto("/debug");
  await page.getByRole("button", { name: "Play pool" }).click();
  await expectPoolScene(page, "overhead");

  await page.keyboard.press("v");
  const cameraButton = page.getByRole("button", {
    name: "Camera",
    exact: true,
  });
  const cameraMenu = page.getByRole("region", { name: "Camera", exact: true });
  await cameraButton.click();
  await cameraMenu.getByLabel("Preset").selectOption("custom");
  await cameraMenu.getByLabel("My shots").selectOption("stay");
  await page.keyboard.press("Escape");

  const hud = controls(page);
  const overhead = hud.getByRole("button", { name: "Table view (V)" });
  const aim = hud.getByRole("button", { name: "Cue view (V)" });
  await expect(overhead).toHaveAttribute("aria-keyshortcuts", "V");
  await expect(hud.getByText(/Drag cloth to aim/)).toBeVisible();
  for (const key of ["Control+v", "Alt+v", "Meta+v"]) {
    await page.keyboard.press(key);
    await expect(table(page)).toHaveAttribute("data-camera", "aim");
  }
  await page.getByRole("button", { name: "Debug tools" }).click();
  await page.getByRole("textbox", { name: "Invite link" }).press("v");
  await expect(table(page)).toHaveAttribute("data-camera", "aim");
  await page.keyboard.press("Escape");

  await hud.getByRole("button", { name: "Place cue ball" }).click();
  await page.keyboard.press("v");
  await expectPoolScene(page, "place");
  await hud.getByRole("button", { name: "Cancel", exact: true }).click();

  await page.keyboard.press("v");
  await expect(aim).toBeVisible();
  await expect(table(page)).toHaveAttribute("data-camera", "overhead");
  await expect(
    hud.getByRole("button", { name: "Shoot", exact: true }),
  ).toBeEnabled();
  await page.keyboard.press("v");
  await expect(overhead).toBeVisible();
  await expect(table(page)).toHaveAttribute("data-camera", "aim");

  await page.keyboard.press("v");
  await expect(aim).toBeVisible();
  await page.reload();
  await expectPoolScene(page, "overhead");
  await cameraButton.click();
  await expect(cameraMenu.getByLabel("Preset")).toHaveValue("custom");
  await expect(cameraMenu.getByLabel("My shots")).toHaveValue("stay");
});

test("pool defaults to Immersive and saves camera presets per browser", async ({
  page: host,
  browser,
}) => {
  const capture = process.env.UPDATE_SCREENSHOTS === "1";
  await host.setViewportSize(
    capture ? { width: 1440, height: 900 } : { width: 1080, height: 700 },
  );
  await host.emulateMedia({ reducedMotion: "no-preference" });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "no-preference",
  });
  try {
    const guest = await context.newPage();
    const aimUpdates = observePoolAim(guest);
    const invite = await createPool(host, "private");
    await joinPool(guest, invite, "Lee");
    await host.getByRole("button", { name: "Start game" }).click();
    await controls(host).getByRole("button", { name: "Cue view" }).click();
    await Promise.all([
      expectPoolScene(host, "aim"),
      expectPoolScene(guest, "overhead"),
    ]);
    await expect(table(guest)).toHaveAttribute("data-camera", "shooter");

    const cameraMenu = async (page: Page) => {
      await page.getByRole("button", { name: "Camera", exact: true }).click();
      return page.getByRole("region", { name: "Camera", exact: true });
    };
    const hostMenu = await cameraMenu(host);
    const hostPreset = hostMenu.getByLabel("Preset");
    await expect(hostPreset).toHaveValue("immersive");
    await expect(hostMenu.getByLabel("My shots")).toHaveCount(0);
    if (capture) {
      await host.screenshot({
        path: "docs/screenshots/pool-camera-menu-desktop.png",
      });
    }
    await host.keyboard.press("Escape");

    const guestMenu = await cameraMenu(guest);
    const guestPreset = guestMenu.getByLabel("Preset");
    await expect(guestPreset).toHaveValue("immersive");
    await guestPreset.selectOption("classic");
    await expect(table(guest)).toHaveAttribute("data-camera", "overhead");
    await guest.reload();
    await expectPoolScene(guest, "overhead");
    await expect(table(guest)).toHaveAttribute("data-camera", "overhead");
    await cameraMenu(guest);
    await expect(guestPreset).toHaveValue("classic");
    await guestPreset.selectOption("custom");
    await guestMenu.getByLabel("Watching others aim").selectOption("shooter");
    await guestMenu.getByLabel("Others’ shots").selectOption("stay");
    await guest.keyboard.press("Escape");
    const hostHud = controls(host);
    const aim = hostHud.getByRole("slider", { name: "Aim", exact: true });
    const guestRails = () =>
      guest.screenshot({ clip: { x: 20, y: 335, width: 100, height: 120 } });
    const original = await guestRails();
    await aim.fill("80");
    await expect
      .poll(() => aimUpdates.at(-1)?.shot?.direction.y)
      .toBeGreaterThan(0.97);
    await expect
      .poll(async () => original.equals(await guestRails()))
      .toBe(false);

    // The planning peek keeps the shared aim live. Placement uses overhead.
    await hostHud.getByRole("button", { name: "Table view" }).click();
    await expect(table(host)).toHaveAttribute("data-camera", "overhead");
    await expect(table(guest)).toHaveAttribute("data-camera", "shooter");
    await hostHud.getByRole("button", { name: "Cue view" }).click();
    await hostHud.getByRole("button", { name: "Place cue ball" }).click();
    await expect(table(host)).toHaveAttribute("data-camera", "overhead");
    await expect(table(guest)).toHaveAttribute("data-camera", "overhead");
    await hostHud.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(table(guest)).toHaveAttribute("data-camera", "shooter");

    // A shallow cut on the rack is a legal dry break, so Lee is next.
    await aim.fill("2.75");
    await hostHud
      .getByRole("slider", { name: "Power", exact: true })
      .fill("100");
    await expect
      .poll(() => aimUpdates.at(-1)?.shot?.direction.y)
      .toBeCloseTo(0.048, 3);
    const farRail = () =>
      guest.screenshot({ clip: { x: 20, y: 220, width: 100, height: 58 } });
    let linedUp = await farRail();
    await expect
      .poll(async () => {
        const frame = await farRail();
        const settled = linedUp.equals(frame);
        linedUp = frame;
        return settled;
      })
      .toBe(true);
    if (capture) {
      await cameraMenu(guest);
      await guest.screenshot({
        path: "docs/screenshots/pool-camera-menu-narrow.png",
      });
      await guest.keyboard.press("Escape");
    }
    await hostHud.getByRole("button", { name: "Shoot", exact: true }).click();
    await Promise.all([
      expect(table(host)).toHaveAttribute("data-camera", "follow"),
      expect(table(guest)).toHaveAttribute("data-camera", "stay"),
      expect(table(host)).toHaveAttribute("data-shot-phase", "rolling"),
      expect(table(guest)).toHaveAttribute("data-shot-phase", "rolling"),
    ]);
    expect(linedUp.equals(await farRail())).toBe(true);
    if (capture) {
      await Promise.all([
        host.screenshot({ path: "docs/screenshots/pool-follow-desktop.png" }),
        guest.screenshot({ path: "docs/screenshots/pool-stay-narrow.png" }),
      ]);
    }
    await expect(table(host)).toHaveAttribute("data-camera", "shooter");
    await expect(table(guest)).toHaveAttribute("data-camera", "overhead");
    await expect(
      controls(guest).getByRole("button", { name: "Shoot", exact: true }),
    ).toBeEnabled();

    await guest.reload();
    await expectPoolScene(guest, "overhead");
    const saved = await cameraMenu(guest);
    await expect(saved.getByLabel("Preset")).toHaveValue("custom");
    await expect(saved.getByLabel("My shots")).toHaveValue("overhead");
    await expect(saved.getByLabel("Watching others aim")).toHaveValue(
      "shooter",
    );
    await expect(saved.getByLabel("Others’ shots")).toHaveValue("stay");
    await saved.getByLabel("Preset").selectOption("immersive");
    await guest.keyboard.press("Escape");
    const guestHud = controls(guest);
    await guestHud
      .getByRole("slider", { name: "Aim", exact: true })
      .fill("180");
    await guestHud
      .getByRole("slider", { name: "Power", exact: true })
      .fill("35");
    await guestHud.getByRole("button", { name: "Shoot", exact: true }).click();
    await Promise.all([
      expect(table(host)).toHaveAttribute("data-camera", "follow"),
      expect(table(guest)).toHaveAttribute("data-camera", "follow"),
      expect(table(guest)).toHaveAttribute("data-shot-phase", "rolling"),
    ]);
    if (capture)
      await guest.screenshot({
        path: "docs/screenshots/pool-follow-narrow.png",
      });
  } finally {
    await context.close();
  }
});

test("a spectator sees the cue ball emblem turn over a steady cloth shadow", async ({
  page: host,
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  try {
    const guest = await context.newPage();
    let showCueSpin: (() => void) | undefined;
    await guest.routeWebSocket(`**${webSocketPath}`, (socket) => {
      const server = socket.connectToServer();
      server.onMessage((message) => {
        const parsed = serverMessageSchema.safeParse(
          decodeWebSocketJson(message),
        );
        const data = parsed.data;
        if (data?.type !== "room_updated" || data.room.game !== "pool") {
          socket.send(message);
          return;
        }
        const { room } = data;
        const { pool } = room;
        const playback = pool?.playback;
        if (!playback) {
          if (!showCueSpin) socket.send(message);
          return;
        }
        const first = playback.frames[0];
        const center = first?.[0];
        const spin = playback.frames[3]?.[0]?.[2];
        if (!first || !center || !spin) throw new Error("Missing cue poses");
        // Compare two real replay orientations at the same center. Reduced
        // motion holds each replay at its last frame for a stable capture.
        const spun = [...first];
        spun[0] = [center[0], center[1], spin];
        const show = (frame: typeof first) =>
          socket.send(
            JSON.stringify({
              ...data,
              room: {
                ...room,
                pool: {
                  ...pool,
                  playback: { ...playback, frames: [first, frame] },
                },
              },
            }),
          );
        show(first);
        showCueSpin = () => show(spun);
      });
    });

    const invite = await createPool(host, "private");
    await joinPool(guest, invite, "Lee");
    await host.getByRole("button", { name: "Start game" }).click();
    await expectPoolScene(guest, "overhead");
    await controls(host)
      .getByRole("slider", { name: "Power", exact: true })
      .fill("30");
    await controls(host).getByRole("slider", { name: "Side spin" }).fill("100");
    await controls(host)
      .getByRole("button", { name: "Shoot", exact: true })
      .click();
    await expectPoolScene(guest, "watch");
    await expect(table(guest)).toHaveAttribute("data-camera", "follow");
    await expect(table(guest)).toHaveAttribute("data-shot-phase", "rolling");

    const canvas = table(guest).locator("canvas");
    const before = await canvas.screenshot({ scale: "css" });
    if (!showCueSpin) throw new Error("Expected a real shot from the server");
    showCueSpin();
    await expect
      .poll(async () => {
        const after = await canvas.screenshot({ scale: "css" });
        return guest.evaluate(
          async ([before, after]) => {
            async function readPixels(png: string) {
              const bytes = Uint8Array.from(atob(png), (byte) =>
                byte.charCodeAt(0),
              );
              const bitmap = await createImageBitmap(new Blob([bytes]));
              const { width, height } = bitmap;
              const context = new OffscreenCanvas(width, height).getContext(
                "2d",
              );
              if (!context) throw new Error("Could not read the pool frame");
              context.drawImage(bitmap, 0, 0);
              bitmap.close();
              return context.getImageData(0, 0, width, height);
            }
            const [{ data: still, width }, { data: spun }] = await Promise.all([
              readPixels(before),
              readPixels(after),
            ]);
            const neighbors = [0, -4, 4, -4 * width, 4 * width];
            const isCloth = (pixels: Uint8ClampedArray, index: number) =>
              (pixels[index + 1] ?? 0) - (pixels[index] ?? 0) > 15;
            const isCueColor = (pixels: Uint8ClampedArray, index: number) => {
              const red = pixels[index] ?? 0;
              const green = pixels[index + 1] ?? 0;
              return (
                Math.abs(red - green) < 32 &&
                red > 65 &&
                (pixels[index + 2] ?? 0) > 55
              );
            };
            let emblemChanged = 0;
            let clothChanged = 0;
            for (let index = 0; index < still.length; index += 4) {
              const red = still[index] ?? 0;
              const green = still[index + 1] ?? 0;
              const nextRed = spun[index] ?? 0;
              const nextGreen = spun[index + 1] ?? 0;
              if (Math.abs(red - nextRed) + Math.abs(green - nextGreen) < 16)
                continue;
              if (isCueColor(still, index) && isCueColor(spun, index))
                emblemChanged++;
              // Ignore antialiasing where the turning sphere meets the cloth.
              if (
                neighbors.every(
                  (offset) =>
                    isCloth(still, index + offset) &&
                    isCloth(spun, index + offset),
                )
              )
                clothChanged++;
            }
            return { emblemTurned: emblemChanged > 40, clothChanged };
          },
          [before.toString("base64"), after.toString("base64")] as const,
        );
      })
      .toEqual({ emblemTurned: true, clothChanged: 0 });
  } finally {
    await context.close();
  }
});
