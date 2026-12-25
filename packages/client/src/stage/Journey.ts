import { Color, type Vector3 } from "three";
import { beam } from "../world/beam";
import type { CarriageName, HourName } from "../world/ramps";
import { hours } from "../world/ramps";
import type { World } from "../world/World";

const passingLamp = new Color("#ffab5c");

/** Which hours each carriage travels through, from the first move to the last. */
export const routes: Record<CarriageName, HourName[]> = {
  card: ["gold", "dusk", "night", "dawn"],
  billiard: ["dusk", "night", "night", "dawn"],
  hockey: ["noon", "noon", "gold", "dusk"],
};

/** How fast the train goes, what time it is, and what the windows let in. */
export class Journey {
  carriage: CarriageName = "card";
  distance = 400;
  speed = 0;
  /** Art pixels a second for the hedges beside the track. */
  target = 0;
  /** 0 at departure, 1 at the last stop. */
  progress = 0;
  tunnel = 0;
  clock = 0;
  /** Sideways lean of the lamp, in radians. */
  sway = 0;
  /** No tunnels and no sweeping lamps for people who asked for less motion. */
  private readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  private at = 0;
  private untilTunnel = 48;
  private inTunnel = 0;
  private untilLamp = 6;
  private lampPass = -1;
  onTunnel?: (inside: boolean) => void;
  onJoint?: () => void;
  private joint = 0;

  /** Jumps straight to a moment, for arriving in the middle of a game. */
  settle(progress = this.progress) {
    this.progress = progress;
    this.at = progress;
    this.speed = this.target;
  }

  board(carriage: CarriageName, progress: number, moving: boolean) {
    this.carriage = carriage;
    this.target = moving ? 95 : 0;
    this.tunnel = 0;
    this.inTunnel = 0;
    this.untilTunnel = 40 + Math.random() * 30;
    this.settle(progress);
    if (!moving) this.speed = 0;
  }

  update(seconds: number) {
    this.clock += seconds;
    this.speed +=
      (this.target - this.speed) *
      (1 - Math.exp(-seconds * (this.target > this.speed ? 0.45 : 0.8)));
    if (this.target === 0 && this.speed < 1.5) this.speed = 0;
    this.distance += this.speed * seconds;
    this.at +=
      Math.max(-0.05, Math.min(0.05, this.progress - this.at)) *
      (1 - Math.exp(-seconds * 1.2));
    const pace = this.speed / 95;
    this.sway =
      (Math.sin(this.clock * 1.35) * 0.6 +
        Math.sin(this.clock * 2.17 + 1) * 0.4) *
      0.016 *
      pace;

    this.joint += this.speed * seconds;
    if (this.joint > 118) {
      this.joint = 0;
      this.onJoint?.();
    }
    const calm = this.calm.matches;
    if (pace > 0.8 && !calm) {
      if (this.inTunnel > 0) {
        this.inTunnel -= seconds;
        if (this.inTunnel <= 0) {
          this.untilTunnel = 70 + Math.random() * 50;
          this.onTunnel?.(false);
        }
      } else {
        this.untilTunnel -= seconds;
        if (this.untilTunnel <= 0) {
          this.inTunnel = 5.5;
          this.onTunnel?.(true);
        }
      }
    }
    this.tunnel = this.inTunnel > 0 ? 1 : 0;

    this.untilLamp -= seconds * pace;
    if (this.untilLamp <= 0 && !calm) {
      this.untilLamp = this.inTunnel > 0 ? 1.15 : 5 + Math.random() * 7;
      this.lampPass = 0;
    }
    if (this.lampPass >= 0) {
      this.lampPass += seconds / (this.inTunnel > 0 ? 0.75 : 0.95);
      if (this.lampPass > 1) this.lampPass = -1;
    }
  }

  apply(world: World) {
    const route = routes[this.carriage];
    const along = Math.min(0.9999, Math.max(0, this.at)) * (route.length - 1);
    const index = Math.floor(along);
    const from = route[index] as HourName;
    const to = route[index + 1] as HourName;
    // Each hour holds for a while before it gives way to the next.
    const f = along - index;
    const mix = f * f * (3 - 2 * f);
    world.setHour(this.carriage, from, to, mix);
    const dark = (h: HourName) => (h === "night" ? 1 : h === "dusk" ? 0.55 : 0);
    const night = dark(from) + (dark(to) - dark(from)) * mix;
    world.clock = this.clock;
    world.tunnel = this.tunnel;
    world.flash = 0;
    const d = this.distance;
    world.scroll.set(d * 0.018 + this.clock * 0.6, d * 0.055, d * 0.24, d);
    beam.uBeamTreeScroll.value = d;
    const power = beam.uBeamPower.value;
    const high = 1 - night;
    beam.uBeamDir.value
      .set(0.42 - along * 0.2, -0.24 - high * 0.09, 0.8)
      .normalize();
    world.orb.set(
      -70 + along * 40,
      from === "night" || to === "night" ? 44 : 62 + (1 - high) * 14,
      hours[from].ramps.star ? 12 : 0,
      7,
    );
    if (this.tunnel) beam.uBeamPower.value = 0;
    if (this.lampPass >= 0 && (this.tunnel || night > 0.5)) {
      // A lamp beside the track sweeps its window-shaped light down the car.
      const u = this.lampPass * 2 - 1;
      const swell = Math.exp(-((u * 1.9) ** 2));
      beam.uBeamDir.value.set(u * 1.25, -0.32, 0.8).normalize();
      beam.uBeamColor.value.lerp(passingLamp, this.tunnel ? 1 : swell);
      beam.uBeamPower.value =
        (this.tunnel ? 0 : power * (1 - swell)) +
        swell * (this.tunnel ? 1.5 : 1.25);
      world.flash = swell * (this.tunnel ? 0.22 : 0.1);
    }
  }

  /** The hanging lamp swings with the car, and its light moves with it. */
  swing(at: Vector3, out: Vector3) {
    return out.set(
      at.x + Math.sin(this.sway) * 0.9,
      at.y,
      at.z + Math.sin(this.sway * 0.7 + 0.01) * 0.25,
    );
  }
}
