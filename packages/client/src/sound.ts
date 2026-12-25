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

/**
 * Sound splits the way the picture does. Cards and chips are recordings, and
 * balls, rails and pucks are modelled from how those things ring. The
 * interface, the scores and the train speak in square waves.
 */
class ArcadeSound {
  preferences = readPreferences();
  private context?: AudioContext;
  private output?: GainNode;
  private noise?: AudioBuffer;
  private rumble?: { gain: GainNode; filter: BiquadFilterNode };
  private readonly buffers = new Map<Sound, Promise<AudioBuffer | undefined>>();
  private lastKnock = 0;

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
        const limiter = context.createDynamicsCompressor();
        limiter.threshold.value = -10;
        this.output.connect(limiter).connect(context.destination);
        this.context = context;
        const noise = context.createBuffer(
          1,
          context.sampleRate * 2,
          context.sampleRate,
        );
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        this.noise = noise;
        for (const clip of clips)
          this.buffers.set(clip, this.load(context, clip));
      }
      if (this.context.state !== "running")
        void this.context.resume().catch(() => {});
    } catch {
      // Sound is optional on unsupported devices and in restricted browsers.
    }
  }

  play(clip: Sound, volume = 1, rate = 1) {
    const { context, output } = this;
    if (!this.gain || !context || !output) return;
    const startedAt = performance.now();
    void this.buffers.get(clip)?.then((buffer) => {
      if (
        !buffer ||
        !this.gain ||
        context.state !== "running" ||
        performance.now() - startedAt > 200
      )
        return;
      try {
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.playbackRate.value = rate;
        const level = context.createGain();
        level.gain.value = volume;
        source.connect(level).connect(output);
        source.start();
      } catch {
        // Audio may become unavailable while the page is running.
      }
    });
  }

  private ready() {
    const { context, output, noise } = this;
    if (
      !this.gain ||
      !context ||
      !output ||
      !noise ||
      context.state !== "running"
    )
      return;
    return { context, output, noise, now: context.currentTime };
  }

  /** One struck object: a few decaying partials and a breath of noise. */
  private strike(
    partials: [number, number, number][],
    hiss: [number, number, number],
    volume: number,
    delay = 0,
  ) {
    const audio = this.ready();
    if (!audio) return;
    const { context, output, noise } = audio;
    const now = audio.now + delay;
    const level = context.createGain();
    level.gain.value = volume;
    level.connect(output);
    for (const [frequency, amount, decay] of partials) {
      const tone = context.createOscillator();
      const envelope = context.createGain();
      tone.frequency.value = frequency;
      envelope.gain.setValueAtTime(amount, now);
      envelope.gain.exponentialRampToValueAtTime(0.0001, now + decay);
      tone.connect(envelope).connect(level);
      tone.start(now);
      tone.stop(now + decay);
    }
    const [center, amount, decay] = hiss;
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = center;
    filter.Q.value = 0.9;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(amount, now);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + decay);
    source.connect(filter).connect(envelope).connect(level);
    source.start(now, Math.random());
    source.stop(now + decay);
  }

  /** Square-wave notes, for the interface and the scoreboard. */
  chip(
    notes: [number, number][],
    volume = 0.07,
    wave: OscillatorType = "square",
  ) {
    const audio = this.ready();
    if (!audio) return;
    const { context, output } = audio;
    let at = audio.now;
    for (const [frequency, length] of notes) {
      if (frequency > 0) {
        const tone = context.createOscillator();
        const level = context.createGain();
        tone.type = wave;
        tone.frequency.value = frequency;
        level.gain.setValueAtTime(volume, at);
        level.gain.setValueAtTime(volume, at + length * 0.7);
        level.gain.linearRampToValueAtTime(0.0001, at + length);
        tone.connect(level).connect(output);
        tone.start(at);
        tone.stop(at + length);
      }
      at += length;
    }
  }

  tick() {
    this.chip([[880, 0.025]], 0.035);
  }
  press() {
    this.chip(
      [
        [523, 0.04],
        [784, 0.05],
      ],
      0.05,
    );
  }
  refuse() {
    this.chip(
      [
        [196, 0.07],
        [147, 0.1],
      ],
      0.06,
    );
  }
  fanfare() {
    this.chip(
      [
        [523, 0.1],
        [659, 0.1],
        [784, 0.1],
        [1047, 0.18],
        [0, 0.04],
        [784, 0.1],
        [1047, 0.32],
      ],
      0.07,
    );
  }
  lament() {
    this.chip(
      [
        [392, 0.16],
        [370, 0.16],
        [349, 0.16],
        [330, 0.4],
      ],
      0.06,
      "triangle",
    );
  }

  ballClick(force: number) {
    const now = performance.now();
    if (now - this.lastKnock < 9) return;
    this.lastKnock = now;
    const f = 2350 + Math.random() * 260;
    this.strike(
      [
        [f, 0.8, 0.045],
        [f * 1.72, 0.5, 0.028],
        [f * 2.63, 0.28, 0.018],
      ],
      [5200, 0.7, 0.012],
      0.06 + 0.5 * Math.min(1, force) ** 1.2,
    );
  }
  cueStrike(power: number) {
    this.strike(
      [
        [880, 0.5, 0.05],
        [1460, 0.35, 0.035],
        [310, 0.4, 0.07],
      ],
      [2600, 0.9, 0.022],
      0.16 + 0.5 * power,
    );
  }
  cushion(force: number) {
    this.strike(
      [
        [128, 0.9, 0.11],
        [212, 0.4, 0.07],
      ],
      [420, 0.7, 0.06],
      0.07 + 0.42 * Math.min(1, force),
    );
  }
  pocket() {
    this.strike(
      [
        [96, 0.8, 0.16],
        [173, 0.4, 0.1],
      ],
      [700, 0.8, 0.09],
      0.42,
    );
    this.strike([[2100, 0.3, 0.03]], [3400, 0.4, 0.02], 0.2, 0.12);
    this.strike([[150, 0.5, 0.12]], [360, 0.9, 0.26], 0.24, 0.17);
  }
  malletHit(force: number) {
    const f = 720 + Math.random() * 60;
    this.strike(
      [
        [f, 0.8, 0.05],
        [f * 2.1, 0.5, 0.035],
        [f * 3.4, 0.2, 0.02],
      ],
      [3000, 0.8, 0.018],
      0.1 + 0.5 * Math.min(1, force),
    );
  }
  railHit(force: number) {
    this.strike(
      [
        [540, 0.5, 0.06],
        [1230, 0.4, 0.05],
        [2480, 0.3, 0.07],
      ],
      [1900, 0.6, 0.02],
      0.06 + 0.32 * Math.min(1, force),
    );
  }
  goal(mine: boolean) {
    this.strike(
      [
        [140, 0.9, 0.22],
        [230, 0.5, 0.16],
      ],
      [500, 0.9, 0.2],
      0.5,
    );
    if (mine)
      this.chip(
        [
          [659, 0.07],
          [784, 0.07],
          [988, 0.07],
          [1319, 0.22],
        ],
        0.08,
      );
    else
      this.chip(
        [
          [440, 0.09],
          [349, 0.09],
          [262, 0.24],
        ],
        0.07,
      );
  }
  punch() {
    this.strike(
      [
        [1900, 0.4, 0.02],
        [320, 0.7, 0.04],
      ],
      [3800, 1, 0.03],
      0.4,
    );
    this.strike([[240, 0.6, 0.05]], [1500, 0.6, 0.03], 0.3, 0.07);
  }

  whistle(long = false) {
    const audio = this.ready();
    if (!audio) return;
    const { context, output, noise, now } = audio;
    const blasts = long
      ? [
          [0, 0.34],
          [0.46, 1.1],
        ]
      : [[0, 0.5]];
    for (const [start, length] of blasts as [number, number][]) {
      const level = context.createGain();
      const at = now + start;
      level.gain.setValueAtTime(0.0001, at);
      level.gain.linearRampToValueAtTime(0.075, at + 0.06);
      level.gain.setValueAtTime(0.075, at + length - 0.1);
      level.gain.linearRampToValueAtTime(0.0001, at + length);
      level.connect(output);
      for (const f of [622, 740, 932]) {
        const tone = context.createOscillator();
        tone.type = "triangle";
        tone.frequency.setValueAtTime(f * 0.94, at);
        tone.frequency.linearRampToValueAtTime(f, at + 0.09);
        tone.connect(level);
        tone.start(at);
        tone.stop(at + length);
      }
      const air = context.createBufferSource();
      air.buffer = noise;
      air.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.value = 2400;
      const breath = context.createGain();
      breath.gain.value = 0.22;
      air.connect(filter).connect(breath).connect(level);
      air.start(at);
      air.stop(at + length);
    }
  }

  chuff(volume = 0.2) {
    this.strike([], [900, 1, 0.16], volume);
  }

  /** The wheels under everything: quiet, and duller inside a tunnel wall. */
  train(pace: number, tunnel: boolean) {
    const audio = this.ready();
    if (!audio) return;
    if (!this.rumble) {
      const source = audio.context.createBufferSource();
      source.buffer = audio.noise;
      source.loop = true;
      const filter = audio.context.createBiquadFilter();
      filter.type = "lowpass";
      const gain = audio.context.createGain();
      gain.gain.value = 0;
      source.connect(filter).connect(gain).connect(audio.output);
      source.start();
      this.rumble = { gain, filter };
    }
    const { gain, filter } = this.rumble;
    gain.gain.setTargetAtTime(pace * (tunnel ? 0.07 : 0.034), audio.now, 0.4);
    filter.frequency.setTargetAtTime(tunnel ? 420 : 210, audio.now, 0.3);
  }
  railJoint(tunnel: boolean) {
    const volume = tunnel ? 0.085 : 0.05;
    this.strike([[92, 0.8, 0.07]], [260, 0.7, 0.05], volume);
    this.strike([[104, 0.8, 0.07]], [300, 0.7, 0.05], volume * 0.8, 0.14);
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

export function enableSoundOnClick(event: Event) {
  if (!event.isTrusted) return;
  sound.unlock();
  if (
    event.type === "click" &&
    event.target instanceof Element &&
    event.target.closest("button:enabled, summary, a[href]")
  )
    sound.press();
}
