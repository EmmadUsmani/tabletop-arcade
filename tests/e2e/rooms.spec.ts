import { expect, type Page, test } from "@playwright/test";

async function createRoom(
  page: Page,
  name: string,
  visibility: "public" | "private",
) {
  await page.goto("/");
  await page.getByLabel("Your nickname").fill("Rae");
  await page.getByLabel("Room name").fill(name);
  await page.getByLabel("Visibility").selectOption(visibility);
  await page.getByLabel("Hands").selectOption("15");
  await page.getByRole("button", { name: "Create blackjack room" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
}

function seat(page: Page, nickname: string) {
  return page
    .getByRole("region", { name: /^Players/ })
    .getByRole("listitem")
    .filter({ hasText: nickname });
}

test("friends share a private room by code and by link, then hand over the host role", async ({
  page,
  context,
  browser,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const codeGuest = await browser.newContext({ baseURL });
  const linkGuest = await browser.newContext({ baseURL });
  const lee = await codeGuest.newPage();
  const iris = await linkGuest.newPage();
  await iris.setViewportSize({ width: 390, height: 844 });

  try {
    const name = "Evening Blackjack";
    await createRoom(page, name, "private");
    await expect(page.getByText(/private · waiting · 15 hands/i)).toBeVisible();
    await expect(seat(page, "Rae")).toContainText("Host");
    const code = await page
      .getByRole("region", { name: "Share room" })
      .locator("code")
      .innerText();
    expect(code).toMatch(/^[A-Z2-9]{5}$/);
    const invite = await page
      .getByRole("textbox", { name: "Invite link" })
      .inputValue();
    expect(new URL(invite).search).toBe(`?room=${code}`);
    await page.getByRole("button", { name: "Copy link" }).click();
    await expect(page.getByText("Link copied.")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      invite,
    );

    await lee.goto("/");
    await expect(lee.getByRole("status")).toHaveText("Connected");
    const browserList = lee.getByRole("region", { name: "Public rooms" });
    await expect(
      browserList.getByText("Loading public rooms…"),
    ).not.toBeVisible();
    await expect(browserList.getByText(name)).toHaveCount(0);
    await lee.getByRole("button", { name: "Join by code" }).click();
    await lee.getByLabel("Your nickname").fill("Lee");
    await lee.getByLabel("Room code").fill("00000");
    await lee.getByRole("button", { name: "Join room" }).click();
    await expect(lee.getByRole("alert")).toHaveText(
      "Enter a valid five-character room code.",
    );
    await lee.getByLabel("Room code").fill(code.toLowerCase());
    await lee.getByRole("button", { name: "Join room" }).click();
    await expect(seat(page, "Lee")).toBeVisible();
    await expect(seat(lee, "Lee")).toContainText("(you)");

    await iris.goto(invite);
    await expect(
      iris.getByRole("heading", { name: "Join blackjack" }),
    ).toBeVisible();
    await iris.getByLabel("Your nickname").fill("Iris");
    await iris.getByRole("button", { name: "Join room" }).click();
    await expect(seat(iris, "Iris")).toContainText("(you)");
    expect(
      await iris.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(390);
    await expect(
      page.getByRole("heading", { name: "Players 3/7" }),
    ).toBeVisible();
    await expect(seat(lee, "Iris")).toBeVisible();

    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await expect(page.getByText("Loading 3D preview…")).not.toBeVisible();
      await expect(page.locator("canvas")).toBeVisible();
      await page.screenshot({
        path: "docs/screenshots/blackjack-room.png",
        fullPage: true,
      });
    }

    await page.getByRole("button", { name: "Leave room" }).click();
    await expect(
      page.getByRole("heading", { name: "Blackjack", exact: true }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
    await expect(seat(lee, "Lee")).toContainText("Host");
    await expect(seat(iris, "Lee")).toContainText("Host");
    await expect(seat(iris, "Rae")).toHaveCount(0);
  } finally {
    await Promise.all([codeGuest.close(), linkGuest.close()]);
  }
});

test("the public room browser updates and the host keeps their seat through reconnect and refresh", async ({
  page,
  browser,
  baseURL,
}) => {
  let attempts = 0;
  let disconnect: (() => Promise<void>) | undefined;
  let resume: () => void = () => {};
  const secondHeartbeat = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.routeWebSocket("**/ws", (socket) => {
    const server = socket.connectToServer();
    attempts += 1;
    if (attempts === 1) disconnect = () => socket.close({ code: 1012 });
    if (attempts === 2)
      server.onMessage(async (message) => {
        await secondHeartbeat;
        socket.send(message);
      });
  });
  const guestContext = await browser.newContext({ baseURL });
  const observerContext = await browser.newContext({ baseURL });
  const guest = await guestContext.newPage();
  const observer = await observerContext.newPage();

  try {
    await Promise.all([guest.goto("/"), observer.goto("/")]);
    const name = "Sunday Cards";
    const directory = observer.getByRole("region", { name: "Public rooms" });
    const listing = directory.getByRole("listitem").filter({ hasText: name });
    await expect(
      directory.getByText("Loading public rooms…"),
    ).not.toBeVisible();
    await expect(listing).toHaveCount(0);
    await createRoom(page, name, "public");
    await expect(listing).toContainText(/Blackjack · waiting · 1\/7 seats/i);

    const joinPublic = guest.getByRole("button", { name: `Join ${name}` });
    await joinPublic.click();
    await expect(guest.getByRole("alert")).toHaveText(
      "Enter a nickname of 1–24 characters.",
    );
    await guest.getByLabel("Your nickname").fill("Jules");
    await joinPublic.click();
    await expect(seat(page, "Jules")).toBeVisible();
    await expect(listing).toContainText("2/7 seats");

    if (!disconnect) throw new Error("The host socket did not open");
    await disconnect();
    await expect(page.getByRole("status")).toHaveText("Reconnecting…");
    await expect(seat(guest, "Rae")).toContainText("Reconnecting…");
    await expect(seat(guest, "Rae")).toContainText("Host");
    await expect(listing).toContainText("2/7 seats");
    resume();

    await expect(page.getByRole("status")).toHaveText("Connected");
    await expect(seat(guest, "Rae")).not.toContainText("Reconnecting…");
    await expect(seat(page, "Rae")).toContainText("(you)");
    await page.reload();
    await expect(seat(page, "Rae")).toContainText("Host");
    await expect(seat(page, "Rae")).toContainText("(you)");
    await expect(
      page.getByRole("heading", { name: "Players 2/7" }),
    ).toBeVisible();
    await expect(page.getByLabel("Your nickname")).toHaveCount(0);
    expect(attempts).toBe(3);
  } finally {
    resume();
    await Promise.all([guestContext.close(), observerContext.close()]);
  }
});
