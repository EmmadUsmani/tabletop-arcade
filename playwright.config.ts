import { defineConfig, devices } from "@playwright/test";

const port = process.env.E2E_PORT ?? "8010";
const baseURL = `http://localhost:${port}`;
/** Set E2E_GPU=1 to run in the installed Chrome on the real graphics card. */
const gpu = process.env.E2E_GPU === "1";

export default defineConfig({
  testDir: "./tests/e2e",
  reporter: "list",
  timeout: 90_000,
  // Every page draws a full 3D scene, so one at a time is fastest.
  workers: 1,
  use: {
    ...devices["Desktop Chrome"],
    viewport: { width: 960, height: 600 },
    baseURL,
    reducedMotion: "reduce",
    ...(gpu && { channel: "chrome" }),
    launchOptions: {
      args: gpu
        ? [
            "--ignore-gpu-blocklist",
            "--use-angle=vulkan",
            "--enable-features=Vulkan",
            "--mute-audio",
          ]
        : ["--enable-unsafe-swiftshader", "--mute-audio"],
    },
  },
  webServer: {
    command: "bun run start",
    env: { HOST: "localhost", PORT: port, TABLETOP_FAST_MOTION: "1" },
    url: `${baseURL}/healthz`,
  },
});
