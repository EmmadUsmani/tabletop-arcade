const preferenceKey = "tabletop-arcade:pool-camera";

export const poolShotCameras = ["follow", "overhead", "stay"] as const;
export const poolWatchCameras = ["overhead", "shooter"] as const;
export type PoolShotCamera = (typeof poolShotCameras)[number];
type PoolWatchCamera = (typeof poolWatchCameras)[number];
export type PoolCameraPreset = "classic" | "immersive" | "custom";
export type PoolCameraSettings = {
  myShots: PoolShotCamera;
  watchingAim: PoolWatchCamera;
  othersShots: PoolShotCamera;
};
export type PoolCameraPreferences = {
  preset: PoolCameraPreset;
  custom: PoolCameraSettings;
};
export type PoolCameraView = "aim" | PoolShotCamera | PoolWatchCamera;
export type PoolCameraSituation =
  | "idle"
  | "placement"
  | "own-aim"
  | "planning"
  | "other-aim"
  | "own-shot"
  | "other-shot";

const presets: Record<
  Exclude<PoolCameraPreset, "custom">,
  PoolCameraSettings
> = {
  classic: {
    myShots: "overhead",
    watchingAim: "overhead",
    othersShots: "overhead",
  },
  immersive: {
    myShots: "follow",
    watchingAim: "shooter",
    othersShots: "follow",
  },
};

export function poolCameraSettings({ preset, custom }: PoolCameraPreferences) {
  return preset === "custom" ? custom : presets[preset];
}

export function choosePoolCamera(
  settings: PoolCameraSettings,
  situation: PoolCameraSituation,
): PoolCameraView {
  switch (situation) {
    case "own-aim":
      return "aim";
    case "other-aim":
      return settings.watchingAim;
    case "own-shot":
      return settings.myShots;
    case "other-shot":
      return settings.othersShots;
    default:
      return "overhead";
  }
}

export function readPoolCameraPreferences(): PoolCameraPreferences {
  const defaults = { preset: "immersive", custom: presets.classic } as const;
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey) ?? "null");
    const preset = saved?.preset;
    const custom = saved?.custom;
    return {
      preset:
        preset === "classic" || preset === "immersive" || preset === "custom"
          ? preset
          : defaults.preset,
      custom:
        poolShotCameras.includes(custom?.myShots) &&
        poolWatchCameras.includes(custom?.watchingAim) &&
        poolShotCameras.includes(custom?.othersShots)
          ? custom
          : defaults.custom,
    };
  } catch {
    return defaults;
  }
}

export function savePoolCameraPreferences(preferences: PoolCameraPreferences) {
  try {
    localStorage.setItem(preferenceKey, JSON.stringify(preferences));
  } catch {
    // Camera choices still work in the current room without storage.
  }
}
