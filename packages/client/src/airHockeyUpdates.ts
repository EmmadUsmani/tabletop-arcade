import {
  type AirHockeyFrame,
  airHockeyFrameSteps,
  airHockeyStepMs,
  type Vector2,
} from "@tabletop-arcade/shared";

type Positions = Pick<AirHockeyFrame, "puck" | "mallets">;

function interpolate(from: Vector2, to: Vector2, fraction: number): Vector2 {
  return {
    x: from.x + (to.x - from.x) * fraction,
    y: from.y + (to.y - from.y) * fraction,
  };
}

export class AirHockeyUpdates {
  private from: Positions;
  private receivedAt = 0;

  constructor(private frame: AirHockeyFrame) {
    this.from = frame;
  }

  get latest() {
    return this.frame;
  }

  refresh(frame: AirHockeyFrame) {
    if (frame.tick < this.frame.tick) return;
    this.from = frame;
    this.frame = frame;
  }

  publish(frame: AirHockeyFrame, receivedAt = performance.now()) {
    if (frame.tick <= this.frame.tick) return;
    this.from = this.sample(receivedAt);
    this.frame = frame;
    this.receivedAt = receivedAt;
  }

  sample(now: number): Positions {
    const duration = airHockeyStepMs * airHockeyFrameSteps;
    const fraction = Math.min(
      1,
      Math.max(0, (now - this.receivedAt) / duration),
    );
    if (fraction === 1) return this.frame;
    return {
      puck: interpolate(this.from.puck, this.frame.puck, fraction),
      mallets: [
        interpolate(this.from.mallets[0], this.frame.mallets[0], fraction),
        interpolate(this.from.mallets[1], this.frame.mallets[1], fraction),
      ],
    };
  }
}
