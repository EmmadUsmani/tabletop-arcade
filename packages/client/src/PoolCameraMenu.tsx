import {
  type PoolCameraPreferences,
  type PoolCameraPreset,
  type PoolCameraSettings,
  poolShotCameras,
  poolWatchCameras,
} from "./poolCameraPreferences";

const cameraLabels = {
  follow: "Follow",
  overhead: "Overhead",
  shooter: "Shooter’s view",
  stay: "Stay",
};
const choices = [
  { setting: "myShots", label: "My shots", options: poolShotCameras },
  {
    setting: "watchingAim",
    label: "Watching others aim",
    options: poolWatchCameras,
  },
  { setting: "othersShots", label: "Others’ shots", options: poolShotCameras },
] as const;

export function PoolCameraMenu({
  preferences,
  onChange,
  shotInProgress,
}: {
  preferences: PoolCameraPreferences;
  onChange: (preferences: PoolCameraPreferences) => void;
  shotInProgress: boolean;
}) {
  return (
    <section
      id="pool-camera-menu"
      className="room-popover pool-camera-menu"
      popover="auto"
      aria-labelledby="pool-camera-heading"
    >
      <h2 id="pool-camera-heading">Camera</h2>
      <fieldset disabled={shotInProgress}>
        <label>
          Preset
          <select
            value={preferences.preset}
            onChange={(event) =>
              onChange({
                ...preferences,
                preset: event.currentTarget.value as PoolCameraPreset,
              })
            }
          >
            <option value="classic">Classic</option>
            <option value="immersive">Immersive</option>
            <option value="custom">Custom</option>
          </select>
        </label>
        {preferences.preset === "custom" &&
          choices.map(({ setting, label, options }) => (
            <label key={setting}>
              {label}
              <select
                value={preferences.custom[setting]}
                onChange={(event) =>
                  onChange({
                    ...preferences,
                    custom: {
                      ...preferences.custom,
                      [setting]: event.currentTarget
                        .value as PoolCameraSettings[typeof setting],
                    },
                  })
                }
              >
                {options.map((option) => (
                  <option key={option} value={option}>
                    {cameraLabels[option]}
                  </option>
                ))}
              </select>
            </label>
          ))}
      </fieldset>
    </section>
  );
}
