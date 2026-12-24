import { useState } from "react";
import soundCredits from "../../../docs/sound-credits.md?url&no-inline";
import { Glyph } from "./design/Icons";
import { type SoundPreferences, sound } from "./sound";

export function SoundSettings() {
  const [preferences, show] = useState(sound.preferences);
  const { muted, volume } = preferences;

  function configure(next: SoundPreferences) {
    sound.configure(next);
    show(next);
    sound.unlock();
  }

  return (
    <>
      <button
        className="room-button compact sound-toggle"
        type="button"
        popoverTarget="sound-settings"
      >
        <Glyph name="sound" />
        Sound
      </button>
      <section
        className="room-popover sound-settings"
        id="sound-settings"
        popover="auto"
        aria-label="Sound settings"
      >
        <button
          className="room-button compact"
          type="button"
          aria-pressed={muted}
          onClick={() => {
            configure({ muted: !muted, volume });
            if (muted) sound.play("click");
          }}
        >
          Mute sound
        </button>
        <div className="sound-volume">
          <label htmlFor="sound-volume">Volume</label>
          <input
            id="sound-volume"
            type="range"
            min={0}
            max={100}
            value={volume}
            aria-valuetext={`${volume}%`}
            onChange={(event) =>
              configure({ muted, volume: event.currentTarget.valueAsNumber })
            }
          />
          <output aria-hidden="true">{volume}%</output>
        </div>
        <a
          className="sound-credits"
          href={soundCredits}
          target="_blank"
          rel="noreferrer"
        >
          Sound credits
        </a>
      </section>
    </>
  );
}
