import type { AirHockeyFrame } from "@tabletop-arcade/shared";

/** The newest frame from the server. The rink predicts what happens between them. */
export class AirHockeyUpdates {
  constructor(private frame: AirHockeyFrame) {}

  get latest() {
    return this.frame;
  }

  /** Room updates can repeat a tick with a new score or a new serve. */
  refresh(frame: AirHockeyFrame) {
    if (frame.tick >= this.frame.tick) this.frame = frame;
  }

  publish(frame: AirHockeyFrame) {
    if (frame.tick > this.frame.tick) this.frame = frame;
  }
}
