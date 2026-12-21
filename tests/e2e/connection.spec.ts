import { expect, test } from "@playwright/test";

test("the WebSocket route requires an upgrade", async ({ request }) => {
  const response = await request.get("/ws");

  expect(response.status()).toBe(426);
  expect(response.headers().upgrade).toBe("websocket");
});

test("one player reconnects while another stays connected", async ({
  baseURL,
  browser,
  page,
}) => {
  let attempts = 0;
  let disconnect: () => Promise<void> = async () => {
    throw new Error("The first socket was not opened");
  };
  await page.routeWebSocket("**/ws", (socket) => {
    socket.connectToServer();
    attempts += 1;
    if (attempts === 1) {
      disconnect = () =>
        socket.close({ code: 1012, reason: "Service restart" });
    }
  });

  const otherContext = await browser.newContext({ baseURL });
  try {
    const otherPage = await otherContext.newPage();
    await Promise.all([page.goto("/"), otherPage.goto("/")]);
    const status = page.getByRole("status");
    const otherStatus = otherPage.getByRole("status");
    await expect(status).toHaveText("Connected");
    await expect(otherStatus).toHaveText("Connected");

    await disconnect();
    await expect(status).toHaveText("Reconnecting…");
    await expect(otherStatus).toHaveText("Connected");
    await expect(status).toHaveText("Connected");
    expect(attempts).toBe(2);
  } finally {
    await otherContext.close();
  }
});
