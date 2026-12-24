const clips = [
  "bet",
  "blackjack",
  "bust",
  "click",
  "discard",
  "double",
  "flip",
  "game-over",
  "hit",
  "loss",
  "low-time",
  "payout",
  "push",
  "shuffle",
  "slide",
  "split",
  "stack",
  "stand",
  "turn",
  "win",
] as const;

export type Sound = (typeof clips)[number];
export type SoundPreferences = { muted: boolean; volume: number };

const preferenceKey = "tabletop-arcade:sound";
const defaults: SoundPreferences = { muted: false, volume: 65 };

function readPreferences(): SoundPreferences {
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey) ?? "{}");
    return {
      muted: typeof saved.muted === "boolean" ? saved.muted : defaults.muted,
      volume:
        Number.isInteger(saved.volume) &&
        saved.volume >= 0 &&
        saved.volume <= 100
          ? saved.volume
          : defaults.volume,
    };
  } catch {
    return defaults;
  }
}

class ArcadeSound {
  preferences = readPreferences();
  private context?: AudioContext;
  private output?: GainNode;
  private readonly buffers = new Map<Sound, Promise<AudioBuffer | undefined>>();

  configure(preferences: SoundPreferences) {
    this.preferences = preferences;
    if (this.output) this.output.gain.value = this.gain;
    try {
      localStorage.setItem(preferenceKey, JSON.stringify(preferences));
    } catch {
      // The current page still works when browser storage is unavailable.
    }
  }

  private get gain() {
    return this.preferences.muted ? 0 : this.preferences.volume / 100;
  }

  unlock() {
    if (!this.gain || !window.AudioContext) return;
    try {
      if (!this.context) {
        const context = new AudioContext();
        this.output = context.createGain();
        this.output.gain.value = this.gain;
        this.output.connect(context.destination);
        this.context = context;
        for (const clip of clips)
          this.buffers.set(clip, this.load(context, clip));
      }
      if (this.context.state !== "running")
        void this.context.resume().catch(() => {});
    } catch {
      // Sound is optional on unsupported devices and in restricted browsers.
    }
  }

  play(clip: Sound, rate = 1, level = 1) {
    const { context, output } = this;
    if (!this.gain || !context || !output) return;
    const startedAt = performance.now();
    const preferences = this.preferences;
    void this.buffers.get(clip)?.then((buffer) => {
      if (
        !buffer ||
        !this.gain ||
        context.state !== "running" ||
        preferences.muted !== this.preferences.muted ||
        performance.now() - startedAt > 200
      )
        return;
      try {
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.playbackRate.value = rate;
        if (level === 1) source.connect(output);
        else {
          const gain = context.createGain();
          gain.gain.value = level;
          source.connect(gain);
          gain.connect(output);
        }
        source.start();
      } catch {
        // Audio may become unavailable while the page is running.
      }
    });
  }

  private async load(context: AudioContext, clip: Sound) {
    try {
      const response = await fetch(`/sounds/${clip}.mp3`);
      if (response.ok)
        return await context.decodeAudioData(await response.arrayBuffer());
    } catch {
      // An unavailable recording never blocks a table update.
    }
  }
}

export const sound = new ArcadeSound();

export function enableSoundOnClick(event: MouseEvent) {
  if (!event.isTrusted) return;
  sound.unlock();
  if (
    event.target instanceof Element &&
    event.target.closest("button:enabled, summary, a[href]")
  ) {
    sound.play("click");
  }
}
