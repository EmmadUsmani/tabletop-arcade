import { defineConfig, devices } from "@playwright/test";

const port = "8010";
const baseURL = `http://localhost:${port}`;
const splitPort = "8011";
const splitURL = `http://localhost:${splitPort}`;
const multiplayerPort = "8012";
const multiplayerURL = `http://localhost:${multiplayerPort}`;
const poolAutoplayPort = "8013";
const poolAutoplayURL = `http://localhost:${poolAutoplayPort}`;
const poolAutoplayTag = /@pool-autoplay/;
const serverEnv = {
  HOST: "localhost",
  TABLETOP_FAST_MOTION: process.env.TABLETOP_FAST_MOTION ?? "1",
};

export default defineConfig({
  testDir: "./tests/e2e",
  reporter: "dot",
  timeout: 45_000,
  use: {
    ...devices["Desktop Chrome"],
    baseURL,
    reducedMotion: "reduce",
    launchOptions: { args: ["--enable-unsafe-swiftshader", "--mute-audio"] },
  },
  projects: [
    {
      name: "chromium",
      grepInvert: poolAutoplayTag,
      testIgnore: [
        "**/blackjack-split.spec.ts",
        "**/blackjack-multiplayer.spec.ts",
      ],
    },
    {
      name: "blackjack-split",
      testMatch: "**/blackjack-split.spec.ts",
      use: { baseURL: splitURL },
    },
    {
      name: "blackjack-multiplayer",
      testMatch: "**/blackjack-multiplayer.spec.ts",
      use: { baseURL: multiplayerURL },
    },
    {
      name: "pool-autoplay",
      testMatch: "**/debug.spec.ts",
      grep: poolAutoplayTag,
      use: { baseURL: poolAutoplayURL },
    },
  ],
  webServer: [
    {
      command: "bun run start",
      env: { ...serverEnv, PORT: port },
      url: `${baseURL}/healthz`,
    },
    {
      command:
        "bun --preload ./tests/fixtures/blackjack-split-shoe.ts ./packages/server/src/index.ts",
      env: { ...serverEnv, PORT: splitPort },
      url: `${splitURL}/healthz`,
    },
    {
      command:
        "bun --preload ./tests/fixtures/blackjack-multiplayer-shoe.ts ./packages/server/src/index.ts",
      env: { ...serverEnv, PORT: multiplayerPort },
      url: `${multiplayerURL}/healthz`,
    },
    {
      command:
        "bun --preload ./tests/fixtures/pool-autoplay-random.ts ./packages/server/src/index.ts",
      env: { ...serverEnv, PORT: poolAutoplayPort },
      url: `${poolAutoplayURL}/healthz`,
    },
  ],
});
