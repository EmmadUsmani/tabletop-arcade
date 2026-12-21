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
      page.getByText("3D table preview", { exact: true }),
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
