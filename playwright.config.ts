import { defineConfig, devices } from "@playwright/test";

const port = "8010";
const baseURL = `http://localhost:${port}`;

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
  webServer: {
    command: "bun run start",
    env: {
      HOST: "localhost",
      PORT: port,
      TABLETOP_FAST_MOTION: process.env.TABLETOP_FAST_MOTION ?? "1",
    },
    url: `${baseURL}/healthz`,
    reuseExistingServer: false,
  },
});
