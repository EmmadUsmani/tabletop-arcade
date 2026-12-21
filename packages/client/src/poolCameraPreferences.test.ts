import { afterEach, describe, expect, it, vi } from "vitest";
import {
  choosePoolCamera,
  type PoolCameraPreset,
  type PoolCameraSettings,
  type PoolCameraSituation,
  poolCameraSettings,
  poolShotCameras,
  poolWatchCameras,
  readPoolCameraPreferences,
  savePoolCameraPreferences,
} from "./poolCameraPreferences";

const custom: PoolCameraSettings = {
  myShots: "stay",
  watchingAim: "shooter",
  othersShots: "overhead",
};

describe("Pool camera preferences", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([null, "{", '{"preset":"unknown"}'])(
    "defaults to Immersive when no valid preset is saved (%s)",
    (saved) => {
      vi.stubGlobal("localStorage", { getItem: () => saved });
      const preferences = readPoolCameraPreferences();
      expect(preferences.preset).toBe("immersive");
      expect(poolCameraSettings(preferences)).toEqual({
        myShots: "follow",
        watchingAim: "shooter",
        othersShots: "follow",
      });
    },
  );

  it.each<PoolCameraPreset>(["classic", "immersive", "custom"])(
    "restores the saved %s preset and custom choices",
    (preset) => {
      let saved: string | null = null;
      vi.stubGlobal("localStorage", {
        getItem: () => saved,
        setItem: (_key: string, value: string) => {
          saved = value;
        },
      });
      const preferences = { preset, custom };
      savePoolCameraPreferences(preferences);
      expect(readPoolCameraPreferences()).toEqual(preferences);
    },
  );
});

describe("Pool camera choices", () => {
  it("resolves each saved preset", () => {
    expect(poolCameraSettings({ preset: "classic", custom })).toEqual({
      myShots: "overhead",
      watchingAim: "overhead",
      othersShots: "overhead",
    });
    expect(poolCameraSettings({ preset: "immersive", custom })).toEqual({
      myShots: "follow",
      watchingAim: "shooter",
      othersShots: "follow",
    });
    expect(poolCameraSettings({ preset: "custom", custom })).toEqual(custom);
  });

  it.each<PoolCameraSituation>(["placement", "planning", "idle"])(
    "uses overhead for %s",
    (situation) => {
      expect(choosePoolCamera(custom, situation)).toBe("overhead");
    },
  );

  it("keeps my aim first-person regardless of the shot setting", () => {
    for (const myShots of poolShotCameras)
      expect(choosePoolCamera({ ...custom, myShots }, "own-aim")).toBe("aim");
  });

  it.each(poolWatchCameras)(
    "uses %s while another player aims",
    (watchingAim) => {
      expect(choosePoolCamera({ ...custom, watchingAim }, "other-aim")).toBe(
        watchingAim,
      );
    },
  );

  it.each(poolShotCameras)("uses %s independently for each shooter", (view) => {
    expect(choosePoolCamera({ ...custom, myShots: view }, "own-shot")).toBe(
      view,
    );
    expect(
      choosePoolCamera({ ...custom, othersShots: view }, "other-shot"),
    ).toBe(view);
  });
});
