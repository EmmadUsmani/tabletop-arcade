import { expect, type Page, test } from "@playwright/test";

type PlayedSound = { clip: string; motion?: string; volume?: number };

type SoundTrace = {
  loaded: string[];
  played: PlayedSound[];
};

declare global {
  interface Window {
    blackjackSoundTrace: SoundTrace;
  }
}

async function observeSound(page: Page) {
  await page.addInitScript(() => {
    const trace: SoundTrace = { loaded: [], played: [] };
    window.blackjackSoundTrace = trace;
    const encoded = new WeakMap<ArrayBuffer, string>();
    const decoded = new WeakMap<AudioBuffer, string>();
    const gainByContext = new WeakMap<BaseAudioContext, GainNode>();

    const arrayBuffer = Response.prototype.arrayBuffer;
    Response.prototype.arrayBuffer = async function () {
      const data = await arrayBuffer.call(this);
      const clip = this.url.match(/\/sounds\/([a-z-]+)\.mp3$/)?.[1];
      if (clip) encoded.set(data, clip);
      return data;
    };

    const decodeAudioData = AudioContext.prototype.decodeAudioData;
    AudioContext.prototype.decodeAudioData = async function (data) {
      const buffer = await decodeAudioData.call(this, data);
      const clip = encoded.get(data);
      if (clip) {
        decoded.set(buffer, clip);
        trace.loaded.push(clip);
      }
      return buffer;
    };

    const createGain = AudioContext.prototype.createGain;
    AudioContext.prototype.createGain = function () {
      const gain = createGain.call(this);
      gainByContext.set(this, gain);
      return gain;
    };

    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const clip = this.buffer && decoded.get(this.buffer);
      if (clip) {
        const layer = document.querySelector<HTMLElement>(".table-label-layer");
        trace.played.push({
          clip,
          motion: layer?.dataset.tableMotion,
          volume: gainByContext.get(this.context)?.gain.value,
        });
      }
      start.apply(this, args);
    };
  });
  const trace = () => page.evaluate(() => window.blackjackSoundTrace);
  return {
    loaded: async () => (await trace()).loaded.length,
    played: async () => (await trace()).played,
    clips: async () => (await trace()).played.map(({ clip }) => clip),
  };
}

async function loadScenario(page: Page, scenario: "split_hand" | "final_hand") {
  await page.getByRole("button", { name: "Debug tools" }).click();
  await page
    .getByRole("combobox", { name: "Scenario", exact: true })
    .selectOption(scenario);
  await page.getByRole("button", { name: "Load scenario" }).click();
  await page.keyboard.press("Escape");
}

test("blackjack sounds follow the table and each browser remembers its HUD settings", async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(75_000);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1440, height: 900 });
  const guestContext = await browser.newContext({
    baseURL,
    reducedMotion: "reduce",
  });
  try {
    const guest = await guestContext.newPage();
    const hostAudio = await observeSound(page);
    const guestAudio = await observeSound(guest);
    await page.goto("/debug");
    const startGame = page.getByRole("button", { name: "Play blackjack" });
    await expect(startGame).toBeEnabled();
    expect(await hostAudio.loaded()).toBe(0);
    expect(await hostAudio.clips()).toEqual([]);
    await startGame.click();
    await expect(page).toHaveURL(/room=[A-Z2-9]{5}/);
    await expect.poll(hostAudio.loaded).toBe(20);
    await guest.goto(page.url());
    await guest.getByLabel("Your nickname").fill("Lee");
    await guest.getByRole("button", { name: "Join room" }).click();
    await expect.poll(guestAudio.loaded).toBe(20);
    await expect(guest.locator(".table-label-layer")).toHaveAttribute(
      "data-table-motion",
      "idle",
    );
    await expect(page.locator(".table-label-layer")).toHaveAttribute(
      "data-table-motion",
      "idle",
    );

    await loadScenario(page, "split_hand");
    await page.getByRole("button", { name: "Split", exact: true }).click();
    await page.getByRole("button", { name: "Double", exact: true }).click();
    await page.getByRole("button", { name: "Hit", exact: true }).click();
    const stand = page.getByRole("button", { name: "Stand", exact: true });
    await expect(stand).toBeEnabled();

    const stepClips = (motion: string) => async () =>
      (await hostAudio.played())
        .filter((sound) => sound.motion === motion)
        .map(({ clip }) => clip);
    await expect.poll(stepClips("shuffle")).toContain("shuffle");
    await expect
      .poll(stepClips("deal"))
      .toEqual(expect.arrayContaining(["slide", "flip"]));
    await expect.poll(stepClips("split")).toContain("split");
    await expect.poll(stepClips("double")).toContain("double");
    await expect.poll(stepClips("hit")).toContain("hit");
    await expect
      .poll(guestAudio.clips)
      .toEqual(
        expect.arrayContaining([
          "shuffle",
          "slide",
          "flip",
          "split",
          "double",
          "hit",
        ]),
      );

    const settings = page.getByRole("button", { name: "Sound", exact: true });
    const volume = page.getByRole("slider", { name: "Volume" });
    const mute = page.getByRole("button", { name: "Mute sound" });
    const activeHand = page.locator(".table-hand-label[data-active=true]");
    await expect(activeHand).toHaveText("19");
    await settings.click();
    await expect(volume).toHaveValue("65");
    const creditsLink = page.getByRole("link", { name: "Sound credits" });
    const creditsUrl = await creditsLink.getAttribute("href");
    if (!creditsUrl) throw new Error("Missing sound credits");
    const credits = await page.request.get(creditsUrl);
    expect(credits.ok()).toBe(true);
    expect(await credits.text()).toContain("Hansjörg Malthaner");
    await volume.fill("34");
    await expect(volume).toHaveAttribute("aria-valuetext", "34%");
    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await page.screenshot({ path: "docs/screenshots/blackjack-sound.png" });
    }
    await mute.click();
    await expect(mute).toHaveAttribute("aria-pressed", "true");
    await page.reload();
    await expect(stand).toBeEnabled();

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(activeHand).toHaveText("19");
    await expect(page.getByText("Loading 3D preview…")).toBeHidden();
    await settings.click();
    await expect(volume).toHaveValue("34");
    await expect(mute).toHaveAttribute("aria-pressed", "true");
    expect(await hostAudio.loaded()).toBe(0);
    expect(await hostAudio.clips()).toEqual([]);
    if (process.env.UPDATE_SCREENSHOTS === "1") {
      await page.screenshot({
        path: "docs/screenshots/blackjack-sound-narrow.png",
      });
    }
    await mute.click();
    await expect(mute).toHaveAttribute("aria-pressed", "false");
    await expect.poll(hostAudio.loaded).toBe(20);
    await page.keyboard.press("Escape");
    await stand.click();
    await guest.getByRole("button", { name: "Stand", exact: true }).click();
    await expect(page.getByRole("button", { name: "Next hand" })).toBeVisible({
      timeout: 15_000,
    });

    await expect.poll(stepClips("discard")).toContain("discard");
    const settlement = await hostAudio.clips();
    expect(settlement).not.toContain("shuffle");
    expect(settlement).toEqual(
      expect.arrayContaining([
        "stand",
        "flip",
        "payout",
        "win",
        "loss",
        "stack",
        "discard",
      ]),
    );
    expect(settlement.indexOf("win")).toBeLessThan(settlement.indexOf("loss"));
    const standSound = (await hostAudio.played()).find(
      ({ clip }) => clip === "stand",
    );
    expect(standSound?.volume).toBeCloseTo(0.34);
    await expect
      .poll(guestAudio.clips)
      .toEqual(expect.arrayContaining(["payout", "win", "loss", "discard"]));
  } finally {
    await guestContext.close();
  }
});

test("the active player hears one low-time warning and the game ends with a cue", async ({
  page,
}) => {
  await page.clock.install();
  const audio = await observeSound(page);
  await page.goto("/debug");
  await page
    .getByRole("checkbox", { name: "Auto-stand after 30 seconds" })
    .check();
  await page.getByRole("button", { name: "Play blackjack" }).click();
  await expect.poll(audio.loaded).toBe(20);
  await loadScenario(page, "split_hand");
  await expect(page.getByRole("timer", { name: "Time to act" })).toBeVisible();
  await expect.poll(audio.clips).toContain("turn");
  expect(await audio.clips()).not.toContain("low-time");
  await page.clock.fastForward(26_000);
  await expect.poll(audio.clips).toContain("low-time");
  await page.clock.fastForward(2_000);
  expect((await audio.clips()).filter((clip) => clip === "low-time")).toEqual([
    "low-time",
  ]);

  await loadScenario(page, "final_hand");
  await page.getByRole("button", { name: "Debug tools" }).click();
  await page.getByRole("button", { name: "All-CPU auto-play" }).click();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("heading", { name: "Final standings" }),
  ).toBeVisible({ timeout: 30_000 });
  await expect.poll(audio.clips).toContain("game-over");
});
