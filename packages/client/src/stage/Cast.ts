import type { Emote, Passenger } from "@tabletop-arcade/shared";
import { Vector3 } from "three";
import type { Sheet } from "../world/art";
import type { SpriteDraw } from "../world/World";

const rows = [
  "badger",
  "fox",
  "bear",
  "hare",
  "owl",
  "cat",
  "frog",
  "walrus",
  "mouse",
] as const;
export type Look = Passenger | "badger";
export type Mood = "calm" | "happy" | "sad";
export type Pose = "rest" | "cheer" | "think" | "stand";
const poses: Pose[] = ["rest", "cheer", "think", "stand"];

const headCell = 92;
const headCenter = [46, 57] as const;
const bodyCell = [116, 112] as const;
const neck = [58, 16] as const;
const bodiesFrom = headCell * 12;

export const bitNames = [
  "puff0",
  "puff1",
  "puff2",
  "puff3",
  "spark",
  "star",
  "dot",
  "square",
  "heart",
  "note",
  "bang",
  "sweat",
  "zzz",
  "dots",
  "hand",
  "flash",
] as const;
export type Bit = (typeof bitNames)[number];

/** One passenger. Scenes move them around; the cast decides how they fidget. */
export class Actor {
  x = 0;
  y = 0;
  /** Where the lamp and the windows think they are. */
  readonly at = new Vector3(0, 0.45, -1);
  pose: Pose = "rest";
  /** Screen column they are watching, or null for straight ahead. */
  watching: number | null = null;
  present = 1;
  /** Rows below this one are hidden, for people seen through a window. */
  floor = Infinity;
  thinking = false;
  lift = 0;
  private mood: Mood = "calm";
  private moodLeft = 0;
  private reaction?: Pose;
  private reactionLeft = 0;
  private turn = 0;
  private turnWait = 0;
  private blink = 1 + Math.random() * 4;
  private readonly phase = Math.random() * 10;
  private bubble?: { bit: Bit; left: number };
  private hop = 0;

  constructor(public look: Look) {}

  feel(mood: Mood, seconds: number, pose?: Pose, bubble?: Bit) {
    this.mood = mood;
    this.moodLeft = seconds;
    this.reaction = pose;
    this.reactionLeft = pose ? seconds : 0;
    if (bubble) this.bubble = { bit: bubble, left: Math.min(2.4, seconds) };
    if (pose === "cheer") this.hop = Math.min(1.4, seconds);
  }

  say(bubble: Bit, seconds = 2) {
    this.bubble = { bit: bubble, left: seconds };
  }

  emote(emote: Emote) {
    if (emote === "wave") this.feel("happy", 2.2, "cheer", "hand");
    else if (emote === "cheer") this.feel("happy", 2.4, "cheer", "star");
    else if (emote === "groan") this.feel("sad", 2.6, "think", "sweat");
    else this.feel("calm", 2.6, "think", "dots");
  }

  update(seconds: number) {
    this.moodLeft -= seconds;
    if (this.moodLeft <= 0) this.mood = "calm";
    this.reactionLeft -= seconds;
    if (this.reactionLeft <= 0) this.reaction = undefined;
    this.hop = Math.max(0, this.hop - seconds);
    this.blink -= seconds;
    if (this.blink < -0.13) this.blink = 1.8 + Math.random() * 4.2;
    if (this.bubble) {
      this.bubble.left -= seconds;
      if (this.bubble.left <= 0) this.bubble = undefined;
    }
    const away = this.watching === null ? 0 : this.watching - this.x;
    const reach = Math.abs(away);
    const goal = Math.sign(away) * (reach < 34 ? 0 : reach < 130 ? 1 : 2);
    this.turnWait -= seconds;
    if (this.turn !== goal && this.turnWait <= 0) {
      this.turn += Math.sign(goal - this.turn);
      this.turnWait = 0.075;
    }
  }

  draw(
    out: SpriteDraw[],
    bubbles: SpriteDraw[],
    critters: Sheet,
    bits: Sheet,
    clock: number,
    sway: number,
  ) {
    if (this.present <= 0.02) return;
    const row = rows.indexOf(this.look);
    const pose = this.reaction ?? (this.thinking ? "think" : this.pose);
    const breath = Math.sin(clock * 1.7 + this.phase) > 0.35 ? 1 : 0;
    const jump =
      this.hop > 0 ? Math.round(Math.abs(Math.sin(this.hop * 9)) * 5) : 0;
    const x = Math.round(this.x + sway * 60);
    const y = Math.round(this.y - jump);
    const fade = this.present >= 1 ? 1.1 : this.present;
    out.push({
      sheet: critters,
      u: bodiesFrom + poses.indexOf(pose) * bodyCell[0],
      v: row * bodyCell[1],
      w: bodyCell[0],
      h: Math.max(
        0,
        Math.min(bodyCell[1], this.floor - (y - neck[1] + breath)),
      ),
      x: x - neck[0],
      y: y - neck[1] + breath,
      at: this.at,
      fade,
      lift: this.lift,
    });
    const face =
      this.mood === "happy"
        ? 2
        : this.mood === "sad"
          ? 3
          : this.blink < 0
            ? 1
            : 0;
    const nod = this.mood === "sad" ? 2 : 0;
    out.push({
      sheet: critters,
      u: (Math.abs(this.turn) * 4 + face) * headCell,
      v: row * bodyCell[1],
      w: headCell,
      h: headCell,
      x: x - headCenter[0] + this.turn,
      y: y - 26 - headCenter[1] + breath + nod,
      flip: this.turn < 0,
      at: this.at,
      fade,
      lift: this.lift,
    });
    if (this.bubble) {
      const age = this.bubble.left;
      const pop = age > 0.1 ? 0 : 2;
      const bx = x + 20;
      const by = Math.max(5, y - 84) + pop - (Math.sin(clock * 4) > 0 ? 1 : 0);
      const bit = bitNames.indexOf(this.bubble.bit) * 16;
      // A paper bubble made of two puffs, with the sign on top.
      for (const [dx, dy] of [
        [-3, 0],
        [3, 0],
        [0, -2],
        [0, 2],
      ] as const)
        bubbles.push({
          sheet: bits,
          u: 48,
          v: 0,
          w: 16,
          h: 16,
          x: bx + dx,
          y: by + dy,
          lift: 3,
          unlit: true,
        });
      bubbles.push({
        sheet: bits,
        u: 0,
        v: 0,
        w: 16,
        h: 16,
        x: bx - 9,
        y: by + 9,
        lift: 3,
        unlit: true,
      });
      bubbles.push({
        sheet: bits,
        u: bit,
        v: 0,
        w: 16,
        h: 16,
        x: bx,
        y: by,
        unlit: true,
      });
    }
  }
}
